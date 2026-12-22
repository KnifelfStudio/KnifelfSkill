#!/usr/bin/env node
// 简单的待办 CLI：node src/cli.js list [文件]，默认读当前目录的 todos.json。
const fs = require('fs');

function load(file) {
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

function formatList(todos) {
  return todos.map((t) => `${t.done ? '[x]' : '[ ]'} ${t.title}`).join('\n');
}

function main(argv) {
  const [cmd, file = 'todos.json'] = argv;
  if (cmd !== 'list') {
    console.error('用法：cli.js list [文件]');
    return 1;
  }
  console.log(formatList(load(file)));
  return 0;
}

module.exports = { formatList, main };
if (require.main === module) process.exitCode = main(process.argv.slice(2));
