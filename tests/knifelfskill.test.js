// KnifelfSkill 自检：一个 hook 行为表 + 一组结构检查。运行：node --test tests/
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const json = (p) => JSON.parse(read(p));
const skills = fs.readdirSync(path.join(root, 'skills'));
const frontmatter = (text) => Object.fromEntries(
  (text.match(/^---\n([\s\S]*?)\n---\n/) || [, ''])[1].split('\n')
    .map((line) => line.match(/^([\w-]+):\s*(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]),
);

// 按 hooks.json 里的原命令跑 hook，返回注入的上下文（off 时为空串）。
function runHook({ env = {}, file } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'knifelfskill-'));
  if (file !== undefined) fs.writeFileSync(path.join(dir, '.knifelfskill'), file);
  const { command } = json('hooks/hooks.json').hooks.SessionStart[0].hooks[0];
  const script = command.match(/^node -e "(.*)"$/)[1];
  const out = execFileSync(process.execPath, ['-e', script], {
    cwd: dir,
    env: { PATH: process.env.PATH, CLAUDE_PLUGIN_ROOT: root, ...env },
    encoding: 'utf8',
  });
  return out && JSON.parse(out).hookSpecificOutput.additionalContext;
}

test('hook 按环境变量 > .knifelfskill 文件 > 默认 full 选强度', () => {
  const cases = [
    [{}, 'full'],
    [{ file: 'ultra\n' }, 'ultra'],
    [{ file: '  LITE ' }, 'lite'],
    [{ file: 'nonsense' }, 'full'],
    [{ env: { KNIFELFSKILL_LEVEL: 'lite' }, file: 'ultra' }, 'lite'],
    [{ env: { KNIFELFSKILL_LEVEL: 'bogus' }, file: 'ultra' }, 'ultra'],
    [{ env: { KNIFELFSKILL_LEVEL: 'off' } }, ''],
    [{ file: 'off' }, ''],
  ];
  for (const [input, level] of cases) {
    const ctx = runHook(input);
    if (!level) { assert.equal(ctx, '', JSON.stringify(input)); continue; }
    assert.match(ctx, new RegExp(`^<KNIFELFSKILL level="${level}">`), JSON.stringify(input));
    assert.match(ctx, /# KnifelfSkill 开发规范/);
    assert.doesNotMatch(ctx, /alwaysApply/, '注入内容不该带 frontmatter');
  }
});

test('核心规范足够短（Codex 超过约 2500 token 会把上下文落盘）', () => {
  assert.ok(runHook().length < 2200, `当前 ${runHook().length} 字符`);
});

test('omp 规则文件带 alwaysApply', () => {
  assert.equal(frontmatter(read('rules/knifelfskill.md')).alwaysApply, 'true');
});

test('每个技能的 name 与目录一致且有 description，并都能从核心规范路由到', () => {
  const rules = read('rules/knifelfskill.md');
  for (const dir of skills) {
    const fm = frontmatter(read(`skills/${dir}/SKILL.md`));
    assert.equal(fm.name, dir);
    assert.ok(fm.description && fm.description.length <= 1024, `${dir} description`);
    assert.ok(rules.includes(`\`${dir}\``), `核心规范没有提到 ${dir}`);
  }
  for (const [, name] of rules.matchAll(/`(ks[\w-]*)`/g)) {
    assert.ok(skills.includes(name), `核心规范提到了不存在的技能 ${name}`);
  }
});

test('各宿主清单名字和版本一致', () => {
  const claude = json('.claude-plugin/plugin.json');
  const market = json('.claude-plugin/marketplace.json').plugins[0];
  const codex = json('.codex-plugin/plugin.json');
  const agents = json('.agents/plugins/marketplace.json').plugins[0];
  for (const m of [market, codex, agents]) assert.equal(m.name, claude.name);
  for (const m of [market, codex]) assert.equal(m.version, claude.version);
  assert.ok(fs.existsSync(path.join(root, codex.skills)));
});
