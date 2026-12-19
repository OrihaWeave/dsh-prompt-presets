/**
 * Prompt presets — Host half.
 *
 * - System prompt: two ordinary sections (`prompt-preset:before`, `prompt-preset:after`) whose
 *   text follows each session's preset, plus a per-agent complete section while a session
 *   replaces the whole prompt.
 * - Session state (chosen preset, session texts, queued user messages) is folded from the
 *   `/prompt` command records in the session log, so resume and fork reproduce it.
 * - Constructed assistant messages go through the agent loop: the step's model call is
 *   answered from the `llm/stream` waterfall with the prepared text instead of a provider.
 */

import Schema from '@deepseek-ai/schemastery'
import { z } from 'zod'
import { createUserMessage, isAgentLoopRequest } from '@deepseek-ai/dsh-llm'
import {
  COMMAND, KIND, META, OPS, applyEvent, findPreset, initState, metaOf, parseCommand, planMessages, resolvePrompt,
} from './core.js'
import { dictionary } from './messages.js'

export const name = 'prompt-presets'

export const inject = ['systemPrompt', 'sessionProjections', 'agents']

const Message = Schema.object({
  role: Schema.union(['user', 'assistant']).default('user'),
  content: Schema.string().default(''),
})

const Preset = Schema.object({
  id: Schema.string().required(),
  name: Schema.string().default(''),
  position: Schema.union(['before', 'after', 'replace']).default('before'),
  system: Schema.string().default(''),
  messages: Schema.array(Message).default([]),
})

/** Every field is volatile: Settings edits apply without restarting the plugin. */
export const Config = Schema.object({
  enabled: Schema.boolean().default(true).volatile(),
  defaultPreset: Schema.string().default('').volatile(),
  presets: Schema.array(Preset).default([]).volatile(),
  applyToSubagents: Schema.boolean().default(false).volatile(),
  placeholder: Schema.string().default('…').volatile(),
  language: Schema.union(['auto', 'zh', 'en']).default('auto').volatile(),
})

const stateSchema = z.object({
  pin: z.object({ mode: z.enum(['default', 'off', 'use']), query: z.string().optional() }),
  custom: z.object({ before: z.string(), after: z.string(), replace: z.string() }),
  pending: z.array(z.object({ id: z.string(), text: z.string(), origin: z.enum(['command', 'preset']) })),
  running: z.object({ commandId: z.string(), op: z.string(), text: z.string() }).nullable(),
  started: z.boolean(),
})

/** Placed ahead of the Harness identity line (-1000). */
const ORDER_BEFORE = -2000
/** Placed behind the deployment persona suffix (10200). */
const ORDER_AFTER = 20000

const isHuman = message => message.source?.kind === 'user' && metaOf(message.source) === undefined

const textMessage = (text, source) => createUserMessage({ content: [{ type: 'text', text }], source })

async function* fabricatedStream(text) {
  yield { type: 'block-start', index: 0, blockType: 'text' }
  yield { type: 'text-delta', index: 0, text }
  yield { type: 'block-end', index: 0, block: { type: 'text', text } }
  yield { type: 'finish', reason: { kind: 'stop' } }
}

export async function apply(ctx, config) {
  const settings = () => ({
    enabled: config.enabled.get() !== false,
    defaultPreset: config.defaultPreset.get() ?? '',
    presets: config.presets.get() ?? [],
    applyToSubagents: config.applyToSubagents.get() === true,
    placeholder: (config.placeholder.get() ?? '').trim() || '…',
    language: config.language.get() ?? 'auto',
  })
  const tr = () => dictionary(settings().language)

  const handle = await ctx.sessionProjections.register({
    key: 'promptPreset',
    stateVersion: 1,
    stateSchema,
    init: initState,
    apply: applyEvent,
  })

  const applies = (session, current) =>
    current.enabled && (current.applyToSubagents || session.header.origin !== 'subagent')

  /** What one session's prompt receives; undefined when the plugin does not apply to it. */
  const promptFor = (session, current = settings()) => {
    if (session === undefined || !applies(session, current)) return undefined
    return resolvePrompt(current, handle.stateOf(session))
  }

  /** A text provider must never fail prompt assembly: log and contribute nothing. */
  const sectionText = pick => (context) => {
    try {
      const prompt = promptFor(context.session ?? context.agent?.session)
      return prompt === undefined ? '' : pick(prompt)
    } catch (error) {
      ctx.logger.warn('prompt-presets: could not resolve the session prompt: %o', error)
      return ''
    }
  }

  ctx.systemPrompt.section({
    name: `${KIND}:before`,
    order: ORDER_BEFORE,
    interpolate: false,
    text: sectionText(prompt => prompt.before),
    retirement: 'The instructions that a prompt preset inserted before the system prompt no longer apply.',
  })
  ctx.systemPrompt.section({
    name: `${KIND}:after`,
    order: ORDER_AFTER,
    interpolate: false,
    text: sectionText(prompt => prompt.after),
    retirement: 'The instructions that a prompt preset inserted after the system prompt no longer apply.',
  })

  // ---- whole-prompt replacement: one complete section per replacing agent ----

  /** Agent -> the fiber owning its complete section. */
  const replacing = new Map()

  const release = (agent) => {
    const fiber = replacing.get(agent)
    if (fiber === undefined) return
    replacing.delete(agent)
    Promise.resolve(fiber.dispose()).catch((error) => {
      ctx.logger.warn('prompt-presets: complete-section cleanup failed: %o', error)
    })
  }

  /** Register or dispose the agent's complete section to match its current state. */
  const sync = (agent) => {
    let wanted = false
    try {
      wanted = promptFor(agent.session)?.complete != null
    } catch (error) {
      ctx.logger.warn('prompt-presets: could not resolve the session prompt: %o', error)
    }
    if (!wanted) {
      release(agent)
      return
    }
    if (replacing.has(agent)) return
    try {
      replacing.set(agent, agent.ctx.inject(['systemPrompt'], (scope) => {
        scope.systemPrompt.section({
          name: `${KIND}:replace`,
          order: ORDER_BEFORE,
          complete: true,
          interpolate: false,
          text: sectionText(prompt => prompt.complete ?? ''),
          retirement: 'The system prompt is no longer replaced by a prompt preset.',
        })
      }))
    } catch (error) {
      ctx.logger.warn('prompt-presets: could not replace the system prompt of session %s: %o', agent.id, error)
    }
  }

  const syncAll = () => { for (const agent of ctx.agents.list()) sync(agent) }

  syncAll()
  ctx.on('agent/created', ({ agent }) => { sync(agent) })
  ctx.on('agent/disposed', ({ agent }) => { release(agent) })
  ctx.effect(() => () => { for (const agent of [...replacing.keys()]) release(agent) }, 'prompt-presets: complete sections')

  // ---- constructed messages ----

  /** Session id -> assistant text that answers the step in preparation instead of the model. */
  const replies = new Map()

  ctx.on('session/event', (session, event) => {
    if (event.type === 'step/end' || event.type === 'turn/end') {
      replies.delete(session.id)
    } else if (event.type === 'command/done') {
      const agent = ctx.agents.get(session.id)
      if (agent !== undefined) sync(agent)
    }
  })

  const pairMessage = (pair, placeholder, trailing) => {
    const extra = trailing.length > 0 ? { trailing } : {}
    return pair.user.length > 0
      ? textMessage(pair.user.join('\n\n'), { kind: KIND, role: 'pair', reply: pair.reply, ...extra })
      : textMessage(placeholder, { kind: KIND, role: 'pair', reply: pair.reply, placeholder: true, ...extra })
  }

  const pendingMessage = entry => textMessage(entry.text, entry.origin === 'command'
    ? { kind: 'user', [META]: { role: 'queued', ref: entry.id } }
    : { kind: KIND, role: 'queued', ref: entry.id })

  /** Whether a message gives a constructed reply something to answer. */
  const isSubstantive = (message) => {
    if (isHuman(message)) return true
    const meta = metaOf(message.source)
    return meta !== undefined && meta.placeholder !== true
  }

  const admit = ({ agent, messages: claimed }, decision) => {
    const session = agent.session
    const state = handle.stateOf(session)
    const current = settings()
    let messages = decision.messages
    let lead = []

    // Conversation start: play the preset's constructed messages ahead of the first human message.
    if (!state.started && applies(session, current) && messages.some(isHuman)) {
      const plan = planMessages(resolvePrompt(current, state).preset?.messages)
      const humans = claimed.filter(isHuman)
      if (plan.pairs.length > 0 && humans.length > 0) {
        const last = plan.pairs.length - 1
        const built = plan.pairs.map((pair, index) => pairMessage(pair, current.placeholder, index === last ? plan.trailing : []))
        // Each remaining exchange and then the human message open their own turns, in order.
        agent.inbox.splice('next-turn', 0, 0, [...built.slice(1), ...humans])
        const moved = new Set(humans.map(message => message.id))
        messages = [built[0], ...messages.filter(message => !moved.has(message.id))]
      } else if (plan.pairs.length === 0) {
        lead = plan.trailing.map((text, index) => textMessage(text, { kind: KIND, role: 'queued', ref: `start:${index}` }))
      }
    }

    const carrier = messages.findLast(message => typeof metaOf(message.source)?.reply === 'string')
    const carriesUser = carrier !== undefined && metaOf(carrier.source).placeholder !== true
    // Held user messages join every step except one whose exchange brings its own user text.
    if (current.enabled && !carriesUser && state.pending.length > 0) lead = [...state.pending.map(pendingMessage), ...lead]
    if (lead.length > 0) messages = [...lead, ...messages]

    if (carrier !== undefined) {
      replies.set(session.id, metaOf(carrier.source).reply)
      // A placeholder only exists so a reply has something to answer; real user text makes it redundant.
      if (!carriesUser && messages.some(message => message !== carrier && isSubstantive(message))) {
        messages = messages.filter(message => message !== carrier)
      }
    }
    return messages === decision.messages ? decision : { ...decision, messages }
  }

  ctx.on('agent/pre-step', async (payload, next) => {
    const decision = await next()
    if (decision.kind !== 'enter' || decision.messages.length === 0 || payload.signal.aborted) return decision
    try {
      return admit(payload, decision)
    } catch (error) {
      ctx.logger.warn('prompt-presets: could not prepare constructed messages: %o', error)
      return decision
    }
  })

  ctx.on('llm/stream', (options, next) => {
    const sessionId = options.sessionId
    if (sessionId === undefined || !replies.has(sessionId) || !isAgentLoopRequest(options)) return next()
    const text = replies.get(sessionId)
    replies.delete(sessionId)
    return fabricatedStream(text)
  })

  // ---- /prompt ----

  const presetLabel = preset => (preset.name ?? '').trim() || preset.id

  const describe = (agent, T, current) => {
    const session = agent.session
    const state = handle.stateOf(session)
    const S = T.status
    const lines = [S.title]
    if (!current.enabled) lines.push(T.disabled)
    if (current.enabled && !applies(session, current)) lines.push(S.subagent)
    const prompt = resolvePrompt(current, state)
    let presetLine
    if (state.pin.mode === 'off') presetLine = `${S.none} (${S.pinnedOff})`
    else if (state.pin.mode === 'use') {
      presetLine = prompt.preset === undefined ? S.missing(state.pin.query) : `${presetLabel(prompt.preset)} (${S.pinned})`
    } else presetLine = prompt.preset === undefined ? S.none : `${presetLabel(prompt.preset)} (${S.fromDefault})`
    lines.push(`${S.preset}: ${presetLine}`)
    const parts = []
    if (prompt.complete !== null) {
      parts.push(prompt.complete === '' ? S.blank : `${T.position.replace} (${S.chars(prompt.complete.length)})`)
    } else {
      if (prompt.before !== '') parts.push(`${T.position.before} (${S.chars(prompt.before.length)})`)
      if (prompt.after !== '') parts.push(`${T.position.after} (${S.chars(prompt.after.length)})`)
    }
    lines.push(`${S.system}: ${parts.length === 0 ? S.unchanged : parts.join(', ')}`)
    const custom = ['before', 'after', 'replace'].filter(slot => state.custom[slot] !== '')
    if (custom.length > 0) lines.push(`${S.custom}: ${custom.map(slot => T.position[slot]).join(', ')}`)
    if (state.pending.length > 0) lines.push(`${S.queued}: ${state.pending.length}`)
    lines.push('')
    if (current.presets.length === 0) lines.push(S.empty)
    else {
      lines.push(`${S.available}:`)
      for (const preset of current.presets) {
        const count = (preset.messages ?? []).filter(message => (message.content ?? '').trim() !== '').length
        const details = [T.position[preset.position] ?? preset.position]
        if (count > 0) details.push(S.messages(count))
        const mark = preset === prompt.preset ? '*' : ' '
        const label = presetLabel(preset)
        lines.push(`${mark} ${preset.id}${label === preset.id ? '' : ` — ${label}`} · ${details.join(' · ')}`)
      }
    }
    return lines.join('\n')
  }

  const handler = ({ agent, rawInput }) => {
    const T = tr()
    const current = settings()
    const { op, text } = parseCommand(rawInput)
    const ok = message => ({ kind: 'success', text: message })
    const fail = message => ({ kind: 'error', text: message })
    if (!OPS.has(op)) return fail(T.unknown(op))
    if (op === 'help') return ok(T.help)
    if (op === 'list' || op === 'show') return ok(describe(agent, T, current))
    if (!current.enabled) return fail(T.disabled)
    const names = current.presets.map(preset => preset.id).join(', ')
    switch (op) {
      case 'use': {
        if (text === '') return fail(T.needPreset)
        const preset = findPreset(current.presets, text)
        if (preset === undefined) return fail(T.notFound(text, names))
        const plan = planMessages(preset.messages)
        const skipped = handle.stateOf(agent.session).started && plan.pairs.length + plan.trailing.length > 0
        return ok(skipped ? `${T.used(presetLabel(preset))} ${T.playHint}` : T.used(presetLabel(preset)))
      }
      case 'off':
        return ok(T.off)
      case 'default': {
        const preset = findPreset(current.presets, current.defaultPreset)
        return ok(T.followDefault(preset === undefined ? undefined : presetLabel(preset)))
      }
      case 'before':
      case 'after':
      case 'replace':
        return ok(text === '' ? T.customCleared(op) : T.customSet(op))
      case 'clear':
        return ok(T.cleared)
      case 'user':
        return text === '' ? fail(T.needText(op)) : ok(T.userQueued(handle.stateOf(agent.session).pending.length + 1))
      case 'assistant': {
        if (text === '') return fail(T.needText(op))
        const idle = agent.status === 'idle'
        agent.followup(textMessage(current.placeholder, { kind: KIND, role: 'trigger', reply: text, placeholder: true }))
        return ok(idle ? T.assistantQueued : T.assistantWaiting)
      }
      case 'play': {
        const preset = text === '' ? promptFor(agent.session, { ...current, applyToSubagents: true })?.preset : findPreset(current.presets, text)
        if (preset === undefined) return fail(text === '' ? T.noPresetToPlay : T.notFound(text, names))
        const plan = planMessages(preset.messages)
        if (plan.pairs.length === 0 && plan.trailing.length === 0) return fail(T.noMessages(presetLabel(preset)))
        if (plan.pairs.length === 0) {
          for (const entry of plan.trailing) agent.inject(textMessage(entry, { kind: KIND, role: 'user' }))
        } else {
          const last = plan.pairs.length - 1
          plan.pairs.forEach((pair, index) => {
            agent.followup(pairMessage(pair, current.placeholder, index === last ? plan.trailing : []))
          })
        }
        return ok(T.played(presetLabel(preset), plan.pairs.length, plan.trailing.length))
      }
      default:
        return fail(T.unknown(op))
    }
  }

  let language = settings().language
  let registerCommand

  ctx.inject(['commands'], (scope) => {
    let dispose
    registerCommand = () => {
      dispose?.()
      const T = tr()
      dispose = scope.commands.register({
        name: COMMAND,
        description: T.description,
        input: { hint: T.hint },
        handler,
      })
    }
    registerCommand()
    scope.effect(() => () => { registerCommand = undefined }, 'prompt-presets: command registration')
  })

  ctx.on('loader/volatile-update', () => {
    syncAll()
    const next = settings().language
    if (next !== language) {
      language = next
      registerCommand?.()
    }
  })

  // The Client half ships the Settings page; no automatic form is wanted.
  ctx.inject(['settings'], (child) => { child.effect(() => child.settings.configure({ auto: false }, ctx.fiber)) })
}
