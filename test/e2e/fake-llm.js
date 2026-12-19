/**
 * Test-only model provider `fake`: records every request it receives and answers `REAL#<n>`.
 * A constructed assistant message must never reach it.
 */
import { hostImport } from './host-modules.js'

const { LlmAdapter } = await hostImport('@deepseek-ai/dsh-llm')

export const name = 'e2e-fake-llm'
export const inject = ['llm']

const textOf = message => message.content.filter(block => block.type === 'text').map(block => block.text).join('|')

class FakeAdapter extends LlmAdapter {
  async* stream(options) {
    const calls = (globalThis.__fakeLlmCalls ??= [])
    calls.push(options.messages.map(message => ({ role: message.role, kind: message.source?.kind, text: textOf(message) })))
    const text = `REAL#${calls.length}`
    yield { type: 'block-start', index: 0, blockType: 'text' }
    yield { type: 'text-delta', index: 0, text }
    yield { type: 'block-end', index: 0, block: { type: 'text', text } }
    yield { type: 'finish', reason: { kind: 'stop' } }
  }
}

export function apply(ctx) {
  ctx.llm.registerAdapter(['fake'], new FakeAdapter())
}
