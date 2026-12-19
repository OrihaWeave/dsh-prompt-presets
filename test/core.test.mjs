// Standalone checks of the pure logic. Run with the DSH runtime as Node: `node test/core.test.mjs`.
import assert from 'node:assert/strict'
import {
  COMMAND, KIND, META, applyEvent, findPreset, initState, metaOf, parseCommand, planMessages, resolvePrompt,
} from '../core.js'

let seq = 0
let commandId = 0
const fold = (state, ...events) => events.reduce(applyEvent, state)
const run = (args, kind = 'success', name = COMMAND) => {
  const id = `c${++commandId}`
  return [
    { type: 'command/run', seq: ++seq, data: { commandId: id, name, args, source: { kind: 'user' } } },
    { type: 'command/done', seq: ++seq, data: { commandId: id, kind } },
  ]
}
const user = (source, text = 'x') => ({
  type: 'user/message', seq: ++seq, surfaceOp: 'append',
  data: { id: `m${seq}`, role: 'user', content: [{ type: 'text', text }], source },
})

// ---- command grammar ----
assert.deepEqual(parseCommand(''), { op: 'list', text: '' })
assert.deepEqual(parseCommand('   '), { op: 'list', text: '' })
assert.deepEqual(parseCommand(' use  My Preset '), { op: 'use', text: 'My Preset' })
assert.deepEqual(parseCommand(' USER hello\nworld'), { op: 'user', text: 'hello\nworld' })
assert.deepEqual(parseCommand(' ai hi'), { op: 'assistant', text: 'hi' })
assert.deepEqual(parseCommand(' prepend\nline one\nline two'), { op: 'before', text: 'line one\nline two' })
assert.deepEqual(parseCommand(' wat'), { op: 'wat', text: '' })

// ---- fold: preset choice ----
let state = initState()
assert.equal(applyEvent(state, { type: 'step/start', seq: ++seq, data: {} }), state, 'ignored events keep the reference')
state = fold(state, ...run(' use coder'))
assert.deepEqual(state.pin, { mode: 'use', query: 'coder' })
assert.equal(state.running, null)
state = fold(state, ...run(' use other', 'error'))
assert.deepEqual(state.pin, { mode: 'use', query: 'coder' }, 'a failed command changes nothing')
state = fold(state, ...run(' use ignored', 'success', 'plan'))
assert.deepEqual(state.pin, { mode: 'use', query: 'coder' }, 'other commands are ignored')
state = fold(state, ...run(' off'))
assert.deepEqual(state.pin, { mode: 'off' })
state = fold(state, ...run(' default'))
assert.deepEqual(state.pin, { mode: 'default' })
state = fold(state, ...run(' list'))
assert.equal(state.running, null, 'read-only sub-commands are not tracked')

// ---- fold: session texts ----
state = fold(state, ...run(' before Be brief.'), ...run(' replace Only this.'))
assert.deepEqual(state.custom, { before: 'Be brief.', after: '', replace: 'Only this.' })
state = fold(state, ...run(' replace'))
assert.equal(state.custom.replace, '', 'empty text clears one slot')
state = fold(state, ...run(' clear'))
assert.deepEqual(state.custom, { before: '', after: '', replace: '' })

// ---- fold: queued user messages ----
state = fold(initState(), ...run(' user first'), ...run(' user second'))
assert.deepEqual(state.pending.map(entry => entry.text), ['first', 'second'])
assert.equal(state.started, false)
const [firstId] = state.pending.map(entry => entry.id)
state = fold(state, user({ kind: 'user', [META]: { role: 'queued', ref: firstId } }))
assert.deepEqual(state.pending.map(entry => entry.text), ['second'], 'delivery removes only its own entry')
assert.equal(state.started, true)
state = fold(state, user({ kind: KIND, role: 'pair', reply: 'ok', trailing: ['tail a', 'tail b'] }))
assert.deepEqual(state.pending.map(entry => [entry.text, entry.origin]), [['second', 'command'], ['tail a', 'preset'], ['tail b', 'preset']])
const tail = state.pending[1]
state = fold(state, user({ kind: KIND, role: 'queued', ref: tail.id }))
assert.deepEqual(state.pending.map(entry => entry.text), ['second', 'tail b'])

// ---- fold: conversation start ----
assert.equal(fold(initState(), user({ kind: 'runtime-context' })).started, false, 'foreign context does not start the conversation')
assert.equal(fold(initState(), user({ kind: 'user', rpcId: 'r1' })).started, true)
assert.equal(fold(initState(), { type: 'assistant/message', seq: ++seq, data: {} }).started, true)
const replaced = { ...user({ kind: 'user' }), surfaceOp: { op: 'replace', startSeq: 1, endSeq: 2 } }
assert.equal(fold(initState(), replaced).started, false, 'compaction replacements are not new messages')
assert.doesNotThrow(() => JSON.stringify(state))

// ---- metadata ----
assert.equal(metaOf({ kind: 'user' }), undefined)
assert.equal(metaOf({ kind: 'user', [META]: { role: 'queued' } }).role, 'queued')
assert.equal(metaOf({ kind: KIND, role: 'pair' }).role, 'pair')
assert.equal(metaOf(null), undefined)

// ---- presets ----
const presets = [
  { id: 'coder', name: 'Careful Coder', position: 'before', system: ' Think first. ', messages: [] },
  { id: 'raw', name: 'Raw', position: 'replace', system: 'You are a poet.', messages: [] },
  { id: 'blank', name: '', position: 'replace', system: '', messages: [] },
  { id: 'tail', name: 'Tail', position: 'after', system: 'Answer in Chinese.', messages: [] },
]
assert.equal(findPreset(presets, 'coder').id, 'coder')
assert.equal(findPreset(presets, 'careful coder').id, 'coder')
assert.equal(findPreset(presets, 'RAW').id, 'raw')
assert.equal(findPreset(presets, ''), undefined)
assert.equal(findPreset(presets, 'nope'), undefined)

const settings = { presets, defaultPreset: 'coder' }
let prompt = resolvePrompt(settings, initState())
assert.equal(prompt.preset.id, 'coder')
assert.deepEqual([prompt.before, prompt.after, prompt.complete], ['Think first.', '', null])
prompt = resolvePrompt(settings, fold(initState(), ...run(' off')))
assert.deepEqual([prompt.preset, prompt.before, prompt.complete], [undefined, '', null])
prompt = resolvePrompt(settings, fold(initState(), ...run(' use tail'), ...run(' before Extra.')))
assert.deepEqual([prompt.before, prompt.after, prompt.complete], ['Extra.', 'Answer in Chinese.', null])
prompt = resolvePrompt(settings, fold(initState(), ...run(' use raw'), ...run(' after Sign off.')))
assert.equal(prompt.complete, 'You are a poet.\n\nSign off.')
prompt = resolvePrompt(settings, fold(initState(), ...run(' use blank')))
assert.equal(prompt.complete, '', 'an empty replacement is an empty prompt, not "no replacement"')
prompt = resolvePrompt(settings, fold(initState(), ...run(' replace Only me.')))
assert.equal(prompt.complete, 'Think first.\n\nOnly me.')
prompt = resolvePrompt(settings, fold(initState(), ...run(' use gone')))
assert.deepEqual([prompt.preset, prompt.complete], [undefined, null], 'a missing preset applies nothing')
prompt = resolvePrompt({ presets, defaultPreset: '' }, initState())
assert.equal(prompt.preset, undefined)

// ---- message planning ----
assert.deepEqual(planMessages([]), { pairs: [], trailing: [] })
assert.deepEqual(planMessages(undefined), { pairs: [], trailing: [] })
assert.deepEqual(planMessages([
  { role: 'user', content: 'Q1' }, { role: 'assistant', content: 'A1' },
  { role: 'assistant', content: 'A2' },
  { role: 'user', content: ' ' }, { role: 'user', content: 'Q3a' }, { role: 'user', content: 'Q3b' }, { role: 'assistant', content: 'A3' },
  { role: 'user', content: 'tail' },
]), {
  pairs: [{ user: ['Q1'], reply: 'A1' }, { user: [], reply: 'A2' }, { user: ['Q3a', 'Q3b'], reply: 'A3' }],
  trailing: ['tail'],
})

console.log('core: all checks passed')
