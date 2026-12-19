/**
 * Pure logic of the prompt-presets plugin: command grammar, the per-session
 * state fold, preset resolution, and message planning. No imports, so it can
 * be exercised without the Harness runtime.
 */

/** Source kind of messages this plugin constructs (shown as context rows in Chat). */
export const KIND = 'prompt-preset'
/** Slash command name. The session fold reads `command/run` records by this name. */
export const COMMAND = 'prompt'
/** Metadata key carried on `kind: 'user'` sources for messages inserted by command. */
export const META = 'promptPreset'

const ALIASES = {
  ls: 'list',
  status: 'show',
  info: 'show',
  switch: 'use',
  none: 'off',
  auto: 'default',
  prepend: 'before',
  append: 'after',
  override: 'replace',
  reset: 'clear',
  u: 'user',
  a: 'assistant',
  ai: 'assistant',
  prelude: 'play',
  '?': 'help',
}

/** Sub-commands whose effect is folded from the session log. */
const STATE_OPS = new Set(['use', 'off', 'default', 'before', 'after', 'replace', 'clear', 'user'])

/** Every sub-command the handler understands. */
export const OPS = new Set([...STATE_OPS, 'list', 'show', 'help', 'assistant', 'play'])

/**
 * Split the raw input of `/prompt` into a sub-command and its text.
 * @param {unknown} raw - everything after the command name, separator included.
 * @returns {{ op: string, text: string }} lower-cased sub-command (aliases resolved) and trimmed remainder.
 */
export function parseCommand(raw) {
  const input = typeof raw === 'string' ? raw.trim() : ''
  if (input === '') return { op: 'list', text: '' }
  const match = /^(\S+)(?:\s+([\s\S]*))?$/u.exec(input)
  const word = match[1].toLowerCase()
  return { op: ALIASES[word] ?? word, text: (match[2] ?? '').trim() }
}

/**
 * Read this plugin's metadata from a message source.
 * @param {unknown} source - a logged message source.
 * @returns {Record<string, unknown> | undefined} the metadata record, or undefined for foreign messages.
 */
export function metaOf(source) {
  if (source === null || typeof source !== 'object') return undefined
  if (source.kind === KIND) return source
  const meta = source.kind === 'user' ? source[META] : undefined
  return meta !== null && typeof meta === 'object' ? meta : undefined
}

/** @returns the session state before any event. */
export function initState() {
  return {
    /** Which preset the session follows: the Settings default, none, or a named one. */
    pin: { mode: 'default' },
    /** Session-only system prompt text set by command. Empty string means unset. */
    custom: { before: '', after: '', replace: '' },
    /** User messages waiting to enter the next step. */
    pending: [],
    /** A `/prompt` invocation between its run and done records. */
    running: null,
    /** Whether the conversation already holds a human, constructed, or assistant message. */
    started: false,
  }
}

function reduce(state, run) {
  switch (run.op) {
    case 'use': return { ...state, pin: { mode: 'use', query: run.text } }
    case 'off': return { ...state, pin: { mode: 'off' } }
    case 'default': return { ...state, pin: { mode: 'default' } }
    case 'before':
    case 'after':
    case 'replace': return { ...state, custom: { ...state.custom, [run.op]: run.text } }
    case 'clear': return { ...state, custom: { before: '', after: '', replace: '' } }
    case 'user':
      return run.text === ''
        ? state
        : { ...state, pending: [...state.pending, { id: String(run.commandId), text: run.text, origin: 'command' }] }
    default: return state
  }
}

/**
 * Pure session fold. Returns the same reference for events it ignores.
 * @param state - state covering all prior events.
 * @param event - next committed session event.
 * @returns the next state.
 */
export function applyEvent(state, event) {
  switch (event.type) {
    case 'command/run': {
      const data = event.data
      if (data.name !== COMMAND || typeof data.args !== 'string') return state
      const { op, text } = parseCommand(data.args)
      if (!STATE_OPS.has(op)) return state
      return { ...state, running: { commandId: String(data.commandId), op, text } }
    }
    case 'command/done': {
      const run = state.running
      if (run === null || String(event.data.commandId) !== run.commandId) return state
      const settled = { ...state, running: null }
      return event.data.kind === 'success' ? reduce(settled, run) : settled
    }
    case 'user/message': {
      if (event.surfaceOp !== 'append') return state
      const source = event.data.source
      const meta = metaOf(source)
      if (source?.kind !== 'user' && meta === undefined) return state
      let next = state.started ? state : { ...state, started: true }
      if (meta === undefined) return next
      if (meta.role === 'queued' && typeof meta.ref === 'string' && next.pending.some(entry => entry.id === meta.ref)) {
        next = { ...next, pending: next.pending.filter(entry => entry.id !== meta.ref) }
      }
      if (Array.isArray(meta.trailing) && meta.trailing.length > 0) {
        const added = meta.trailing
          .filter(text => typeof text === 'string' && text !== '')
          .map((text, index) => ({ id: `${event.seq}:${index}`, text, origin: 'preset' }))
        if (added.length > 0) next = { ...next, pending: [...next.pending, ...added] }
      }
      return next
    }
    case 'assistant/message':
      return state.started ? state : { ...state, started: true }
    default:
      return state
  }
}

/**
 * Find a preset by id, then by name (case-insensitive).
 * @param presets - configured presets.
 * @param {string | undefined} query - id or name typed by the user.
 * @returns the preset, or undefined.
 */
export function findPreset(presets, query) {
  const wanted = typeof query === 'string' ? query.trim() : ''
  if (wanted === '' || !Array.isArray(presets)) return undefined
  const lower = wanted.toLowerCase()
  return presets.find(preset => preset.id === wanted)
    ?? presets.find(preset => preset.id.toLowerCase() === lower)
    ?? presets.find(preset => (preset.name ?? '').trim().toLowerCase() === lower)
}

/**
 * Resolve what one session's system prompt receives.
 * @param settings - `{ presets, defaultPreset }` from plugin configuration.
 * @param state - the session's folded state.
 * @returns the followed preset, inserted texts, and the complete replacement (null when not replacing).
 */
export function resolvePrompt(settings, state) {
  let preset
  if (state.pin.mode === 'use') preset = findPreset(settings.presets, state.pin.query)
  else if (state.pin.mode === 'default') preset = findPreset(settings.presets, settings.defaultPreset)
  const before = []
  const after = []
  let replace = null
  if (preset !== undefined) {
    const text = (preset.system ?? '').trim()
    if (preset.position === 'replace') replace = text
    else if (text !== '') (preset.position === 'after' ? after : before).push(text)
  }
  const custom = state.custom
  if (custom.before.trim() !== '') before.push(custom.before.trim())
  if (custom.after.trim() !== '') after.push(custom.after.trim())
  if (custom.replace.trim() !== '') replace = custom.replace.trim()
  return {
    preset,
    before: before.join('\n\n'),
    after: after.join('\n\n'),
    replace,
    complete: replace === null ? null : [...before, replace, ...after].filter(text => text !== '').join('\n\n'),
  }
}

/**
 * Group a preset's constructed messages into exchanges.
 * @param messages - `{ role, content }` rows in order.
 * @returns exchanges that end in an assistant reply, and the user texts left after the last reply.
 */
export function planMessages(messages) {
  const pairs = []
  let users = []
  for (const message of Array.isArray(messages) ? messages : []) {
    const text = typeof message?.content === 'string' ? message.content.trim() : ''
    if (text === '') continue
    if (message.role === 'assistant') {
      pairs.push({ user: users, reply: text })
      users = []
    } else {
      users.push(text)
    }
  }
  return { pairs, trailing: users }
}
