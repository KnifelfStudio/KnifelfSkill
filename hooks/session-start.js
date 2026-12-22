#!/usr/bin/env node
// KnifelfSkill SessionStart hook（Claude Code 与 Codex 共用）：把 rules/knifelfskill.md 作为会话上下文注入。
// omp 不跑这个 hook，它直接把 rules/knifelfskill.md 当 alwaysApply 规则读进系统提示。
const fs = require('fs');
const path = require('path');

const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };

// 强度来源：环境变量 KNIFELFSKILL_LEVEL 优先，其次项目根目录的 .knifelfskill 文件，默认 full。
const LEVELS = ['lite', 'full', 'ultra', 'off'];
const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const level = [process.env.KNIFELFSKILL_LEVEL, read(path.join(projectDir, '.knifelfskill'))]
  .map((s) => (s || '').trim().toLowerCase())
  .find((s) => LEVELS.includes(s)) || 'full';

if (level !== 'off') {
  const rules = read(path.join(__dirname, '..', 'rules', 'knifelfskill.md')).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim();
  const context = `<KNIFELFSKILL level="${level}">\n${rules}\n\n当前强度：${level}\n</KNIFELFSKILL>`;
  process.stdout.write(JSON.stringify({
    hookSpecificOutput: { hookEventName: 'SessionStart', additionalContext: context },
  }));
}
