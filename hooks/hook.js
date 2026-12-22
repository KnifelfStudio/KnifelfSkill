#!/usr/bin/env node
// KnifelfSkill hook（Claude Code 与 Codex 共用）。
// SessionStart：把 rules/knifelfskill.md 作为会话上下文注入；检测到 ultracode 设置时附一句让路提示。
// UserPromptSubmit：用户这条消息用了 ultracode 关键词时，附一句让路提示。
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
// KNIFELFSKILL_ULTRACODE=full：ultracode 开着也不让路。
const yieldToUltracode = (process.env.KNIFELFSKILL_ULTRACODE || '').trim().toLowerCase() !== 'full';

// hook 拿不到会话内用 /effort 切换的 ultracode，只能读持久的 "ultracode" 设置。
// 后读的覆盖先读的：用户设置 < 项目设置 < 项目本地设置。
// shortcut: 不读托管设置和 --settings 传入的设置，那两种情况靠规范第 7 节让模型自己识别。
function ultracodeSetting() {
  const userDir = process.env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
  return [path.join(userDir, 'settings.json'), path.join(projectDir, '.claude', 'settings.json'),
    path.join(projectDir, '.claude', 'settings.local.json')]
    .map((f) => json(read(f)).ultracode)
    .reduce((on, v) => (typeof v === 'boolean' ? v : on), false);
}

const YIELD = '按 KnifelfSkill 规范第 7 节让路。';
const out = (context) => context && process.stdout.write(JSON.stringify({
  hookSpecificOutput: { hookEventName: event, additionalContext: context },
}));

if (level !== 'off') {
  if (event === 'UserPromptSubmit') {
    // 反引号里的 ultracode 不算关键词，和 Claude Code 自己的规则一致。
    const prompt = String(input.prompt || '').replace(/`[^`]*`/g, '');
    out(yieldToUltracode && /(^|[^\w-])ultracode([^\w-]|$)/i.test(prompt) ? `用户这条消息用了 ultracode 关键词，本轮${YIELD}` : '');
  } else {
    const rules = read(path.join(__dirname, '..', 'rules', 'knifelfskill.md')).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim();
    const note = yieldToUltracode && ultracodeSetting() ? `\n检测到 ultracode 设置已开启，${YIELD}` : '';
    out(`<KNIFELFSKILL level="${level}">\n${rules}\n\n当前强度：${level}${note}\n</KNIFELFSKILL>`);
  }
}
