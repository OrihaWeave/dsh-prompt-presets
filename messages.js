/** Command replies of the prompt-presets plugin in English and Chinese. */

const POSITION = {
  en: { before: 'inserted before', after: 'inserted after', replace: 'replaces the system prompt' },
  zh: { before: '插入到开头', after: '插入到末尾', replace: '覆盖系统提示词' },
}

const en = {
  description: 'Switch prompt presets, adjust the system prompt, or insert constructed messages',
  hint: '[use <preset> | off | default | before|after|replace <text> | clear | user <text> | assistant <text> | play [preset] | show | help]',
  disabled: 'Prompt presets are turned off. Turn them on in Settings > Prompt presets.',
  unknown: op => `Unknown sub-command "${op}". Run /prompt help for the list.`,
  help: [
    '/prompt                     Show this session\'s preset and the available presets',
    '/prompt use <id or name>    Use a preset in this session',
    '/prompt off                 Use no preset in this session',
    '/prompt default             Follow the default preset from Settings again',
    '/prompt before <text>       Insert text before the system prompt (this session)',
    '/prompt after <text>        Insert text after the system prompt (this session)',
    '/prompt replace <text>      Replace the whole system prompt (this session)',
    '/prompt clear               Remove the session texts set by before/after/replace',
    '/prompt user <text>         Hold a user message; it enters the session with your next message',
    '/prompt assistant <text>    Add an assistant message now, without calling the model',
    '/prompt play [id or name]   Insert a preset\'s constructed messages now',
    'System prompt changes apply from the next message. Leave the text empty to clear one of before/after/replace.',
  ].join('\n'),
  needPreset: 'Name a preset: /prompt use <id or name>.',
  notFound: (query, names) => `No preset matches "${query}".${names === '' ? ' No presets are configured yet; add one in Settings > Prompt presets.' : ` Available: ${names}`}`,
  used: name => `This session now uses the preset "${name}". It applies from the next message.`,
  playHint: 'The session has already started, so the preset\'s constructed messages are not added automatically; run /prompt play to insert them.',
  off: 'This session now uses no preset. It applies from the next message.',
  followDefault: name => name === undefined
    ? 'This session follows the default preset again. No default preset is selected in Settings.'
    : `This session follows the default preset again: "${name}".`,
  customSet: slot => `Session text saved: ${POSITION.en[slot]}. It applies from the next message.`,
  customCleared: slot => `Session text cleared: ${POSITION.en[slot]}.`,
  cleared: 'Session texts cleared. The preset, if any, still applies.',
  needText: op => `Add the message text: /prompt ${op} <text>.`,
  userQueued: count => `User message held (${count} waiting). It does not trigger a reply by itself; it enters the session with your next message, or use /prompt assistant <text> to write the reply without the model.`,
  assistantQueued: 'Assistant message added without calling the model.',
  assistantWaiting: 'Assistant message queued; it is added when the current turn ends.',
  noMessages: name => `The preset "${name}" has no constructed messages.`,
  noPresetToPlay: 'No preset is active in this session. Name one: /prompt play <id or name>.',
  played: (name, pairs, users) => `Inserting messages from "${name}": ${pairs} assistant ${pairs === 1 ? 'reply' : 'replies'} without calling the model${users > 0 ? `, and ${users} user ${users === 1 ? 'message' : 'messages'} that join the next step` : ''}.`,
  status: {
    title: 'Prompt presets',
    preset: 'Preset in this session',
    none: 'none',
    pinned: 'chosen with /prompt use',
    fromDefault: 'default from Settings',
    pinnedOff: 'turned off with /prompt off',
    missing: query => `"${query}" (not found; no preset applies)`,
    system: 'System prompt',
    unchanged: 'unchanged',
    chars: count => `${count} characters`,
    blank: 'replaced by an empty prompt',
    custom: 'Session texts',
    queued: 'Held user messages',
    available: 'Available presets',
    empty: 'No presets yet. Add one in Settings > Prompt presets.',
    messages: count => `${count} ${count === 1 ? 'message' : 'messages'}`,
    subagent: 'This is a subagent session; presets do not apply to it (see Settings > Prompt presets).',
  },
  position: POSITION.en,
}

const zh = {
  description: '切换提示词预设、调整系统提示词，或插入构造的消息',
  hint: '[use <预设> | off | default | before|after|replace <文本> | clear | user <文本> | assistant <文本> | play [预设] | show | help]',
  disabled: '提示词预设已关闭。请在“设置 > 提示词预设”中开启。',
  unknown: op => `未知的子指令“${op}”。输入 /prompt help 查看用法。`,
  help: [
    '/prompt                     查看本会话使用的预设和可用预设',
    '/prompt use <ID 或名称>      在本会话使用某个预设',
    '/prompt off                 本会话不使用预设',
    '/prompt default             本会话重新跟随设置中的默认预设',
    '/prompt before <文本>        在系统提示词开头插入文本（仅本会话）',
    '/prompt after <文本>         在系统提示词末尾插入文本（仅本会话）',
    '/prompt replace <文本>       覆盖整个系统提示词（仅本会话）',
    '/prompt clear               清除 before/after/replace 设置的会话文本',
    '/prompt user <文本>          暂存一条用户消息，和下一条消息一起进入会话',
    '/prompt assistant <文本>     立即添加一条助手消息，不调用模型',
    '/prompt play [ID 或名称]     立即插入某个预设的构造消息',
    '系统提示词的改动从下一条消息起生效。before/after/replace 不带文本时清除对应的会话文本。',
  ].join('\n'),
  needPreset: '请指定预设：/prompt use <ID 或名称>。',
  notFound: (query, names) => `没有匹配“${query}”的预设。${names === '' ? '还没有配置预设，请在“设置 > 提示词预设”中添加。' : `可用预设：${names}`}`,
  used: name => `本会话已切换到预设“${name}”，从下一条消息起生效。`,
  playHint: '会话已经开始，预设的构造消息不会自动添加；需要时输入 /prompt play。',
  off: '本会话不再使用预设，从下一条消息起生效。',
  followDefault: name => name === undefined
    ? '本会话重新跟随默认预设。设置中尚未选择默认预设。'
    : `本会话重新跟随默认预设：“${name}”。`,
  customSet: slot => `已保存会话文本（${POSITION.zh[slot]}），从下一条消息起生效。`,
  customCleared: slot => `已清除会话文本（${POSITION.zh[slot]}）。`,
  cleared: '已清除会话文本。预设（如有）仍然生效。',
  needText: op => `请填写消息内容：/prompt ${op} <文本>。`,
  userQueued: count => `已暂存用户消息（共 ${count} 条待发送）。它不会单独触发回复，会和你的下一条消息一起进入会话；也可以用 /prompt assistant <文本> 直接写出回复，不调用模型。`,
  assistantQueued: '已添加助手消息，未调用模型。',
  assistantWaiting: '助手消息已排队，将在当前轮次结束后添加。',
  noMessages: name => `预设“${name}”没有构造消息。`,
  noPresetToPlay: '本会话没有生效的预设。请指定：/prompt play <ID 或名称>。',
  played: (name, pairs, users) => `正在插入“${name}”的消息：${pairs} 条助手回复（不调用模型）${users > 0 ? `，另有 ${users} 条用户消息随下一步进入对话` : ''}。`,
  status: {
    title: '提示词预设',
    preset: '本会话的预设',
    none: '无',
    pinned: '由 /prompt use 指定',
    fromDefault: '来自设置中的默认预设',
    pinnedOff: '已用 /prompt off 关闭',
    missing: query => `“${query}”（未找到，当前不应用预设）`,
    system: '系统提示词',
    unchanged: '未改动',
    chars: count => `${count} 字符`,
    blank: '已覆盖为空提示词',
    custom: '会话文本',
    queued: '待发送的用户消息',
    available: '可用预设',
    empty: '还没有预设。请在“设置 > 提示词预设”中添加。',
    messages: count => `${count} 条消息`,
    subagent: '这是子智能体会话，预设不会应用到它（见“设置 > 提示词预设”）。',
  },
  position: POSITION.zh,
}

/**
 * Pick the reply dictionary.
 * @param {string | undefined} language - `auto`, `zh`, or `en`.
 * @returns the dictionary; `auto` follows the system locale of the Host process.
 */
export function dictionary(language) {
  if (language === 'zh') return zh
  if (language === 'en') return en
  let locale = ''
  try { locale = new Intl.DateTimeFormat().resolvedOptions().locale } catch { /* keep English */ }
  return locale.toLowerCase().startsWith('zh') ? zh : en
}
