#!/usr/bin/env node
// KnifelfSkill hook（Claude Code 与 Codex 共用）。
// SessionStart：把 rules/knifelfskill.md 作为会话上下文注入；Claude Code 的 ultracode 设置开着时附一句让路提示。
// UserPromptSubmit：用户这条消息用了 ultracode 关键词时，附一句让路提示（只在 Claude Code）。
// omp 不跑 hook，它直接把 rules/knifelfskill.md 当 alwaysApply 规则读进系统提示。
const fs = require('fs');
const os = require('os');
const path = require('path');

const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };
const json = (text) => { try { return JSON.parse(text); } catch { return {}; } };

const input = json(read(0));
const event = input.hook_event_name || 'SessionStart';
const projectDir = process.env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

// 强度来源：环境变量 KNIFELFSKILL_LEVEL 优先，其次项目根目录的 .knifelfskill 文件，默认 full。
const LEVELS = ['lite', 'full', 'ultra', 'off'];
const level = [process.env.KNIFELFSKILL_LEVEL, read(path.join(projectDir, '.knifelfskill'))]
  .map((s) => (s || '').trim().toLowerCase())
  .find((s) => LEVELS.includes(s)) || 'full';
// ultracode 只在 Claude Code 里有。Codex 给 hook 设了自己的 PLUGIN_ROOT，借它认出 Codex，免得读到
// 同机 Claude Code 的设置而误让路。KNIFELFSKILL_ULTRACODE=full：ultracode 开着也不让路。
const yieldToUltracode = !process.env.PLUGIN_ROOT
  && (process.env.KNIFELFSKILL_ULTRACODE || '').trim().toLowerCase() !== 'full';

// hook 拿不到会话内用 /effort 或 --effort 打开的 ultracode，只能读持久设置。
// 后读的覆盖先读的：用户设置 < 项目设置 < 项目本地设置。
// shortcut: 不读托管设置和 --settings 传入的设置，那两种情况靠规范第 7 节让模型自己识别。
function settings() {
  const userDir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
  return Object.assign({}, ...[path.join(userDir, 'settings.json'), path.join(projectDir, '.claude', 'settings.json'),
    path.join(projectDir, '.claude', 'settings.local.json')].map((f) => json(read(f))));
}
// 关掉动态工作流时 ultracode 和关键词都不起作用，插件也就不该让路。
const s = yieldToUltracode ? settings() : {};
const workflowsOn = !/^(1|true)$/i.test(process.env.CLAUDE_CODE_DISABLE_WORKFLOWS || '') && s.disableWorkflows !== true;

const YIELD = '按 KnifelfSkill 规范第 7 节让路。';
const out = (context) => context && process.stdout.write(JSON.stringify({
  hookSpecificOutput: { hookEventName: event, additionalContext: context },
}));

if (level !== 'off') {
  if (event === 'UserPromptSubmit') {
    // 反引号里的 ultracode 不算关键词，和 Claude Code 自己的规则一致。
    const prompt = String(input.prompt || '').replace(/`[^`]*`/g, '');
    const keyword = workflowsOn && s.workflowKeywordTriggerEnabled !== false && /(^|[^\w-])ultracode([^\w-]|$)/i.test(prompt);
    out(yieldToUltracode && keyword ? `用户这条消息用了 ultracode 关键词，本轮${YIELD}` : '');
  } else {
    const rules = read(path.join(__dirname, '..', 'rules', 'knifelfskill.md')).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim();
    const note = yieldToUltracode && workflowsOn && s.ultracode === true ? `\n检测到 ultracode 设置已开启，${YIELD}` : '';
    out(`<KNIFELFSKILL level="${level}">\n${rules}\n\n当前强度：${level}${note}\n</KNIFELFSKILL>`);
  }
}
