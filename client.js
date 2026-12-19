/* Prompt presets — Settings page (browser half). Plain script in the Client module format. */
window.__ModuleLoader__.load({
  id: '@orifeather/dsh-prompt-presets',
  factory(require) {
    const React = require('react')
    const h = React.createElement
    const { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } = React

    /** Dictionary namespace owned by this plugin. */
    const NS = 'promptPresets'
    /** Profile entry id of the Host half; the configuration form is addressed by it. */
    const ENTRY = 'prompt-presets'
    /** Id of this page among the Settings sections. */
    const SECTION = 'prompt-presets'

    const en = {
      nav: 'Prompt presets',
      intro: 'Adjust the system prompt before a conversation starts, and prepare user and assistant messages. Switch presets here or with the /prompt command.',
      loading: 'Loading…',
      unavailable: 'The plugin is not running, so its settings cannot be read. Turn it on in Plugins.',
      readOnly: 'These settings are read-only in this deployment.',
      saveRefused: 'The change was not saved: the settings changed elsewhere or the value was rejected. The page now shows the saved values.',
      saveFailed: 'The change could not be saved',
      enabled: 'Use prompt presets',
      enabledHint: 'When off, the system prompt is left unchanged, constructed messages are not added, and /prompt only reports status.',
      offNotice: 'Prompt presets are off; the presets below are not applied.',
      defaultPreset: 'Default preset',
      defaultPresetHint: 'Used by every session that has not chosen its own with /prompt use. The system prompt changes from the next message; constructed messages are only added at the start of a new session.',
      noDefault: 'No default preset is selected: presets only apply in sessions that pick one with /prompt use.',
      none: 'None',
      presets: 'Presets',
      empty: 'No presets yet. A preset holds text for the system prompt and, optionally, messages that open a conversation. After adding one, set it as the default or pick it in a session with /prompt use; until then it has no effect.',
      add: 'Add preset',
      edit: 'Edit',
      duplicate: 'Duplicate',
      remove: 'Delete',
      confirmRemove: 'Delete the preset "{name}"?',
      removeDefaultNote: 'It is the default preset; the default becomes None.',
      discardConfirm: 'Discard unsaved changes?',
      keepEditing: 'Keep editing',
      discard: 'Discard',
      cancel: 'Cancel',
      save: 'Save',
      saving: 'Saving…',
      inUse: 'Default',
      setDefault: 'Set as default',
      unsetDefault: 'Stop using as default',
      noSystem: 'No system prompt text',
      blankReplace: 'Sends no system prompt',
      replaceCard: 'Replaces the whole prompt',
      messageCount: '{count} constructed messages',
      messageCountOne: '1 constructed message',
      newPreset: 'New preset',
      editPreset: 'Edit preset',
      name: 'Name',
      namePlaceholder: 'For example: Concise reviewer',
      id: 'ID',
      idHint: 'Used in commands: /prompt use {id} (the name works too)',
      idRequired: 'Enter an ID.',
      idInvalid: 'Use letters, digits, hyphens, or underscores, starting with a letter or digit.',
      idTaken: 'Another preset already uses this ID.',
      position: 'System prompt',
      before: 'Insert before',
      after: 'Insert after',
      replace: 'Replace',
      beforeHint: 'The text is placed ahead of the built-in system prompt.',
      afterHint: 'The text is placed after the built-in system prompt.',
      replaceHint: 'The text becomes the whole system prompt; built-in instructions and other plugins’ prompt text are not sent. Tools stay available. Leave it empty to send no system prompt.',
      systemPlaceholder: 'Text for the system prompt',
      messages: 'Constructed messages',
      messagesHint: 'Added once, before your first message in a session. An assistant message is recorded as a reply without calling the model; user messages after the last reply are sent together with your first message. In the chat, user messages from a preset appear as collapsed context rows, not as user bubbles.',
      roleUser: 'User',
      roleAssistant: 'Assistant',
      role: 'Role',
      messagePlaceholder: 'Message text',
      addUser: 'Add user message',
      addAssistant: 'Add assistant message',
      moveUp: 'Move up',
      moveDown: 'Move down',
      removeMessage: 'Remove message',
      copyOf: '{name} copy',
      options: 'Options',
      subagents: 'Apply to subagents',
      subagentsHint: 'When on, sessions started by delegation also receive the preset.',
      placeholder: 'Placeholder user text',
      placeholderHint: 'The model needs a user message before an assistant message. This text stands in when a constructed assistant message has none.',
      language: 'Command reply language',
      languageHint: 'Language of the replies to /prompt.',
      languageAuto: 'System language',
      commands: 'Commands',
      commandsHint: 'Type these in the message box of a session.',
      cmdList: 'Show this session’s preset and the available presets',
      cmdUse: 'Use a preset in this session',
      cmdOff: 'Use no preset in this session',
      cmdDefault: 'Follow the default preset again',
      cmdText: 'Insert text before or after the system prompt, or replace it, for this session only',
      cmdClear: 'Remove the texts set by before, after, and replace',
      cmdUser: 'Hold a user message: it does not trigger a reply and enters the session with your next message',
      cmdAssistant: 'Add an assistant message now, without calling the model',
      cmdPlay: 'Insert a preset’s constructed messages now',
      argPreset: 'id or name',
      argText: 'text',
    }

    const zh = {
      nav: '提示词预设',
      intro: '在对话开始前调整系统提示词，并预先构造用户和助手消息。可以在这里切换预设，也可以在会话中使用 /prompt 指令。',
      loading: '加载中…',
      unavailable: '插件未运行，无法读取设置。请在“插件”中启用它。',
      readOnly: '当前部署不允许修改这些设置。',
      saveRefused: '未保存：设置已在别处被修改，或该值被拒绝。页面已显示当前保存的值。',
      saveFailed: '保存失败',
      enabled: '启用提示词预设',
      enabledHint: '关闭后不再改动系统提示词，也不再添加构造消息；/prompt 只能查看状态。',
      offNotice: '提示词预设已关闭，以下预设暂不生效。',
      defaultPreset: '默认预设',
      defaultPresetHint: '没有用 /prompt use 单独指定预设的会话都使用它。系统提示词从下一条消息起生效；构造消息只在新会话开头添加。',
      noDefault: '尚未选择默认预设：预设只在用 /prompt use 选用的会话中生效。',
      none: '无',
      presets: '预设',
      empty: '还没有预设。预设包含要加入系统提示词的文本，也可以附带对话开头的消息。添加后，把它设为默认预设，或在会话中输入 /prompt use 选用，才会生效。',
      add: '添加预设',
      edit: '编辑',
      duplicate: '复制',
      remove: '删除',
      confirmRemove: '删除预设“{name}”？',
      removeDefaultNote: '它是默认预设，删除后默认预设变为“无”。',
      discardConfirm: '放弃未保存的修改？',
      keepEditing: '继续编辑',
      discard: '放弃',
      cancel: '取消',
      save: '保存',
      saving: '保存中…',
      inUse: '默认',
      setDefault: '设为默认',
      unsetDefault: '取消默认',
      noSystem: '没有系统提示词文本',
      blankReplace: '不发送系统提示词',
      replaceCard: '替换整个提示词',
      messageCount: '{count} 条构造消息',
      messageCountOne: '1 条构造消息',
      newPreset: '新建预设',
      editPreset: '编辑预设',
      name: '名称',
      namePlaceholder: '例如：简洁的代码审查',
      id: 'ID',
      idHint: '用于指令：/prompt use {id}（也可以用名称）',
      idRequired: '请填写 ID。',
      idInvalid: '只能使用字母、数字、连字符和下划线，并以字母或数字开头。',
      idTaken: '已有预设使用这个 ID。',
      position: '系统提示词',
      before: '插入到开头',
      after: '插入到末尾',
      replace: '覆盖',
      beforeHint: '文本放在内置系统提示词之前。',
      afterHint: '文本放在内置系统提示词之后。',
      replaceHint: '文本成为完整的系统提示词；内置指令和其他插件的提示词不再发送，工具仍然可用。留空则不发送系统提示词。',
      systemPlaceholder: '系统提示词文本',
      messages: '构造消息',
      messagesHint: '在会话中你的第一条消息之前添加一次。助手消息会直接记为回复，不调用模型；最后一条回复之后的用户消息会和你的第一条消息一起发送。来自预设的用户消息在聊天记录中显示为折叠的“上下文注入”行，而不是用户气泡。',
      roleUser: '用户',
      roleAssistant: '助手',
      role: '角色',
      messagePlaceholder: '消息内容',
      addUser: '添加用户消息',
      addAssistant: '添加助手消息',
      moveUp: '上移',
      moveDown: '下移',
      removeMessage: '移除消息',
      copyOf: '{name} 副本',
      options: '选项',
      subagents: '应用到子智能体',
      subagentsHint: '开启后，委派出去的子会话也会使用预设。',
      placeholder: '占位用户文本',
      placeholderHint: '模型要求助手消息之前有一条用户消息。构造的助手消息前面没有用户消息时，用这段文本代替。',
      language: '指令回复语言',
      languageHint: '/prompt 指令回复所用的语言。',
      languageAuto: '跟随系统语言',
      commands: '指令',
      commandsHint: '在会话的输入框中输入。',
      cmdList: '查看本会话使用的预设和可用预设',
      cmdUse: '在本会话使用某个预设',
      cmdOff: '本会话不使用预设',
      cmdDefault: '重新跟随默认预设',
      cmdText: '仅在本会话中，在系统提示词开头或末尾插入文本，或覆盖它',
      cmdClear: '清除 before、after、replace 设置的文本',
      cmdUser: '暂存一条用户消息：不会单独触发回复，和下一条消息一起进入会话',
      cmdAssistant: '立即添加一条助手消息，不调用模型',
      cmdPlay: '立即插入某个预设的构造消息',
      argPreset: 'ID 或名称',
      argText: '文本',
    }

    const CSS = `
.pps-section { display: flex; flex-direction: column; gap: 24px; max-width: 720px; color: var(--dsw-alias-label-primary); }
.pps-header { display: flex; flex-direction: column; gap: 4px; }
.pps-title { margin: 0; font-size: 16px; font-weight: 500; line-height: 24px; }
.pps-intro { margin: 0; font-size: 14px; line-height: 22px; color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); }
.pps-group { display: flex; flex-direction: column; gap: 10px; }
.pps-groupHead { margin: 0; font-size: 12px; font-weight: 500; color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); }
.pps-card { border: 0.5px solid var(--dsw-alias-settings-card-stroke, var(--dsw-alias-border-l1)); border-radius: 12px; background: var(--dsw-alias-settings-card-fill, var(--dsw-alias-bg-layer-1)); }
.pps-row { display: flex; align-items: center; gap: 16px; padding: 12px 16px; }
.pps-row + .pps-row { border-top: 0.5px solid var(--dsw-alias-border-l2); }
.pps-rowText { flex: 1; min-width: 0; display: flex; flex-direction: column; gap: 2px; }
.pps-label { font-size: 14px; line-height: 22px; }
.pps-hint { margin: 0; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); }
.pps-notice { margin: 0; font-size: 13px; line-height: 1.5; color: var(--dsw-alias-label-secondary); }
.pps-error { margin: 0; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-state-error-primary); }
.pps-switch { box-sizing: border-box; position: relative; flex: 0 0 auto; width: 36px; height: 20px; padding: 2px; border: 0; border-radius: 999px; background: var(--dsw-alias-border-l3, var(--dsw-alias-border-l2)); cursor: pointer; }
.pps-switch[aria-checked='true'] { background: var(--dsw-alias-brand-primary); }
.pps-switch:disabled { cursor: default; opacity: 0.5; }
.pps-switch:focus-visible, .pps-button:focus-visible, .pps-iconButton:focus-visible, .pps-seg:focus-visible, .pps-addButton:focus-visible { outline: 2px solid var(--dsw-alias-brand-primary); outline-offset: 2px; }
.pps-thumb { display: block; width: 16px; height: 16px; border-radius: 50%; background: var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-base)); transition: transform 120ms ease; }
.pps-switch[aria-checked='false'] .pps-thumb { background: var(--dsw-alias-switch-thumb, var(--dsw-alias-bg-base)); }
.pps-switch[aria-checked='true'] .pps-thumb { transform: translateX(16px); }
.pps-input, .pps-select, .pps-textarea { box-sizing: border-box; border: 0.5px solid var(--dsw-alias-border-l4, var(--dsw-alias-border-l2)); border-radius: 8px; background: var(--dsw-alias-bg-layer-3, var(--dsw-alias-bg-base)); font: inherit; font-size: 13px; line-height: 1.5; color: var(--dsw-alias-label-primary); }
.pps-input, .pps-select { height: 34px; padding: 0 12px; }
.pps-select { max-width: 240px; cursor: pointer; }
.pps-textarea { width: 100%; min-height: 72px; padding: 8px 12px; resize: vertical; }
.pps-textarea.pps-system { min-height: 140px; }
.pps-input:focus-visible, .pps-select:focus-visible, .pps-textarea:focus-visible { outline: none; border-color: var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)); box-shadow: 0 0 0 1px var(--dsw-alias-state-business-primary, var(--dsw-alias-brand-primary)); }
.pps-input:disabled, .pps-select:disabled, .pps-textarea:disabled { color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); cursor: default; }
.pps-input[aria-invalid='true'] { border-color: var(--dsw-alias-state-error-primary); }
.pps-input::placeholder, .pps-textarea::placeholder { color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); }
.pps-button { box-sizing: border-box; display: inline-flex; align-items: center; justify-content: center; gap: 4px; height: 28px; padding: 0 10px; border: 0.5px solid transparent; border-radius: 6px; background: transparent; box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3, var(--dsw-alias-border-l2)); font: inherit; font-size: 12px; line-height: 18px; color: var(--dsw-alias-label-primary); cursor: pointer; white-space: nowrap; }
.pps-button.pps-md { height: 34px; padding: 0 14px; font-size: 14px; border-radius: 8px; }
.pps-button.pps-primary { background: var(--dsw-alias-button-primary-fill, var(--dsw-alias-label-primary)); color: var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-base)); box-shadow: none; }
.pps-button.pps-ghost { box-shadow: none; color: var(--dsw-alias-label-secondary); }
.pps-button.pps-danger { color: var(--dsw-alias-state-error-primary); }
.pps-button:disabled { cursor: not-allowed; opacity: 0.4; }
@media (hover: hover) {
  .pps-button:hover:not(:disabled):not(.pps-primary) { background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
  .pps-button.pps-primary:hover:not(:disabled) { background: var(--dsw-alias-button-primary-hover, var(--dsw-alias-label-primary)); }
  .pps-iconButton:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); color: var(--dsw-alias-label-primary); }
  .pps-addButton:hover:not(:disabled) { background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
  .pps-seg:hover:not(:disabled) { color: var(--dsw-alias-label-primary); }
}
.pps-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
.pps-preset { display: flex; flex-direction: column; }
.pps-preset.pps-active { border-color: var(--dsw-alias-border-selected, var(--dsw-alias-brand-primary)); }
.pps-presetMain { display: flex; flex-direction: column; gap: 8px; padding: 14px 16px 12px; }
.pps-presetHead { display: flex; align-items: center; gap: 8px; }
.pps-presetName { min-width: 0; font-size: 15px; font-weight: 500; line-height: 1.4; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pps-tag { flex: none; padding: 1px 8px; border-radius: 999px; font-size: 11px; line-height: 17px; white-space: nowrap; color: var(--dsw-alias-label-secondary); box-shadow: inset 0 0 0 0.5px var(--dsw-alias-border-l3, var(--dsw-alias-border-l2)); }
.pps-tag.pps-solid { background: var(--dsw-alias-brand-primary); color: var(--dsw-alias-label-primary-foreground, var(--dsw-alias-bg-base)); box-shadow: none; }
.pps-presetId { margin-left: auto; flex-shrink: 0; max-width: 40%; font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 11px; line-height: 21px; color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.pps-meta { font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); }
.pps-excerpt { margin: 0; font-size: 13px; line-height: 1.55; color: var(--dsw-alias-label-secondary); display: -webkit-box; -webkit-box-orient: vertical; -webkit-line-clamp: 3; overflow: hidden; overflow-wrap: anywhere; white-space: pre-wrap; }
.pps-presetFoot { display: flex; align-items: center; flex-wrap: wrap; gap: 6px; padding: 8px 12px; border-top: 0.5px solid var(--dsw-alias-border-l2); }
.pps-spacer { flex: 1; }
.pps-confirm { padding-left: 4px; font-size: 12px; line-height: 1.5; color: var(--dsw-alias-label-secondary); }
.pps-addButton { box-sizing: border-box; display: flex; align-items: center; justify-content: center; gap: 6px; height: 44px; border: 1px dashed var(--dsw-alias-border-l3, var(--dsw-alias-border-l2)); border-radius: 10px; font: inherit; font-size: 14px; line-height: 22px; background: transparent; color: var(--dsw-alias-label-primary); cursor: pointer; }
.pps-addButton:disabled { opacity: 0.4; cursor: default; }
.pps-editor { display: flex; flex-direction: column; gap: 16px; padding: 16px; }
.pps-editorTitle { margin: 0; font-size: 14px; font-weight: 500; line-height: 22px; }
.pps-field { display: flex; flex-direction: column; gap: 6px; }
.pps-fieldLabel { font-size: 13px; font-weight: 500; line-height: 1.5; }
.pps-fieldRow { display: flex; gap: 12px; flex-wrap: wrap; }
.pps-fieldRow > .pps-field { flex: 1 1 200px; min-width: 0; }
.pps-segments { display: inline-flex; align-self: flex-start; gap: 2px; padding: 4px; border-radius: 8px; background: var(--dsw-alias-interactive-bg-hover, var(--dsw-alias-bg-layer-2)); }
.pps-seg { height: 28px; padding: 0 14px; border: 0; border-radius: 6px; background: transparent; color: var(--dsw-alias-label-secondary); font: inherit; font-size: 13px; font-weight: 500; white-space: nowrap; cursor: pointer; }
.pps-seg[aria-pressed='true'] { background: var(--dsw-alias-bg-layer-1); color: var(--dsw-alias-label-primary); box-shadow: 0 0 0 0.5px var(--dsw-alias-border-l2); }
.pps-seg:disabled { cursor: default; opacity: 0.4; }
.pps-messages { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; }
.pps-message { display: flex; flex-direction: column; gap: 6px; }
.pps-messageHead { display: flex; align-items: center; gap: 4px; }
.pps-messageHead .pps-select { height: 28px; padding: 0 8px; font-size: 12px; }
.pps-iconButton { display: inline-flex; align-items: center; justify-content: center; width: 28px; height: 28px; padding: 0; border: 0; border-radius: 6px; background: none; color: var(--dsw-alias-label-tertiary, var(--dsw-alias-label-secondary)); cursor: pointer; }
.pps-iconButton:disabled { opacity: 0.35; cursor: default; }
.pps-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.pps-editorFoot { display: flex; align-items: center; justify-content: flex-end; flex-wrap: wrap; gap: 8px; }
.pps-editorFoot .pps-error, .pps-editorFoot .pps-confirm { flex: 1 1 200px; padding-left: 0; }
.pps-commands { margin: 0; display: grid; grid-template-columns: minmax(0, max-content) minmax(0, 1fr); gap: 8px 16px; padding: 14px 16px; }
.pps-commands dt { font-size: 12px; line-height: 20px; color: var(--dsw-alias-label-secondary); overflow-wrap: anywhere; }
.pps-commands code { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; color: var(--dsw-alias-label-primary); }
.pps-commands dd { margin: 0; font-size: 13px; line-height: 20px; color: var(--dsw-alias-label-secondary); }
@media (max-width: 560px) {
  .pps-commands { grid-template-columns: minmax(0, 1fr); gap: 2px 0; }
  .pps-commands dd { margin-bottom: 8px; }
  .pps-row { flex-wrap: wrap; }
}
@media (prefers-reduced-motion: reduce) { .pps-thumb { transition: none; } }
`

    const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]*$/u
    const POSITIONS = ['before', 'after', 'replace']

    function slug(name) {
      return name.trim().toLowerCase().replace(/[^a-z0-9]+/gu, '-').replace(/^-+|-+$/gu, '').slice(0, 40)
    }

    function uniqueId(base, taken) {
      const root = base === '' ? 'preset' : base
      if (base !== '' && !taken.has(root)) return root
      for (let index = base === '' ? 1 : 2; ; index += 1) {
        const candidate = `${root}-${index}`
        if (!taken.has(candidate)) return candidate
      }
    }

    const clonePreset = preset => ({
      id: preset.id,
      name: preset.name ?? '',
      position: POSITIONS.includes(preset.position) ? preset.position : 'before',
      system: preset.system ?? '',
      messages: (preset.messages ?? []).map(message => ({
        role: message.role === 'assistant' ? 'assistant' : 'user',
        content: message.content ?? '',
      })),
    })

    function Icon({ size = 16 }) {
      return h('svg', { width: size, height: size, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('path', {
          d: 'M3.5 2.75h9a1.25 1.25 0 0 1 1.25 1.25v6a1.25 1.25 0 0 1-1.25 1.25H8.4L5.5 13.6v-2.35h-2A1.25 1.25 0 0 1 2.25 10V4A1.25 1.25 0 0 1 3.5 2.75Z',
          stroke: 'currentColor', strokeWidth: 1.2, strokeLinejoin: 'round',
        }),
        h('path', { d: 'M5 5.75h6M5 8.25h3.5', stroke: 'currentColor', strokeWidth: 1.2, strokeLinecap: 'round' }))
    }

    function Glyph({ d }) {
      return h('svg', { width: 14, height: 14, viewBox: '0 0 16 16', fill: 'none', 'aria-hidden': true },
        h('path', { d, stroke: 'currentColor', strokeWidth: 1.4, strokeLinecap: 'round', strokeLinejoin: 'round' }))
    }

    function Switch({ checked, onChange, label, disabled, describedBy }) {
      return h('button', {
        type: 'button', role: 'switch', className: 'pps-switch', 'aria-checked': checked, 'aria-label': label,
        'aria-describedby': describedBy, disabled, onClick: () => { onChange(!checked) },
      }, h('span', { className: 'pps-thumb' }))
    }

    function Button({ variant, size, className, ...rest }) {
      const classes = ['pps-button', size === 'md' ? 'pps-md' : '', variant ? `pps-${variant}` : '', className ?? '']
      return h('button', { type: 'button', className: classes.filter(Boolean).join(' '), ...rest })
    }

    let rowKey = 0
    const withKeys = messages => messages.map(message => ({ ...message, key: ++rowKey }))
    const fingerprint = draft => JSON.stringify([
      draft.id, draft.name, draft.position, draft.system, draft.messages.map(message => [message.role, message.content]),
    ])

    /** Staged editor of one preset; nothing is written until Save. */
    function PresetEditor({ t, initial, isNew, takenIds, busy, error, onSave, onCancel }) {
      const [draft, setDraft] = useState(() => ({ ...initial, messages: withKeys(initial.messages) }))
      const [idEdited, setIdEdited] = useState(!isNew)
      const [submitted, setSubmitted] = useState(false)
      const [discarding, setDiscarding] = useState(false)
      /** Key of the message row added last; its text box takes focus when it mounts. */
      const [added, setAdded] = useState(0)
      const nameRef = useRef(null)
      const idRef = useRef(null)
      useEffect(() => { nameRef.current?.focus() }, [])
      const patch = change => { setDraft(current => ({ ...current, ...change })) }
      const dirty = fingerprint(draft) !== fingerprint(initial)
      const idError = draft.id.trim() === '' ? t('idRequired')
        : !ID_PATTERN.test(draft.id.trim()) ? t('idInvalid')
          : takenIds.has(draft.id.trim()) ? t('idTaken') : null
      const setName = (name) => {
        patch(idEdited ? { name } : { name, id: uniqueId(slug(name), takenIds) })
      }
      const setMessage = (key, change) => {
        patch({ messages: draft.messages.map(message => message.key === key ? { ...message, ...change } : message) })
      }
      const move = (index, delta) => {
        const next = draft.messages.slice()
        const [moved] = next.splice(index, 1)
        next.splice(index + delta, 0, moved)
        patch({ messages: next })
      }
      const addMessage = (role) => {
        const [row] = withKeys([{ role, content: '' }])
        setAdded(row.key)
        patch({ messages: [...draft.messages, row] })
      }
      const submit = () => {
        setSubmitted(true)
        if (idError !== null) {
          idRef.current?.focus()
          return
        }
        onSave({
          id: draft.id.trim(),
          name: draft.name.trim(),
          position: draft.position,
          system: draft.system,
          messages: draft.messages
            .filter(message => message.content.trim() !== '')
            .map(message => ({ role: message.role, content: message.content })),
        })
      }
      const requestCancel = () => {
        if (dirty) setDiscarding(true)
        else onCancel()
      }
      const onKeyDown = (event) => {
        // While composing, Escape belongs to the input method; only a plain Escape leaves the editor.
        if (event.key !== 'Escape' || event.nativeEvent?.isComposing) return
        event.preventDefault()
        event.stopPropagation()
        if (discarding) setDiscarding(false)
        else requestCancel()
      }
      const showIdError = submitted && idError !== null
      return h('div', { className: 'pps-card pps-editor', onKeyDown, 'data-prompt-preset-editor': true },
        h('h4', { className: 'pps-editorTitle' }, t(isNew ? 'newPreset' : 'editPreset')),
        h('div', { className: 'pps-fieldRow' },
          h('div', { className: 'pps-field' },
            h('label', { className: 'pps-fieldLabel', htmlFor: 'pps-preset-name' }, t('name')),
            h('input', {
              id: 'pps-preset-name', ref: nameRef, className: 'pps-input', value: draft.name,
              placeholder: t('namePlaceholder'), disabled: busy,
              onChange: (event) => { setName(event.target.value) },
            })),
          h('div', { className: 'pps-field' },
            h('label', { className: 'pps-fieldLabel', htmlFor: 'pps-preset-id' }, t('id')),
            h('input', {
              id: 'pps-preset-id', ref: idRef, className: 'pps-input', value: draft.id, disabled: busy, spellCheck: false,
              'aria-invalid': showIdError, 'aria-describedby': 'pps-preset-id-note',
              onChange: (event) => { setIdEdited(true); patch({ id: event.target.value }) },
            }),
            showIdError
              ? h('span', { id: 'pps-preset-id-note', className: 'pps-error', role: 'alert' }, idError)
              : h('span', { id: 'pps-preset-id-note', className: 'pps-hint' }, t('idHint', { id: draft.id.trim() || 'id' })))),
        h('div', { className: 'pps-field' },
          h('span', { className: 'pps-fieldLabel', id: 'pps-position-label' }, t('position')),
          h('div', { className: 'pps-segments', role: 'group', 'aria-labelledby': 'pps-position-label' },
            POSITIONS.map(position => h('button', {
              key: position, type: 'button', className: 'pps-seg', disabled: busy,
              'aria-pressed': draft.position === position, onClick: () => { patch({ position }) },
            }, t(position)))),
          h('span', { className: 'pps-hint', id: 'pps-position-hint' }, t(`${draft.position}Hint`)),
          h('textarea', {
            className: 'pps-textarea pps-system', value: draft.system, placeholder: t('systemPlaceholder'), disabled: busy,
            'aria-labelledby': 'pps-position-label', 'aria-describedby': 'pps-position-hint',
            onChange: (event) => { patch({ system: event.target.value }) },
          })),
        h('div', { className: 'pps-field' },
          h('span', { className: 'pps-fieldLabel' }, t('messages')),
          h('span', { className: 'pps-hint' }, t('messagesHint')),
          draft.messages.length === 0 ? null : h('ol', { className: 'pps-messages' },
            draft.messages.map((message, index) => {
              const number = index + 1
              const roleLabel = t(message.role === 'assistant' ? 'roleAssistant' : 'roleUser')
              return h('li', { key: message.key, className: 'pps-message' },
                h('div', { className: 'pps-messageHead' },
                  h('select', {
                    className: 'pps-select', value: message.role, disabled: busy, 'aria-label': `${t('role')} ${number}`,
                    onChange: (event) => { setMessage(message.key, { role: event.target.value }) },
                  },
                  h('option', { value: 'user' }, t('roleUser')),
                  h('option', { value: 'assistant' }, t('roleAssistant'))),
                  h('span', { className: 'pps-spacer' }),
                  h('button', {
                    type: 'button', className: 'pps-iconButton', title: t('moveUp'), 'aria-label': `${t('moveUp')} ${number}`,
                    disabled: busy || index === 0, onClick: () => { move(index, -1) },
                  }, h(Glyph, { d: 'M8 12.5v-9M4.5 7 8 3.5 11.5 7' })),
                  h('button', {
                    type: 'button', className: 'pps-iconButton', title: t('moveDown'), 'aria-label': `${t('moveDown')} ${number}`,
                    disabled: busy || index === draft.messages.length - 1, onClick: () => { move(index, 1) },
                  }, h(Glyph, { d: 'M8 3.5v9M4.5 9 8 12.5 11.5 9' })),
                  h('button', {
                    type: 'button', className: 'pps-iconButton', title: t('removeMessage'), 'aria-label': `${t('removeMessage')} ${number}`,
                    disabled: busy, onClick: () => { patch({ messages: draft.messages.filter(row => row.key !== message.key) }) },
                  }, h(Glyph, { d: 'M4 4l8 8M12 4l-8 8' }))),
                h('textarea', {
                  className: 'pps-textarea', value: message.content, placeholder: t('messagePlaceholder'), disabled: busy,
                  autoFocus: message.key === added, 'aria-label': `${roleLabel} ${number}`,
                  onChange: (event) => { setMessage(message.key, { content: event.target.value }) },
                }))
            })),
          h('div', { className: 'pps-actions' },
            h(Button, { disabled: busy, onClick: () => { addMessage('user') } }, t('addUser')),
            h(Button, { disabled: busy, onClick: () => { addMessage('assistant') } }, t('addAssistant')))),
        discarding
          ? h('div', { className: 'pps-editorFoot' },
              h('span', { className: 'pps-confirm', role: 'alert' }, t('discardConfirm')),
              h(Button, { size: 'md', autoFocus: true, onClick: () => { setDiscarding(false) } }, t('keepEditing')),
              h(Button, { size: 'md', variant: 'danger', onClick: onCancel }, t('discard')))
          : h('div', { className: 'pps-editorFoot' },
              error === null ? null : h('span', { className: 'pps-error', role: 'alert' }, error),
              h(Button, { size: 'md', disabled: busy, onClick: requestCancel }, t('cancel')),
              h(Button, { size: 'md', variant: 'primary', disabled: busy, onClick: submit }, t(busy ? 'saving' : 'save'))))
    }

    function createSection(form, fallbackT) {
      const subscribe = listener => form.subscribe(listener)
      const getSnapshot = () => form.getSnapshot()

      return function PromptPresetsSection(props) {
        const t = typeof props.t === 'function' ? props.t : fallbackT
        const snapshot = useSyncExternalStore(subscribe, getSnapshot)
        const latest = useRef(snapshot)
        latest.current = snapshot
        const [busy, setBusy] = useState(false)
        const [error, setError] = useState(null)
        /** null, or `{ index, initial }` with index -1 for a new preset. */
        const [editing, setEditing] = useState(null)
        const [removing, setRemoving] = useState(null)
        const [placeholderDraft, setPlaceholderDraft] = useState(null)
        const errorRef = useRef(null)
        useEffect(() => {
          if (error !== null) errorRef.current?.scrollIntoView?.({ block: 'nearest' })
        }, [error])

        const commit = useCallback(async (ops) => {
          setBusy(true)
          setError(null)
          try {
            const accepted = await form.mutate(ops, latest.current.revision)
            if (!accepted) setError(t('saveRefused'))
            return accepted
          } catch (failure) {
            setError(`${t('saveFailed')}: ${failure instanceof Error ? failure.message : String(failure)}`)
            return false
          } finally {
            setBusy(false)
          }
        }, [t])

        const value = snapshot.value
        const presets = useMemo(() => Array.isArray(value?.presets) ? value.presets : [], [value])
        const style = h('style', null, CSS)
        const header = h('div', { className: 'pps-header' },
          h('h2', { className: 'pps-title' }, t('nav')),
          h('p', { className: 'pps-intro' }, t('intro')))

        if (snapshot.status !== 'ready' || value === undefined) {
          return h('section', { className: 'pps-section' }, style, header,
            h('p', { className: 'pps-notice', role: 'status' }, t(snapshot.status === 'unavailable' ? 'unavailable' : 'loading')))
        }

        const locked = busy || !snapshot.writable
        const enabled = value.enabled !== false
        const defaultId = typeof value.defaultPreset === 'string' ? value.defaultPreset : ''
        const hasDefault = presets.some(preset => preset.id === defaultId)
        const set = (field, next) => commit([{ op: 'set', path: [field], value: next }])

        const savePreset = async (preset) => {
          const index = editing.index
          const next = presets.map(clonePreset)
          const ops = []
          if (index < 0) next.push(preset)
          else {
            if (presets[index].id === defaultId && preset.id !== defaultId) ops.push({ op: 'set', path: ['defaultPreset'], value: preset.id })
            next[index] = preset
          }
          ops.unshift({ op: 'set', path: ['presets'], value: next })
          if (await commit(ops)) setEditing(null)
        }

        const removePreset = async (index) => {
          const ops = [{ op: 'set', path: ['presets'], value: presets.filter((_, at) => at !== index).map(clonePreset) }]
          if (presets[index].id === defaultId) ops.push({ op: 'set', path: ['defaultPreset'], value: '' })
          if (await commit(ops)) setRemoving(null)
        }

        const duplicate = (index) => {
          const source = clonePreset(presets[index])
          const taken = new Set(presets.map(preset => preset.id))
          const label = source.name || source.id
          setRemoving(null)
          setEditing({ index: -1, initial: { ...source, id: uniqueId(`${source.id}-copy`, taken), name: t('copyOf', { name: label }) } })
        }

        const startNew = () => {
          const taken = new Set(presets.map(preset => preset.id))
          setRemoving(null)
          setEditing({ index: -1, initial: { id: uniqueId('', taken), name: '', position: 'before', system: '', messages: [] } })
        }

        const editor = (index, initial) => h(PresetEditor, {
          t, initial, isNew: index < 0, busy, error,
          takenIds: new Set(presets.filter((_, at) => at !== index).map(preset => preset.id)),
          onSave: savePreset,
          onCancel: () => { setEditing(null); setError(null) },
        })

        const presetCard = (preset, index) => {
          if (editing !== null && editing.index === index) {
            return h('li', { key: `edit-${index}` }, editor(index, editing.initial))
          }
          const isDefault = preset.id === defaultId
          const position = POSITIONS.includes(preset.position) ? preset.position : 'before'
          const system = (preset.system ?? '').trim()
          const count = (preset.messages ?? []).length
          const meta = []
          if (position === 'replace') meta.push(t('replaceCard'))
          else if (system !== '') meta.push(t(position))
          if (count > 0) meta.push(count === 1 ? t('messageCountOne') : t('messageCount', { count }))
          const excerpt = system !== '' ? system : t(position === 'replace' ? 'blankReplace' : 'noSystem')
          const label = (preset.name ?? '').trim() || preset.id
          const blocked = locked || editing !== null
          return h('li', {
            key: preset.id, className: ['pps-card', 'pps-preset', isDefault && enabled ? 'pps-active' : ''].filter(Boolean).join(' '),
            'data-prompt-preset-id': preset.id,
          },
          h('div', { className: 'pps-presetMain' },
            h('div', { className: 'pps-presetHead' },
              h('span', { className: 'pps-presetName', title: label }, label),
              isDefault ? h('span', { className: enabled ? 'pps-tag pps-solid' : 'pps-tag' }, t('inUse')) : null,
              h('code', { className: 'pps-presetId', title: preset.id }, preset.id)),
            meta.length === 0 ? null : h('span', { className: 'pps-meta' }, meta.join(' · ')),
            h('p', { className: 'pps-excerpt' }, excerpt)),
          h('div', { className: 'pps-presetFoot' },
            removing === index
              ? [
                  h('span', { key: 'q', className: 'pps-confirm', role: 'alert' },
                    isDefault ? `${t('confirmRemove', { name: label })} ${t('removeDefaultNote')}` : t('confirmRemove', { name: label })),
                  h('span', { key: 's', className: 'pps-spacer' }),
                  h(Button, { key: 'c', disabled: busy, autoFocus: true, onClick: () => { setRemoving(null) } }, t('cancel')),
                  h(Button, { key: 'd', variant: 'danger', disabled: locked, onClick: () => { void removePreset(index) } }, t('remove')),
                ]
              : [
                  h(Button, {
                    key: 'default', disabled: blocked,
                    onClick: () => { void set('defaultPreset', isDefault ? '' : preset.id) },
                  }, t(isDefault ? 'unsetDefault' : 'setDefault')),
                  h('span', { key: 's', className: 'pps-spacer' }),
                  h(Button, {
                    key: 'edit', variant: 'ghost', disabled: blocked, 'aria-label': `${t('edit')}: ${label}`,
                    onClick: () => { setRemoving(null); setError(null); setEditing({ index, initial: clonePreset(preset) }) },
                  }, t('edit')),
                  h(Button, {
                    key: 'dup', variant: 'ghost', disabled: blocked, 'aria-label': `${t('duplicate')}: ${label}`,
                    onClick: () => { duplicate(index) },
                  }, t('duplicate')),
                  h(Button, {
                    key: 'del', variant: 'ghost', className: 'pps-danger', disabled: blocked, 'aria-label': `${t('remove')}: ${label}`,
                    onClick: () => { setRemoving(index) },
                  }, t('remove')),
                ]))
        }

        const placeholderValue = placeholderDraft ?? (typeof value.placeholder === 'string' ? value.placeholder : '')
        const savePlaceholder = () => {
          if (placeholderDraft === null) return
          const next = placeholderDraft.trim()
          setPlaceholderDraft(null)
          if (next !== '' && next !== value.placeholder) void set('placeholder', next)
        }

        // Literal command text is monospace; the argument placeholder stays in the page font.
        const commands = [
          ['/prompt', '', 'cmdList'],
          ['/prompt use', `<${t('argPreset')}>`, 'cmdUse'],
          ['/prompt off', '', 'cmdOff'],
          ['/prompt default', '', 'cmdDefault'],
          ['/prompt before|after|replace', `<${t('argText')}>`, 'cmdText'],
          ['/prompt clear', '', 'cmdClear'],
          ['/prompt user', `<${t('argText')}>`, 'cmdUser'],
          ['/prompt assistant', `<${t('argText')}>`, 'cmdAssistant'],
          ['/prompt play', `[${t('argPreset')}]`, 'cmdPlay'],
        ]

        let listNotice = null
        if (presets.length === 0) listNotice = editing === null ? t('empty') : null
        else if (!enabled) listNotice = t('offNotice')
        else if (!hasDefault) listNotice = t('noDefault')

        return h('section', { className: 'pps-section', 'data-prompt-presets': true }, style, header,
          snapshot.writable ? null : h('p', { className: 'pps-notice' }, t('readOnly')),
          error === null || editing !== null ? null : h('p', { ref: errorRef, className: 'pps-error', role: 'alert' }, error),
          h('div', { className: 'pps-card' },
            h('div', { className: 'pps-row' },
              h('div', { className: 'pps-rowText' },
                h('span', { className: 'pps-label' }, t('enabled')),
                h('p', { className: 'pps-hint', id: 'pps-enabled-hint' }, t('enabledHint'))),
              h(Switch, {
                checked: enabled, label: t('enabled'), describedBy: 'pps-enabled-hint', disabled: locked,
                onChange: (next) => { void set('enabled', next) },
              })),
            h('div', { className: 'pps-row' },
              h('div', { className: 'pps-rowText' },
                h('label', { className: 'pps-label', htmlFor: 'pps-default-preset' }, t('defaultPreset')),
                h('p', { className: 'pps-hint' }, t('defaultPresetHint'))),
              h('select', {
                id: 'pps-default-preset', className: 'pps-select', disabled: locked || presets.length === 0,
                value: hasDefault ? defaultId : '',
                onChange: (event) => { void set('defaultPreset', event.target.value) },
              },
              h('option', { value: '' }, t('none')),
              presets.map(preset => h('option', { key: preset.id, value: preset.id }, (preset.name ?? '').trim() || preset.id))))),
          h('section', { className: 'pps-group' },
            h('h3', { className: 'pps-groupHead' }, t('presets')),
            listNotice === null ? null : h('p', { className: 'pps-notice' }, listNotice),
            presets.length === 0 ? null : h('ul', { className: 'pps-list' }, presets.map(presetCard)),
            editing !== null && editing.index < 0
              ? editor(-1, editing.initial)
              : h('button', {
                  type: 'button', className: 'pps-addButton', disabled: locked || editing !== null, onClick: startNew,
                }, h(Glyph, { d: 'M8 3.5v9M3.5 8h9' }), t('add'))),
          h('section', { className: 'pps-group' },
            h('h3', { className: 'pps-groupHead' }, t('options')),
            h('div', { className: 'pps-card' },
              h('div', { className: 'pps-row' },
                h('div', { className: 'pps-rowText' },
                  h('span', { className: 'pps-label' }, t('subagents')),
                  h('p', { className: 'pps-hint', id: 'pps-subagents-hint' }, t('subagentsHint'))),
                h(Switch, {
                  checked: value.applyToSubagents === true, label: t('subagents'), describedBy: 'pps-subagents-hint', disabled: locked,
                  onChange: (next) => { void set('applyToSubagents', next) },
                })),
              h('div', { className: 'pps-row' },
                h('div', { className: 'pps-rowText' },
                  h('label', { className: 'pps-label', htmlFor: 'pps-placeholder' }, t('placeholder')),
                  h('p', { className: 'pps-hint' }, t('placeholderHint'))),
                h('input', {
                  id: 'pps-placeholder', className: 'pps-input', style: { width: 140 }, value: placeholderValue, disabled: locked,
                  onChange: (event) => { setPlaceholderDraft(event.target.value) },
                  onBlur: savePlaceholder,
                  onKeyDown: (event) => { if (event.key === 'Enter' && !event.nativeEvent?.isComposing) event.currentTarget.blur() },
                })),
              h('div', { className: 'pps-row' },
                h('div', { className: 'pps-rowText' },
                  h('label', { className: 'pps-label', htmlFor: 'pps-language' }, t('language')),
                  h('p', { className: 'pps-hint' }, t('languageHint'))),
                h('select', {
                  id: 'pps-language', className: 'pps-select', disabled: locked,
                  value: ['zh', 'en'].includes(value.language) ? value.language : 'auto',
                  onChange: (event) => { void set('language', event.target.value) },
                },
                h('option', { value: 'auto' }, t('languageAuto')),
                h('option', { value: 'zh' }, '中文'),
                h('option', { value: 'en' }, 'English'))))),
          h('section', { className: 'pps-group' },
            h('h3', { className: 'pps-groupHead' }, t('commands')),
            h('p', { className: 'pps-hint' }, t('commandsHint')),
            h('dl', { className: 'pps-card pps-commands' },
              commands.flatMap(([literal, argument, key]) => [
                h('dt', { key: `t-${key}` }, h('code', null, literal), argument === '' ? null : ` ${argument}`),
                h('dd', { key: `d-${key}` }, t(key)),
              ]))))
      }
    }

    return {
      inject: ['slots', 'locale', 'configForms'],
      apply(ctx) {
        ctx.effect(() => ctx.locale.register(NS, { en, zh }), 'prompt-presets: dictionaries')
        const t = ctx.locale.bind(NS)
        const Section = createSection(ctx.configForms.get(ENTRY), t)
        ctx.slots.inject('settings.section', () => ctx.slots.register({
          name: 'settings.section', id: SECTION, order: 30, label: () => t('nav'), locale: NS,
        }, Section))
        ctx.slots.inject('settings.section.icon', () => ctx.slots.register({
          name: 'settings.section.icon', id: SECTION,
        }, Icon))
      },
    }
  },
})
