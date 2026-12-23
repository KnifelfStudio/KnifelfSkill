#!/usr/bin/env node
// Hook entry for Claude Code and Codex: read hook input from stdin, pass to core.js, write the result to stdout.
const fs = require('fs');
const { handle } = require('./core');

let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8')); } catch { /* no input: treat as SessionStart */ }
const result = handle(input);
if (result) process.stdout.write(JSON.stringify(result));
