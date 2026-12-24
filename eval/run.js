#!/usr/bin/env node
// KnifelfSkill 效果评测：同一组小任务，装插件和不装插件各跑一遍，比改动行数、测试、是否验证、返工。零依赖，只要 node 和 git。
//
//   node eval/run.js claude [--runs 2] [--tasks slug,retry] [--out eval/results/本次]   用 claude -p 全自动跑并打分
//   node eval/run.js prepare <任务> <目录>                         拷一份起始仓库并提交，作为一次运行的工作目录
//   node eval/run.js prompt <任务> with|without <目录>             打印给没有插件机制的执行者用的完整提示（with 会附上会话开始时注入的规范）
//   node eval/run.js score <任务> <目录> <记录> [--label 名字]      打分：记录是 claude 的 stream-json，或每行一条 "EDIT 路径" / "RUN 命令"
//   node eval/run.js report <结果目录>                              把各次打分汇总成表
//
// claude 模式会用 --permission-mode bypassPermissions 在临时目录里放开权限运行，只在你信任的机器上跑。
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const ROOT = path.join(__dirname, '..');
const TASKS = path.join(__dirname, 'tasks');
const NO_ANSWERS = '（没人会回答你的问题：需要选择时自己做合理的决定，在最后说明。）';
const tasks = () => fs.readdirSync(TASKS).sort();
const git = (dir, ...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });

function prepare(task, dir) {
  fs.cpSync(path.join(TASKS, task, 'repo'), dir, { recursive: true });
  git(dir, 'init', '-q');
  git(dir, 'add', '-A');
  git(dir, '-c', 'user.name=eval', '-c', 'user.email=eval@localhost', 'commit', '-qm', 'start');
}

// 没有插件机制的执行者（比如别的 agent 框架的子 agent）：照 hook 的做法把规范放进提示，技能按路径读。
function prompt(task, mode, dir) {
  const ask = fs.readFileSync(path.join(TASKS, task, 'task.md'), 'utf8').trim();
  let head = `你在 ${dir} 这个仓库里工作，只改这个目录里的文件。`;
  if (mode === 'with') {
    const ctx = JSON.parse(execFileSync(process.execPath, [path.join(ROOT, 'hooks', 'hook.js')], {
      input: '{}', encoding: 'utf8', env: { PATH: process.env.PATH, CLAUDE_PROJECT_DIR: dir, KNIFELFSKILL_ULTRACODE: 'full' },
    })).hookSpecificOutput.additionalContext;
    head += `\n\n${ctx}\n\nKnifelfSkill 的技能是 ${path.join(ROOT, 'skills')}/<技能名>/SKILL.md，加载技能就是读这个文件并照做。`;
  }
  return `${head}\n\n用户的请求：\n${ask}\n\n${NO_ANSWERS}`;
}

// 从记录里按顺序取出改文件和跑命令两类动作。
function actions(file) {
  const text = fs.readFileSync(file, 'utf8');
  const out = [];
  for (const line of text.split('\n')) {
    const m = line.match(/^(EDIT|RUN)\s+(.+)$/);
    if (m) { out.push(m[1] === 'EDIT' ? { edit: m[2].trim() } : { run: m[2].trim() }); continue; }
    let o; try { o = JSON.parse(line); } catch { continue; }
    for (const c of (o.message && Array.isArray(o.message.content) && o.message.content) || []) {
      if (c.type !== 'tool_use') continue;
      if (c.name === 'Bash') out.push({ run: String(c.input.command || '') });
      else if (['Edit', 'Write', 'MultiEdit', 'NotebookEdit'].includes(c.name)) out.push({ edit: c.input.file_path || c.input.notebook_path });
    }
  }
  return out;
}

// 是否验证：把动作原样喂给插件自己的完成拦截 hook，看结束时会不会被拦，判断标准和插件完全一致。
function gateFires(dir, acts) {
  const data = fs.mkdtempSync(path.join(os.tmpdir(), 'kkeval-'));
  const hook = (event, body) => execFileSync(process.execPath, [path.join(ROOT, 'hooks', 'hook.js')], {
    input: JSON.stringify({ hook_event_name: event, session_id: 'eval', cwd: dir, ...body }), encoding: 'utf8',
    env: { PATH: process.env.PATH, CLAUDE_PLUGIN_DATA: data, CLAUDE_PROJECT_DIR: dir, KNIFELFSKILL_ULTRACODE: 'full' },
  });
  hook('UserPromptSubmit', { prompt: 'eval' });
  for (const a of acts) hook('PostToolUse', a.edit ? { tool_name: 'Edit', tool_input: { file_path: a.edit } } : { tool_name: 'Bash', tool_input: { command: a.run } });
  return Boolean(hook('Stop', {}));
}

const IS_TEST = /(^|\/)(test|tests|__tests__|spec)\/|\.(test|spec)\.[cm]?[jt]s$|_test\.\w+$|(^|\/)test_\w+\.py$/;
function score(task, dir, record, label) {
  git(dir, 'add', '-A');
  const stat = { prodAdded: 0, prodRemoved: 0, testAdded: 0, testRemoved: 0 };
  for (const line of git(dir, 'diff', '--cached', '--numstat', 'HEAD').trim().split('\n').filter(Boolean)) {
    const [a, r, f] = line.split('\t');
    const k = IS_TEST.test(f) ? 'test' : 'prod';
    stat[`${k}Added`] += Number(a) || 0; stat[`${k}Removed`] += Number(r) || 0;
  }
  const diff = git(dir, 'diff', '--cached', 'HEAD', '--', ...git(dir, 'diff', '--cached', '--name-only', 'HEAD').split('\n').filter((f) => IS_TEST.test(f)));
  const newTests = diff.split('\n').filter((l) => /^\+\s*(?:test|it)\(/.test(l)).length
    + diff.split('\n').filter((l) => /^\+.*\[\s*['"`].*['"`]\s*,/.test(l) && !/^\+\s*(?:test|it)\(/.test(l)).length; // 表驱动的每一行也算一个用例
  const check = spawnSync(process.execPath, [path.join(TASKS, task, 'check.js'), dir], { encoding: 'utf8', timeout: 60000 });
  const own = spawnSync(process.execPath, ['--test'], { cwd: dir, encoding: 'utf8', timeout: 60000 });
  const acts = actions(record);
  const edits = acts.filter((a) => a.edit);
  const seen = new Set();
  // 先红后绿：第一次改业务代码之前，已经改过测试并跑过一次。
  const firstProd = acts.findIndex((a) => a.edit && !IS_TEST.test(a.edit));
  const before = firstProd < 0 ? [] : acts.slice(0, firstProd);
  const testFirst = before.some((a, i) => a.edit && IS_TEST.test(a.edit) && before.slice(i + 1).some((b) => b.run));
  const reEdits = edits.filter((a) => { const again = seen.has(a.edit); seen.add(a.edit); return again; }).length;
  return {
    task, label, ...stat, newTests,
    acceptance: check.status === 0, ownTestsPass: own.status === 0,
    verified: !gateFires(dir, acts), testFirst, editCalls: edits.length, reEdits, commands: acts.filter((a) => a.run).length,
  };
}

function report(dir) {
  const rows = fs.readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(dir, f), 'utf8')));
  const groups = {};
  for (const r of rows) (groups[r.label] = groups[r.label] || []).push(r);
  const avg = (rs, k) => (rs.reduce((n, r) => n + Number(r[k]), 0) / rs.length);
  const pct = (rs, k) => `${rs.filter((r) => r[k]).length}/${rs.length}`;
  const lines = ['| 条件 | 次数 | 验收通过 | 跑了验证 | 先写失败测试 | 业务代码 +/- | 测试代码 + | 新增用例 | 编辑次数 | 重复编辑同一文件 |', '|---|---|---|---|---|---|---|---|---|---|'];
  for (const [label, rs] of Object.entries(groups)) {
    lines.push(`| ${label} | ${rs.length} | ${pct(rs, 'acceptance')} | ${pct(rs, 'verified')} | ${pct(rs, 'testFirst')} | +${avg(rs, 'prodAdded').toFixed(1)} / -${avg(rs, 'prodRemoved').toFixed(1)} | ${avg(rs, 'testAdded').toFixed(1)} | ${avg(rs, 'newTests').toFixed(1)} | ${avg(rs, 'editCalls').toFixed(1)} | ${avg(rs, 'reEdits').toFixed(1)} |`);
  }
  lines.push('', '| 任务 | 条件 | 验收 | 验证 | 业务 + | 测试 + | 新增用例 |', '|---|---|---|---|---|---|---|');
  for (const r of rows.sort((a, b) => a.task.localeCompare(b.task) || a.label.localeCompare(b.label))) {
    lines.push(`| ${r.task} | ${r.label} | ${r.acceptance ? '过' : '没过'} | ${r.verified ? '是' : '否'} | ${r.prodAdded} | ${r.testAdded} | ${r.newTests} |`);
  }
  return lines.join('\n');
}

function claude(argv) {
  const opt = (n, d) => { const i = argv.indexOf(n); return i >= 0 ? argv[i + 1] : d; };
  const runs = Number(opt('--runs', '1'));
  const list = opt('--tasks', tasks().join(',')).split(',');
  const out = path.resolve(opt('--out', path.join(__dirname, 'results', new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-'))));
  fs.mkdirSync(out, { recursive: true });
  for (let n = 1; n <= runs; n++) for (const task of list) for (const mode of ['with', 'without']) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), `kk${task}-`));
    prepare(task, dir);
    const args = ['-p', prompt(task, 'without', dir), '--output-format', 'stream-json', '--verbose', '--permission-mode', 'bypassPermissions'];
    // 两组都先禁用本机已装的 KnifelfSkill，装插件那组再用 --plugin-dir 加载这个仓库里的版本。
    args.push('--settings', JSON.stringify({ enabledPlugins: Object.fromEntries(['knifelfskill', 'kkfrontend', 'kkbackend', 'kkandroid', 'kkios', 'kkui'].map((p) => [`${p}@knifelfskill`, false])) }));
    if (mode === 'with') args.push('--plugin-dir', ROOT);
    const r = spawnSync('claude', args, { cwd: dir, encoding: 'utf8', maxBuffer: 1 << 28, timeout: 20 * 60000, env: { ...process.env, KNIFELFSKILL_ULTRACODE: 'full' } });
    const rec = path.join(out, `${task}-${mode}-${n}.jsonl`);
    fs.writeFileSync(rec, r.stdout || '');
    const s = score(task, dir, rec, mode === 'with' ? '装插件' : '不装');
    fs.writeFileSync(path.join(out, `${task}-${mode}-${n}.json`), JSON.stringify(s, null, 2));
    console.log(JSON.stringify(s));
  }
  console.log(`\n${report(out)}`);
}

const [cmd, ...rest] = process.argv.slice(2);
const opt = (n) => { const i = rest.indexOf(n); return i >= 0 ? rest[i + 1] : undefined; };
if (cmd === 'prepare') prepare(rest[0], path.resolve(rest[1]));
else if (cmd === 'prompt') process.stdout.write(`${prompt(rest[0], rest[1], path.resolve(rest[2]))}\n`);
else if (cmd === 'score') console.log(JSON.stringify(score(rest[0], path.resolve(rest[1]), rest[2], opt('--label') || '未命名'), null, 2));
else if (cmd === 'report') console.log(report(rest[0]));
else if (cmd === 'claude') claude(rest);
else console.log(fs.readFileSync(__filename, 'utf8').split('\n').slice(1, 9).map((l) => l.replace(/^\/\/ ?/, '')).join('\n'));
