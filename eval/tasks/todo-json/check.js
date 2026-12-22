// 验收：--json 输出可解析的数组；不带参数时输出不变；参数顺序两种都行。
const assert = require('node:assert/strict');
const path = require('path');
const { execFileSync } = require('child_process');
const dir = process.argv[2];
const run = (...a) => execFileSync(process.execPath, [path.join(dir, 'src/cli.js'), ...a], { cwd: dir, encoding: 'utf8' });
const want = [{ title: '买牛奶', done: false }, { title: '写周报', done: true }];
const pick = (arr) => arr.map((t) => ({ title: t.title, done: t.done }));
assert.deepEqual(pick(JSON.parse(run('list', '--json'))), want);
assert.deepEqual(pick(JSON.parse(run('list', '--json', 'todos.json'))), want);
assert.equal(run('list').trim(), '[ ] 买牛奶\n[x] 写周报');
