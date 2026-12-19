/**
 * Test-only scenario driver. Runs inside the booted Host, drives real agents through
 * `/prompt` and ordinary user messages, and checks the session log and the model requests.
 */
import { randomUUID } from 'node:crypto'
import { hostImport } from './host-modules.js'

const { createUserMessage } = await hostImport('@deepseek-ai/dsh-llm')

export const name = 'e2e-driver'
export const inject = ['agents', 'commands']

const KIND = 'prompt-preset'
const failures = []
let checks = 0

function check(label, actual, expected) {
  checks += 1
  const a = JSON.stringify(actual)
  const e = JSON.stringify(expected)
  if (a === e) console.log(`ok   ${label}`)
  else {
    failures.push(label)
    console.log(`FAIL ${label}\n     expected ${e}\n     actual   ${a}`)
  }
}

const textOf = message => message.content.filter(block => block.type === 'text').map(block => block.text).join('|')

/** Conversation rows of a session, without runtime context. */
function transcript(session, fromSeq = 0) {
  const rows = []
  for (const event of session.snapshotEvents()) {
    if (event.seq < fromSeq) continue
    if (event.type === 'user/message') {
      const kind = event.data.source.kind
      if (kind !== 'user' && kind !== KIND) continue
      const tag = kind === 'user' ? (event.data.source.promptPreset ? 'user*' : 'user') : 'preset'
      rows.push(`${tag}:${textOf(event.data)}`)
    } else if (event.type === 'assistant/message') {
      rows.push(`assistant:${textOf(event.data.message)}`)
    }
  }
  return rows
}

const calls = () => (globalThis.__fakeLlmCalls ??= [])
const systemOf = call => call.filter(message => message.role === 'system').map(message => message.text).join('\n---\n')

async function scenario(ctx) {
  await ctx.get('loader')?.await()
  const signal = new AbortController().signal
  const create = async () => (await ctx.agents.create({
    sessionId: `session-${randomUUID()}`,
    meta: { cwd: process.cwd() },
    agentOptions: { provider: 'fake', model: 'fake-1' },
  })).agent
  const say = async (agent, text) => {
    agent.followup(createUserMessage({ content: [{ type: 'text', text }], source: { kind: 'user' } }))
    await agent.whenIdle()
  }
  const command = async (agent, line) => {
    const execution = await ctx.commands.execute(agent, line, [], signal)
    await agent.whenIdle()
    return execution?.result
  }

  // ---- A: default preset with constructed messages ----
  const a = await create()
  await say(a, 'hello')
  check('A1 prelude plays before the first message', transcript(a.session), [
    'preset:Q1', 'assistant:A1', 'preset:PH', 'assistant:A2', 'preset:TAIL', 'user:hello', 'assistant:REAL#1',
  ])
  check('A1 only the real message reached the model', calls().length, 1)
  check('A1 model saw the constructed history', calls()[0].filter(m => m.role !== 'system' && m.kind !== 'runtime-context').map(m => `${m.role}:${m.text}`), [
    'user:Q1', 'assistant:A1', 'user:PH', 'assistant:A2', 'user:TAIL', 'user:hello',
  ])
  check('A1 system prompt starts with the preset text', systemOf(calls()[0]).startsWith('SYS-BEFORE'), true)

  let mark = a.session.seq
  check('A2 /prompt user succeeds', (await command(a, '/prompt user injected-U'))?.kind, 'success')
  check('A2 queued user message waits', transcript(a.session, mark), [])
  check('A2 /prompt assistant succeeds', (await command(a, '/prompt assistant fabricated-A'))?.kind, 'success')
  check('A2 constructed exchange is logged', transcript(a.session, mark), ['user*:injected-U', 'assistant:fabricated-A'])
  check('A2 no model request', calls().length, 1)

  mark = a.session.seq
  await command(a, '/prompt assistant lonely')
  check('A3 assistant alone gets the placeholder', transcript(a.session, mark), ['preset:PH', 'assistant:lonely'])
  check('A3 no model request', calls().length, 1)

  check('A4 /prompt use raw', (await command(a, '/prompt use Raw Prompt'))?.kind, 'success')
  await say(a, 'second')
  check('A4 real request', calls().length, 2)
  const second = systemOf(calls()[1])
  check('A4 replacement text is sent', second.includes('ONLY-THIS'), true)
  check('A4 model history keeps constructed messages', calls()[1].filter(m => m.role === 'assistant').map(m => m.text), ['A1', 'A2', 'REAL#1', 'fabricated-A', 'lonely'])
  const status = (await command(a, '/prompt'))?.text ?? ''
  check('A4 status names the preset', /Raw Prompt \(chosen with \/prompt use\)/u.test(status), true)

  check('A5 /prompt off', (await command(a, '/prompt off'))?.kind, 'success')
  check('A5 /prompt after', (await command(a, '/prompt after SESSION-TAIL'))?.kind, 'success')
  await say(a, 'third')
  const third = systemOf(calls()[2])
  check('A5 session text is sent', third.includes('SESSION-TAIL'), true)

  check('A6 unknown preset is refused', (await command(a, '/prompt use nope'))?.kind, 'error')
  check('A6 unknown sub-command is refused', (await command(a, '/prompt frobnicate'))?.kind, 'error')
  check('A6 empty text is refused', (await command(a, '/prompt user'))?.kind, 'error')

  mark = a.session.seq
  check('A7 /prompt play', (await command(a, '/prompt play shots'))?.kind, 'success')
  check('A7 play inserts the exchanges', transcript(a.session, mark), ['preset:Q1', 'assistant:A1', 'preset:PH', 'assistant:A2'])
  check('A7 no model request', calls().length, 3)
  await say(a, 'fourth')
  check('A7 trailing user message joins the next step', transcript(a.session, mark).slice(4), ['preset:TAIL', 'user:fourth', 'assistant:REAL#4'])
  const endings = a.session.snapshotEvents().filter(event => event.type === 'turn/end').map(event => event.data.reason.kind)
  check('A8 every turn completed', [...new Set(endings)], ['completed'])
  check('A8 the title comes from the first human message', ctx.get('sessionTitle')?.get(a.session)?.title, 'hello')

  // ---- B: preset chosen before the first message; no constructed messages ----
  const b = await create()
  check('B1 /prompt use before the first message', (await command(b, '/prompt use suffix'))?.kind, 'success')
  await say(b, 'hi')
  check('B1 no prelude from the default preset', transcript(b.session), ['user:hi', 'assistant:REAL#5'])
  const fifth = systemOf(calls()[4])
  check('B1 system prompt ends with the preset text', fifth.endsWith('SYS-AFTER'), true)
  check('B1 default preset text is absent', fifth.includes('SYS-BEFORE'), false)

  // ---- C: whole-prompt replacement from the first message ----
  const c = await create()
  await command(c, '/prompt use raw')
  await say(c, 'only')
  check('C1 the replacement is the whole system prompt', systemOf(calls()[5]), 'ONLY-THIS')
  await command(c, '/prompt default')
  await say(c, 'back')
  const seventh = systemOf(calls()[6])
  check('C2 leaving replacement restores ordinary sections', seventh.includes('SYS-BEFORE') && seventh.includes('You are a helpful software engineer assistant.'), true)

  // ---- D: constructed opening by command in a fresh session ----
  const d = await create()
  await command(d, '/prompt assistant Welcome!')
  check('D1 assistant-first opening', transcript(d.session), ['preset:PH', 'assistant:Welcome!'])
  await say(d, 'thanks')
  check('D1 the preset prelude is not replayed afterwards', transcript(d.session).slice(2), ['user:thanks', 'assistant:REAL#8'])
}

export function apply(ctx) {
  const timer = setTimeout(() => {
    console.log('FAIL scenario timed out')
    process.exit(2)
  }, 90_000)
  setImmediate(() => {
    scenario(ctx).then(() => {
      console.log(failures.length === 0 ? `E2E PASS (${checks} checks)` : `E2E FAIL (${failures.length} of ${checks}): ${failures.join('; ')}`)
      clearTimeout(timer)
      process.exit(failures.length === 0 ? 0 : 1)
    }, (error) => {
      console.log('FAIL scenario threw:', error?.stack ?? error)
      clearTimeout(timer)
      process.exit(1)
    })
  })
}
