#!/usr/bin/env node
// Claude Code 和 Codex 的 hook 入口：读 stdin 的 hook 输入，交给 core.js，把结果写到 stdout。
const fs = require('fs');
const { handle } = require('./core');

let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8')); } catch { /* 没有输入时按 SessionStart 处理 */ }
const result = handle(input);
if (result) process.stdout.write(JSON.stringify(result));
