// KnifelfSkill self-test: hook behavior tables plus structure checks. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');

const root = path.join(__dirname, '..');
process.env.HOME = fs.mkdtempSync(path.join(os.tmpdir(), 'kkhome-')); // keep the developer's own ~/.knifelfskill out
const read = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const json = (p) => JSON.parse(read(p));
const packs = fs.readdirSync(path.join(root, 'plugins'));
// The core plugin and each pack are plugin roots.
const pluginRoots = ['.', ...packs.map((p) => `plugins/${p}`)];
const skillDirs = pluginRoots.flatMap((r) => fs.readdirSync(path.join(root, r, 'skills')).map((s) => [r, s]));
const skills = skillDirs.map(([, s]) => s);
const frontmatter = (text) => Object.fromEntries(
  (text.match(/^---\n([\s\S]*?)\n---\n/) || [, ''])[1].split('\n')
    .map((line) => line.match(/^([\w-]+):\s*(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]),
);

// Run the hook with the exact command from hooks.json; return injected context ('' when no output).
// user/local: JSON written to user and project-local settings; stdin: the hook input.
function runHook({ env = {}, file, user, local, stdin = '', event = 'SessionStart', dir = fs.mkdtempSync(path.join(os.tmpdir(), 'knifelfskill-')) } = {}) {
  const write = (f, data) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };
  if (file !== undefined) write(path.join(dir, '.knifelfskill'), file);
  if (user) write(path.join(dir, 'home', 'settings.json'), JSON.stringify(user));
  if (local) write(path.join(dir, '.claude', 'settings.local.json'), JSON.stringify(local));
  const { command } = json('hooks/hooks.json').hooks[event][0].hooks[0];
  const script = command.match(/^node -e "(.*)"$/)[1];
  const out = execFileSync(process.execPath, ['-e', script], {
    cwd: dir,
    input: stdin,
    env: { PATH: process.env.PATH, HOME: process.env.HOME, CLAUDE_PLUGIN_ROOT: root, CLAUDE_CONFIG_DIR: path.join(dir, 'home'), CLAUDE_PLUGIN_DATA: path.join(dir, 'data'), ...env },
    encoding: 'utf8',
  });
  if (!out) return '';
  const o = JSON.parse(out);
  return o.decision ? o : o.hookSpecificOutput.additionalContext;
}

test('hook picks level: env var > .knifelfskill file > default full', () => {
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
    assert.match(ctx, /# KnifelfSkill core rules/);
    assert.doesNotMatch(ctx, /alwaysApply/, 'injected context must not include frontmatter');
  }
});

test('hook explains lite and ultra only when set, and leaves out ultracode rules where it cannot be on', () => {
  for (const [input, meaning] of [[{}, null], [{ file: 'lite' }, /offer a smaller option/], [{ file: 'ultra' }, /kkclarify → kkplan → kktdd → kkverify/]]) {
    const last = runHook(input).split('Current level: ')[1];
    if (meaning) assert.match(last, meaning); else assert.equal(last, 'full.\n</KNIFELFSKILL>');
  }
  for (const [input, kept] of [[{}, true], [{ env: { PLUGIN_ROOT: root } }, false], [{ env: { KNIFELFSKILL_ULTRACODE: 'full' } }, false], [{ user: { disableWorkflows: true } }, false]]) {
    const ctx = runHook(input);
    assert.equal(/## 7\. ultracode/.test(ctx), kept, JSON.stringify(input));
    assert.match(ctx, /## 6\. Levels[\s\S]*## 8\. Wrap-up/);
  }
});

test('hook yields when ultracode setting is on or the keyword is used; env var disables yielding', () => {
  const prompt = (text) => ({ event: 'UserPromptSubmit', stdin: JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: text }) });
  const cases = [
    [{}, false],
    [{ user: { ultracode: true } }, true],
    [{ user: { ultracode: true }, local: { ultracode: false } }, false],
    [{ local: { ultracode: true } }, true],
    [{ user: { ultracode: true }, env: { KNIFELFSKILL_ULTRACODE: 'full' } }, false],
    [{ user: { ultracode: true }, env: { KNIFELFSKILL_LEVEL: 'off' } }, null],
    [prompt('ultracode: audit all endpoints'), true],
    [prompt('fix this bug'), false],
    [prompt('find files mentioning `ultracode`'), false],
    [prompt('look at the ultracodes dir'), false],
    [{ ...prompt('ultracode 重构'), env: { KNIFELFSKILL_ULTRACODE: 'full' } }, false],
    // With dynamic workflows off, neither ultracode nor the keyword applies.
    [{ user: { ultracode: true, disableWorkflows: true } }, false],
    [{ user: { ultracode: true }, env: { CLAUDE_CODE_DISABLE_WORKFLOWS: '1' } }, false],
    [{ ...prompt('ultracode 重构'), user: { workflowKeywordTriggerEnabled: false } }, false],
    // Codex sets PLUGIN_ROOT and has no ultracode; it must not read Claude Code settings on the same machine.
    [{ user: { ultracode: true }, env: { PLUGIN_ROOT: root } }, false],
    [{ ...prompt('ultracode 重构'), env: { PLUGIN_ROOT: root } }, false],
  ];
  for (const [input, yields] of cases) {
    const ctx = runHook(input);
    const label = JSON.stringify(input);
    if (yields === null) { assert.equal(ctx, '', label); continue; }
    assert.equal(/ultracode setting detected as on|uses the ultracode keyword; for this turn/.test(ctx), yields, label);
  }
});

test('core rules stay short (Codex spills context to disk above ~2500 tokens)', () => {
  // Conservative estimate: 1.5 tokens per CJK char, 1 token per 3 other chars.
  const ctx = runHook();
  const cjk = (ctx.match(/[\u3000-\u9fff\uff00-\uffef]/g) || []).length;
  const tokens = Math.ceil(cjk * 1.5 + (ctx.length - cjk) / 3);
  assert.ok(tokens < 2500, `estimated ${tokens} tokens`);
});

test('rules file has alwaysApply for omp and Cursor', () => {
  assert.equal(frontmatter(read('rules/knifelfskill.md')).alwaysApply, 'true');
});

test('every skill name matches its dir, has a description, and is routed from the core rules or its entry skill', () => {
  const rules = read('rules/knifelfskill.md');
  for (const [r, dir] of skillDirs) {
    const fm = frontmatter(read(`${r}/skills/${dir}/SKILL.md`));
    assert.equal(fm.name, dir);
    // The description shown in skill lists: short English.
    assert.ok(fm.description && fm.description.length <= 200, `${dir} description too long`);
    assert.doesNotMatch(fm.description, /[\u3000-\u9fff]/, `${dir} description must be English`);
    // Core skills and pack entries are routed by the core rules; specialist skills by their pack's entry skill.
    const entry = r === '.' || dir === path.basename(r) ? rules : read(`${r}/skills/${path.basename(r)}/SKILL.md`);
    assert.ok(entry.includes(`\`${dir}\``), `${dir} is not routed`);
  }
  for (const [, name] of rules.matchAll(/`(kk[\w-]*)`/g)) {
    assert.ok(skills.includes(name), `core rules mention missing skill ${name}`);
  }
});

test('/kk help lists every skill, names no missing one, and shows the released version', () => {
  const help = read('skills/kk/SKILL.md').split('\n## Help\n')[1];
  const named = new Set([...help.matchAll(/`\/?(kk[\w-]*)/g)].map((m) => m[1]));
  assert.deepEqual([...named].sort(), [...skills].sort());
  assert.ok(help.includes(`KnifelfSkill ${json('.claude-plugin/plugin.json').version} `), 'help version is stale');
});

test('skills the user calls with arguments show a hint', () => {
  for (const [r, dir] of skillDirs) {
    if (!['kk', 'kkpr', 'kkreview', 'kkaudit', 'kkdebt', 'kklocate', 'kkui-review'].includes(dir)) continue;
    // Quoted: a bare [ starts a YAML list.
    assert.match(frontmatter(read(`${r}/skills/${dir}/SKILL.md`))['argument-hint'] || '', /^".+"$/, dir);
  }
});

test('every plugin has its manifests, is listed in every marketplace, with matching name and version', () => {
  const { name: core, version } = json('.claude-plugin/plugin.json');
  const markets = ['.claude-plugin', '.agents/plugins', '.cursor-plugin', '.grok-plugin'].map((d) => json(`${d}/marketplace.json`).plugins);
  const norm = (p) => path.posix.join(p, '.');
  for (const r of pluginRoots) {
    const claude = json(`${r}/.claude-plugin/plugin.json`);
    const codex = json(`${r}/.codex-plugin/plugin.json`);
    const cursor = json(`${r}/.cursor-plugin/plugin.json`);
    const npm = json(`${r}/package.json`); // OpenCode
    assert.equal(claude.name, r === '.' ? core : path.basename(r));
    for (const m of [codex, cursor, npm]) assert.deepEqual([m.name, m.version, m.description], [claude.name, version, claude.description], r);
    assert.equal(claude.version, version, r);
    for (const plugins of markets) {
      const e = plugins.find((x) => x.name === claude.name);
      assert.ok(e, `${claude.name} not in marketplace`);
      assert.equal(norm(e.source.path || e.source), norm(`./${r}`));
      assert.equal(e.version || version, version, claude.name);
    }
    for (const file of [codex.skills, cursor.skills, npm.exports['./server']]) assert.ok(fs.existsSync(path.join(root, r, file)), `${r}/${file}`);
    // Packs need the core rules; Claude Code must install knifelfskill with them.
    if (r !== '.') assert.deepEqual(claude.dependencies, ['knifelfskill'], `${claude.name} missing dependency`);
    // A pack installs alone, so each carries its own copy of the OpenCode entry.
    assert.equal(read(`${r}/opencode.js`), read('opencode.js'), `${r}/opencode.js differs from the one at the root`);
  }
  for (const plugins of markets) assert.equal(plugins.length, pluginRoots.length, 'extra marketplace entries');
  const grok = json('.grok-plugin/plugin.json');
  assert.deepEqual([grok.name, grok.version], [core, version]);
  for (const file of [grok.hooks, json('.cursor-plugin/plugin.json').hooks, json('.cursor-plugin/plugin.json').rules]) assert.ok(fs.existsSync(path.join(root, file)), file);
  // Packs were named ks-* before 0.11.0; Claude Code moves installed ones over with this map.
  for (const p of ['frontend', 'backend', 'android', 'ios', 'ui']) assert.equal(json('.claude-plugin/marketplace.json').renames[`ks-${p}`], `kk${p}`);
});

// ---------- kklocate local code graph ----------
const kkgraph = path.join(root, 'skills', 'kklocate', 'kkgraph.js');
const { parse } = require(kkgraph);

test('kkgraph extracts symbols, owners and line ranges per language', () => {
  const cases = [
    ['kotlin', 'class Vm(\n  val id: String,\n) : ViewModel() {\n  fun load() = scope.launch {\n    try { a() } catch (e: Exception) { b() }\n  }\n  fun x(): Int = 1\n  companion object {\n    const val KEY = "k"\n  }\n}\nfun String.slug(): String {\n  val s = lowercase()\n  return s\n}',
      ['Vm:class:1-11', 'Vm.id:val:2-2', 'Vm.load:fun:4-6', 'Vm.x:fun:7-7', 'Vm.Companion:object:8-10', 'Companion.KEY:val:9-9', 'slug:fun:12-15']],
    ['java', 'public class Repo {\n  public Repo(Db db) {\n    this.db = db;\n  }\n  public List<Item> load(String id) {\n    if (id == null) { return List.of(); }\n    return db.query(id);\n  }\n  abstract void sync();\n}',
      ['Repo:class:1-10', 'Repo.Repo:ctor:2-4', 'Repo.load:method:5-8', 'Repo.sync:method:9-9']],
    ['js', 'export const mutate = <T extends A<B>>(\n  el: T,\n  opts?: { a?: boolean },\n) => {\n  const local = 1;\n  return el;\n};\nclass Store {\n  add<T>(\n    item: T,\n  ): void {\n    this.items.push(item);\n  }\n}',
      ['mutate:function:1-7', 'Store:class:8-14', 'Store.add:method:9-13']],
    ['python', 'MAX = 3\nclass Client:\n    def fetch(self):\n        """\n        def fake(): pass\n        """\n        return 1\n\ndef helper():\n    return 1\n',
      ['MAX:const:1-1', 'Client:class:2-7', 'Client.fetch:def:3-7', 'helper:def:9-10']],
    ['rust', "impl<'a> Cache<'a> {\n    pub fn get(&self) -> char {\n        let c = '{';\n        c\n    }\n}", ['Cache:impl:1-6', 'Cache.get:fn:2-5']],
    ['swift', 'struct LoginView: View {\n    @State private var name = ""\n    func submit() {\n        let x = 1\n    }\n}', ['LoginView:struct:1-6', 'LoginView.name:var:2-2', 'LoginView.submit:func:3-5']],
    ['go', 'type Server struct {\n\taddr string\n}\nfunc (s *Server) Start() error {\n\treturn nil\n}', ['Server:type:1-3', 'Start:func:4-6']],
    ['xml', '<resources>\n  <string name="app_title">Hi</string>\n  <Button android:id="@+id/btn_ok" />\n</resources>', ['app_title:res:2-2', 'btn_ok:id:3-3']],
  ];
  for (const [lang, src, want] of cases) {
    const syms = parse(src, lang);
    assert.deepEqual(syms.map(([n, k, l, e, p]) => `${p >= 0 ? `${syms[p][0]}.` : ''}${n}:${k}:${l}-${e}`), want, lang);
  }
});

test('kkgraph finds definitions, refs, text and impact in a git repo; updates incrementally; index stays out of git', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kkgraph-'));
  const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
  const kk = (...a) => execFileSync(process.execPath, [kkgraph, ...a], { cwd: dir, encoding: 'utf8' });
  git('init', '-q');
  write('src/repo.kt', 'class Repo {\n  fun load(id: String): String {\n    if (id.isEmpty()) error("Missing id")\n    return id\n  }\n}\n');
  write('src/vm.kt', 'class Vm(private val repo: Repo) {\n  fun show(id: String) = repo.load(id)\n}\n');
  write('src/page.kt', 'fun page(vm: Vm) {\n  vm.show("1")\n}\n');
  fs.mkdirSync(path.join(dir, '.ksgraph')); // index dir from before 0.11.0
  assert.match(kk('status'), /3 files, 5 symbols/);
  assert.ok(!fs.existsSync(path.join(dir, '.ksgraph')));

  const out = kk('explore', 'Repo.load');
  assert.match(out, /## fun Repo\.load {2}src\/repo\.kt:2-5/);
  assert.match(out, /2: fun show\(id: String\) = repo\.load\(id\) {4}\(in Vm\.show\)/);
  assert.match(out, /Level 1 \(1\): Vm\.show\n {2}Level 2 \(1\): page/);
  assert.match(kk('explore', '"Missing id"'), /3: if \(id\.isEmpty\(\)\) error\("Missing id"\) {4}\(in Repo\.load\)/);
  assert.match(kk('callees', 'show'), /fun {7}Repo\.load/);
  assert.match(kk('find', 'repo load'), /^ {2}fun {7}Repo\.load/);

  write('src/page.kt', 'fun page(vm: Vm) {\n  vm.show("1")\n}\nfun other() {}\n');
  fs.rmSync(path.join(dir, 'src/vm.kt'));
  assert.match(kk('status'), /2 files, 4 symbols, 2 files updated/);
  assert.equal(git('status', '--porcelain', '--untracked-files=all').includes('.kkgraph'), false);
});

// ---------- Completion gate ----------
test('completion gate blocks once, only when code was edited without a later test or build', () => {
  const B = 'block';
  const turn = (prompt = 'change it') => ['UserPromptSubmit', { prompt }];
  const edit = (file_path, tool_name = 'Edit') => ['PostToolUse', { tool_name, tool_input: { file_path } }];
  const bash = (command) => ['PostToolUse', { tool_name: 'Bash', tool_input: { command } }];
  const patch = (f) => ['PostToolUse', { tool_name: 'apply_patch', tool_input: { command: `*** Begin Patch\n*** Update File: ${f}\n@@\n-a\n+b\n*** End Patch` } }];
  const cases = [
    ['nothing changed', [turn(), bash('ls')], ''],
    ['edited, not run', [turn(), edit('src/a.kt')], B],
    ['edited then tested', [turn(), edit('src/a.kt'), bash('cd app && ./gradlew testDebugUnitTest --offline')], ''],
    ['tested then edited again', [turn(), bash('npm test'), edit('src/a.ts', 'Write')], B],
    ['docs only', [turn(), edit('README.md'), edit('docs/x.mdx')], ''],
    ['cat on a build file is not verification', [turn(), edit('a.py'), bash('cat build.gradle | head')], B],
    ['command with env var and timeout', [turn(), edit('a.go'), bash('CI=1 timeout 300 go test ./...')], ''],
    ['Codex apply_patch', [turn(), patch('lib/x.rs')], B],
    ['Codex runs cargo', [turn(), patch('lib/x.rs'), bash('cargo test -q')], ''],
    ['edited script then run, inside a longer command', [turn(), edit('/r/scripts/smoke-linux.sh'), bash("lima shell cb bash -c '\ncd ~/cb\nscripts/smoke-linux.sh > /tmp/log 2>&1; echo $?\n'")], ''],
    ['edited script run through bash', [turn(), edit('scripts/pack.sh'), bash('bash scripts/pack.sh x64 | tail -3')], ''],
    ['script only read or parsed', [turn(), edit('scripts/pack.sh'), bash('cat scripts/pack.sh; bash -n scripts/pack.sh; git add scripts/pack.sh')], B],
    ['running a script does not cover other edits', [turn(), edit('scripts/pack.sh'), edit('src/a.rs'), bash('scripts/pack.sh')], B],
    ['already blocked once', [turn(), edit('a.kt'), ['Stop', { stop_hook_active: true }]], ''],
    ['previous turn edits do not count', [turn(), edit('a.kt'), turn('next question')], ''],
    ['ultracode keyword: workflow verifies itself', [turn('ultracode 重构登录'), edit('a.kt')], ''],
    ['custom command recorded by /kkinit counts', [turn(), edit('a.kt'), bash('./tools/check.sh --fast')], '', '| Test | `./tools/check.sh` | |'],
  ];
  for (const [label, events, want, row, env = {}] of [...cases,
    ['gate off', [turn(), edit('a.kt')], '', undefined, { KNIFELFSKILL_GATE: 'off' }],
    ['level off', [turn(), edit('a.kt')], '', undefined, { KNIFELFSKILL_LEVEL: 'off' }]]) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kkgate-'));
    if (row) fs.writeFileSync(path.join(dir, 'AGENTS.md'), `# Project\n\n${START}\n| Purpose | Command | Note |\n|---|---|---|\n${row}\n${END}\n`);
    let res = '';
    for (const [event, body] of [...events, ...(events.at(-1)[0] === 'Stop' ? [] : [['Stop', {}]])]) {
      res = runHook({ dir, env, event, stdin: JSON.stringify({ hook_event_name: event, session_id: 's/1', cwd: dir, ...body }) });
    }
    assert.equal(res.decision || '', want, label);
    if (want) assert.match(res.reason, /completion gate.*iron law 3/, label);
  }
});

test('completion gate message includes the test command recorded by /kkinit', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kkgate-'));
  fs.writeFileSync(path.join(dir, 'CLAUDE.md'), `${START}\n| Test | \`./gradlew testDebugUnitTest\` | |\n${END}\n`);
  const run = (event, body = {}) => runHook({ dir, event, stdin: JSON.stringify({ hook_event_name: event, session_id: 'x', cwd: dir, ...body }) });
  run('UserPromptSubmit', { prompt: 'x' });
  run('PostToolUse', { tool_name: 'Edit', tool_input: { file_path: path.join(dir, 'app/src/A.kt') } });
  assert.match(run('Stop').reason, /edited app\/src\/A\.kt .*tests or build that cover it, not the full suite.*`\.\/gradlew testDebugUnitTest`/);
});

// ---------- Design notes and plans stay out of git ----------
test('writing under docs/knifelfskill adds it once to the local git exclude, never to .gitignore', () => {
  const LINE = '**/docs/knifelfskill/';
  const git = (cwd, ...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@localhost', ...a], { cwd, encoding: 'utf8', stdio: 'pipe' });
  const plan = 'docs/knifelfskill/plans/a.md';
  const write = (file_path) => ({ tool_name: 'Write', tool_input: { file_path } });
  const cases = [
    // label, file, hook input, exclude before (null: no info/ dir), exclude lines after, git status after, options
    ['absolute path, no info/ dir', plan, (f) => write(f), null, [LINE], ''],
    ['last line without newline is kept', plan, (f) => write(f), 'mine', ['mine', LINE], ''],
    ['already listed', plan, (f) => write(f), `${LINE}\nmine\n`, [LINE, 'mine'], ''],
    ['subproject of a monorepo', `app/${plan}`, (f) => write(f), '', [LINE], ''],
    ['Codex apply_patch, relative path', plan, () => ({ tool_name: 'apply_patch', tool_input: { command: `*** Begin Patch\n*** Add File: ${plan}\n+x\n*** End Patch` } }), '', [LINE], ''],
    ['worktree', plan, (f) => write(f), '', [LINE], '', { worktree: true }],
    ['other docs are left alone', 'docs/guide.md', (f) => write(f), 'mine\n', ['mine'], '?? docs/\n'],
    ['user opts in to committing', plan, (f) => write(f), '', [LINE], '?? docs/\n', { gitignore: '!docs/knifelfskill/\n' }],
    ['level off', plan, (f) => write(f), '', [], '?? docs/\n', { env: { KNIFELFSKILL_LEVEL: 'off' } }],
  ];
  for (const [label, file, body, before, after, status, { worktree, gitignore, env } = {}] of cases) {
    const base = fs.realpathSync(fs.mkdtempSync(path.join(os.tmpdir(), 'kknotes-')));
    const repo = path.join(base, 'repo');
    fs.mkdirSync(repo);
    git(repo, 'init', '-q');
    if (gitignore) fs.writeFileSync(path.join(repo, '.gitignore'), gitignore);
    git(repo, 'add', '-A');
    git(repo, 'commit', '-q', '--allow-empty', '-m', 'start');
    if (worktree) git(repo, 'worktree', 'add', '-q', path.join(base, 'tree'));
    const cwd = worktree ? path.join(base, 'tree') : repo;
    const exclude = path.join(repo, '.git', 'info', 'exclude');
    fs.rmSync(path.dirname(exclude), { recursive: true, force: true });
    if (before !== null) { fs.mkdirSync(path.dirname(exclude)); fs.writeFileSync(exclude, before); }
    const full = path.join(cwd, file);
    fs.mkdirSync(path.dirname(full), { recursive: true });
    fs.writeFileSync(full, 'x');
    const stdin = JSON.stringify({ hook_event_name: 'PostToolUse', session_id: 'n', cwd, ...body(full) });
    for (let i = 0; i < 2; i++) runHook({ dir: cwd, event: 'PostToolUse', stdin, env: { CLAUDE_CONFIG_DIR: base, CLAUDE_PLUGIN_DATA: path.join(base, 'data'), ...env } });
    assert.deepEqual(fs.readFileSync(exclude, 'utf8').split('\n').filter(Boolean), after, label);
    assert.equal(git(cwd, 'status', '--porcelain'), status, label);
  }
  // Outside git: nothing to do, no error.
  const plain = fs.mkdtempSync(path.join(os.tmpdir(), 'kknotes-'));
  fs.mkdirSync(path.join(plain, path.dirname(plan)), { recursive: true });
  assert.equal(runHook({ dir: plain, event: 'PostToolUse', stdin: JSON.stringify({ hook_event_name: 'PostToolUse', cwd: plain, ...write(path.join(plain, plan)) }) }), '');
});

// ---------- kkinit ----------
const kkinit = require(path.join(root, 'skills', 'kkinit', 'kkinit.js'));
const { START, END } = kkinit;

test('kkinit finds build, test, lint commands and modules per project type', () => {
  const T = (files) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kkinit-'));
    for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); }
    const info = kkinit.detect(dir);
    return [info.commands.map((c) => `${c.purpose}=${c.cmd}`), info.modules.map(([m, d]) => `${m}:${d}`)];
  };
  const app = 'plugins { id("com.android.application") }\nandroid { buildFeatures { compose = true } }';
  const cases = [
    ['Android single variant, multi-module', {
      gradlew: '', 'settings.gradle.kts': 'include(":app")\ninclude(":core:data", ":core:model")',
      'app/build.gradle.kts': app, 'core/data/build.gradle.kts': 'plugins { alias(libs.plugins.android.library) }',
      'core/model/build.gradle.kts': 'plugins { kotlin("jvm") }', 'gradle/libs.versions.toml': 'detekt = { id = "io.gitlab.arturbosch.detekt" }',
    }, [['Build=./gradlew :app:assembleDebug', 'Test=./gradlew testDebugUnitTest :core:model:test', 'Single test=./gradlew :app:testDebugUnitTest --tests "*FooTest"', 'Lint=./gradlew lintDebug detekt', 'Run=./gradlew :app:installDebug', 'Device test=./gradlew connectedDebugAndroidTest'],
      [':app:Android app', ':core:data:Android library', ':core:model:JVM library']]],
    ['Android multi-flavor, CI test command, build-logic not a separate project', {
      gradlew: '', 'settings.gradle': "pluginManagement { includeBuild('build-logic') }\ninclude ':app'", 'app/build.gradle': app,
      'build-logic/convention/build.gradle.kts': 'plugins { `kotlin-dsl` }', 'build-logic/convention/src/main/kotlin/a/b/c/d/Flavor.kt': 'productFlavors { }',
      '.github/workflows/ci.yml': 'steps:\n  - run: |\n      echo hi\n  - run: ./gradlew testDemoDebug\n',
    }, [['Build=./gradlew :app:assembleDebug', 'Test=./gradlew testDemoDebug', 'Single test=./gradlew :app:test<Flavor>DebugUnitTest --tests "*FooTest"', 'Lint=./gradlew lint', 'Run=./gradlew :app:installDebug', 'Device test=./gradlew connectedCheck'], [':app:Android app']]],
    ['Node: pnpm, infer test from deps without a test script, workspaces', {
      'pnpm-lock.yaml': '', 'tsconfig.json': '{}', 'pnpm-workspace.yaml': 'packages:\n  - "packages/*"\n', 'packages/ui/package.json': '{"name":"@x/ui"}',
      'package.json': JSON.stringify({ scripts: { build: 'vite build', dev: 'vite', test: 'echo "Error: no test specified" && exit 1' }, devDependencies: { vitest: '1', typescript: '5' } }),
    }, [['Build=pnpm build', 'Test=pnpm exec vitest run', 'Single test=pnpm exec vitest run path/to/file.test.ts', 'Typecheck=pnpm exec tsc --noEmit', 'Run=pnpm dev'], ['packages/ui:@x/ui']]],
    ['Makefile first, subdir frontend gets cd prefix', {
      'go.mod': 'module x', Makefile: 'build:\n\tgo build\ntest:\n\tgo test ./...\nGO := go\n', 'web/package.json': JSON.stringify({ scripts: { test: 'vitest', build: 'vite build' } }),
    }, [['Build=make build', 'Build=cd web && npm run build', 'Test=make test', 'Test=cd web && npm test', "Single test=go test ./path/to/pkg -run '^TestName$'", 'Single test=cd web && npx vitest run path/to/file.test.ts', 'Lint=go vet ./...'], ['web/:Node (npm)']]],
    ['Python uv', { 'pyproject.toml': '[tool.ruff]\n[tool.pytest.ini_options]\n', 'uv.lock': '' }, [['Test=uv run pytest', 'Single test=uv run pytest tests/test_x.py::test_name', 'Lint=uv run ruff check .'], []]],
    ['nothing else: use the CI test command', { '.github/workflows/t.yml': '- run: node --test\n' }, [['Test=node --test', 'Single test=node --test path/to/file.test.js'], []]],
  ];
  for (const [label, files, want] of cases) assert.deepEqual(T(files), want, label);
});

// A throwaway project from { file: text }; `run` calls the real CLI in it.
function project(files) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kkinit-'));
  for (const [f, text] of Object.entries({ 'go.mod': 'module x', ...files })) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); }
  const get = (f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return null; } };
  const run = (...a) => execFileSync(process.execPath, [path.join(root, 'skills', 'kkinit', 'kkinit.js'), ...a], { cwd: dir, encoding: 'utf8' });
  const commands = () => kkinit.recorded(dir).map((c) => `${c.purpose}=${c.cmd}`);
  return { dir, get, run, commands };
}
const count = (text, s) => text.split(s).length - 1;
const { GUIDE_START, GUIDE_END } = kkinit;
const GUIDE = '## Project overview\nA thing.';

test('kkinit puts the text in AGENTS.md, CLAUDE.md only references it, and the user\'s own text always survives', () => {
  const mine = '# Mine\r\n\r\nnever deploy on Friday\r\n';
  const oldBlock = '<!-- knifelfskill:init start (generated by /ks-init; rerun overwrites this block; put your own notes outside it) -->\n## Project commands (KnifelfSkill)\n\n| Test | `go test ./...` | |\n<!-- knifelfskill:init end -->';
  const cnBlock = '<!-- knifelfskill:init 开始（/ks-init 生成，重跑会整段覆盖，自己的说明请写在这段外面） -->\n## 项目命令（KnifelfSkill）\n\n| 用途 | 命令 | 说明 |\n|------|------|------|\n| 测试 | `go test ./...` | |\n<!-- knifelfskill:init 结束 -->';
  // [label, files, exact CLAUDE.md afterwards, what AGENTS.md must start with, texts it must still contain]
  const cases = [
    ['neither file', {}, '@AGENTS.md\n', GUIDE_START, []],
    ['only CLAUDE.md: its text moves, line endings kept', { 'CLAUDE.md': mine }, '@AGENTS.md\n', mine, []],
    ['only CLAUDE.md with an old block and notes after it', { 'CLAUDE.md': `# C\n\n${oldBlock}\n\nstart the db first\n` }, '@AGENTS.md\n', '# C\n\n', [`${END}\n\nstart the db first\n`]],
    ['only AGENTS.md with a Chinese block', { 'AGENTS.md': `# A\n\n${cnBlock}\n\nafter\n` }, '@AGENTS.md\n', '# A\n\n', [`${END}\n\nafter\n`]],
    ['both, own text and a block in each', { 'AGENTS.md': `# A\n\n${oldBlock}\n`, 'CLAUDE.md': `# C\n\n${oldBlock}\n\nclaude only\n` }, '@AGENTS.md\n\n# C\n\nclaude only\n', '# A\n\n', []],
    ['CLAUDE.md already references it', { 'AGENTS.md': '# A\n', 'CLAUDE.md': '# C\n\n@./AGENTS.md\n' }, '# C\n\n@./AGENTS.md\n', '# A\n\n', []],
    ['a mention in code is not a reference', { 'AGENTS.md': '# A\n', 'CLAUDE.md': 'see `@AGENTS.md`\n' }, '@AGENTS.md\n\nsee `@AGENTS.md`\n', '# A\n\n', []],
  ];
  for (const [label, files, claude, start, keeps] of cases) {
    const p = project(files);
    fs.writeFileSync(path.join(p.dir, 'draft'), GUIDE);
    p.run('--write', '--guide', 'draft');
    const agents = p.get('AGENTS.md');
    assert.equal(p.get('CLAUDE.md'), claude, label);
    assert.ok(agents.startsWith(start), `${label}: ${agents}`);
    for (const k of keeps) assert.ok(agents.includes(k), `${label}: lost ${k}`);
    assert.equal(count(agents, 'knifelfskill:init start'), 1, label);
    assert.ok(agents.indexOf(GUIDE_END) < agents.indexOf(START), `${label}: guide before commands`);
    assert.doesNotMatch(agents, /结束|项目命令|ks-init/, label);
    assert.ok(!files['CLAUDE.md'] || !files['CLAUDE.md'].includes('\r\n') || !/[^\r]\n/.test(agents), `${label}: mixed line endings`);
    assert.deepEqual(p.commands(), ['Build=go build ./...', 'Test=go test ./...', "Single test=go test ./path/to/pkg -run '^TestName$'", 'Lint=go vet ./...'], label);
    // A rerun without a new guide changes nothing.
    assert.match(p.run('--write'), /Wrote: nothing/, label);
    assert.equal(p.get('AGENTS.md'), agents, label);
  }
});

test('kkinit handles symlinks, .claude/CLAUDE.md and --target', () => {
  const linked = project({ 'AGENTS.md': '# A\n' });
  fs.symlinkSync('AGENTS.md', path.join(linked.dir, 'CLAUDE.md'));
  linked.run('--write');
  assert.ok(fs.lstatSync(path.join(linked.dir, 'CLAUDE.md')).isSymbolicLink());
  assert.doesNotMatch(linked.get('AGENTS.md'), /@AGENTS\.md/, 'must not reference itself');

  const dot = project({ '.claude/CLAUDE.md': '@docs/x.md\n' });
  dot.run('--write');
  assert.equal(dot.get('.claude/CLAUDE.md'), '@../AGENTS.md\n\n@docs/x.md\n', 'text with relative imports stays where it is');
  assert.equal(dot.get('CLAUDE.md'), null);

  const target = project({ 'CLAUDE.md': '# C\n' });
  target.run('--write', '--target', 'CLAUDE.local.md');
  assert.equal(target.get('CLAUDE.md'), '# C\n');
  assert.equal(target.get('AGENTS.md'), null);
  assert.ok(target.commands().includes('Test=go test ./...'));
});

test('kkinit keeps the guide and --set commands on rerun, and reports what it would drop, stale paths and length', () => {
  const p = project({ 'src/a.go': '', 'src/sub/b.go': '' });
  assert.match(p.run(), /Facts for the guide[\s\S]*src\/ 2 files[\s\S]*Would write: AGENTS\.md, CLAUDE\.md\n- No project guide yet/);
  assert.equal(p.get('AGENTS.md'), null, 'no write without --write');
  p.run('--write', '--set', 'Test=make check', '--set', 'Test=make e2e');
  assert.match(p.get('AGENTS.md'), /Modules:/, 'bare modules while there is no guide');
  fs.writeFileSync(path.join(p.dir, 'draft.md'), `${GUIDE_START}\n${GUIDE}\n\n- \`src/a.go\`, \`sub/b.go:12\`, \`gone.go\`, \`src/nope/\`, \`application/json\`, \`/api/x.go\`, \`npm test\`\n${GUIDE_END}\n`);
  assert.match(p.run('--guide', 'draft.md'), /paths that don't exist: `gone\.go`, `src\/nope\/`\n/);
  p.run('--write', '--guide', 'draft.md');
  assert.equal(count(p.get('AGENTS.md'), GUIDE_START), 1, 'markers copied into the draft are not doubled');
  assert.doesNotMatch(p.get('AGENTS.md'), /Modules:/);

  // Someone edits the guide and the generated block by hand, then reruns.
  fs.writeFileSync(path.join(p.dir, 'AGENTS.md'), p.get('AGENTS.md').replace('A thing.', 'A better thing.').replace(END, `needs docker running\n${END}`));
  assert.match(p.run('--write'), /Not carried over[\s\S]*needs docker running/);
  assert.match(p.get('AGENTS.md'), /A better thing\./);
  assert.deepEqual(p.commands().filter((c) => c.startsWith('Test')), ['Test=make check', 'Test=make e2e']);
  p.run('--write', '--set', 'Test=');
  assert.deepEqual(p.commands().filter((c) => c.startsWith('Test')), ['Test=go test ./...'], 'empty --set returns to the detected command');

  fs.writeFileSync(path.join(p.dir, 'draft.md'), 'line\n'.repeat(120));
  assert.match(p.run('--guide', 'draft.md'), /over 100; cut/);
  for (const bad of [['--set', 'Deploy=x'], ['--set', 'Test=a | b'], ['--set'], ['--guide', 'none.md']]) assert.throws(() => execFileSync(process.execPath, [path.join(root, 'skills', 'kkinit', 'kkinit.js'), '--write', ...bad], { cwd: p.dir, stdio: 'pipe' }), { status: 2 }, bad.join(' '));
});

// ---------- kkui scanner ----------
const kkuiPath = path.join(root, 'plugins', 'kkui', 'skills', 'kkui-review', 'kkui.js');
const kkui = require(kkuiPath);

test('kkui contrast and purple detection', () => {
  assert.equal(kkui.contrast('9ca3af', 'ffffff'), 2.54);
  assert.equal(kkui.contrast('000000', 'ffffff'), 21);
  assert.equal(kkui.parseColor('0xFF6650A4', true), '6650a4');
  assert.equal(kkui.parseColor('#6366f180'), '6366f1');
  assert.deepEqual(['6366f1', '7c3aed', 'a855f7', '8b418f', '3b82f6', 'ec4899', '0ea5e9'].map(kkui.isPurple), [true, true, true, true, false, false, false]);
});

test('kkui catches AI tells and defects per platform; clean code passes', () => {
  const ids = (file, text) => [...new Set(kkui.scanText(text, file).map((x) => `${x.sev} ${x.id}`))].sort();
  const cases = [
    // Web
    ['Hero.tsx', '<h1 className="bg-gradient-to-r from-indigo-500 to-purple-600 bg-clip-text text-transparent">Unlock the power of AI</h1>',
      ['P1 ai-purple-gradient', 'P2 ai-copy', 'P2 ai-gradient-text']],
    ['Card.tsx', '<div className="rounded-full blur-3xl bg-violet-500/30 absolute" />\n<button className="bg-blue-500 text-white">🚀 开始</button>\n<button className="p-2"><SettingsIcon /></button>',
      ['P0 contrast', 'P0 missing-label', 'P1 ai-emoji-icon', 'P2 ai-blob-background', 'P2 ai-purple-usage']],
    ['index.html', '<meta name="viewport" content="width=device-width, initial-scale=1, maximum-scale=1">\n<p class="text-gray-400 text-[10px]">说明</p>',
      ['P0 zoom-disabled', 'P1 hardcoded-font-size', 'P1 low-contrast-text']],
    ['theme.css', ':root { --color-primary: #7C3AED; }\n.btn:focus { outline: none; }\n.tag { color: #ffffff; background: #faa2c1; }\n.glow { box-shadow: 0 0 40px #8b5cf6; }\n@keyframes float { to { transform: translateY(4px) } }\n.blob { animation: float 3s infinite; }',
      ['P0 contrast', 'P1 focus-removed', 'P2 ai-blob-background', 'P2 ai-glow-shadow', 'P2 ai-purple-primary', 'P2 reduced-motion']],
    ['ok.css', '.btn { color: #ffffff; background: #1d4ed8; }\n.btn:focus { outline: none; }\n.btn:focus-visible { outline: 2px solid #1d4ed8; }\n.spin { animation: spin 1s linear infinite; }', []],
    ['util.ts', 'export const label = "✅ done";', []],
    // Compose
    ['ui/theme/Color.kt', 'val Purple40 = Color(0xFF6650a4)\nval PurpleGrey80 = Color(0xFFCCC2DC)', ['P1 ai-template-palette']],
    ['ui/Screen.kt', '@Composable\nfun S() {\n  IconButton(onClick = {}, modifier = Modifier.size(32.dp)) {\n    Icon(Icons.Default.Delete, contentDescription = null)\n  }\n  Text("⚡ 快速", fontSize = 10.sp, color = Color(0xFF333333))\n  Box(Modifier.background(Brush.linearGradient(listOf(Color(0xFF7C3AED), Color(0xFF3B82F6)))))\n}',
      ['P0 missing-label', 'P1 ai-emoji-icon', 'P1 ai-purple-gradient', 'P1 hardcoded-font-size', 'P1 touch-target', 'P2 hardcoded-color']],
    ['ui/Good.kt', '@Composable\nfun G() {\n  IconButton(onClick = {}) { Icon(Icons.Default.Delete, contentDescription = stringResource(R.string.delete)) }\n  Text("删除", style = MaterialTheme.typography.bodyLarge, color = MaterialTheme.colorScheme.onSurface)\n}', []],
    // Android XML
    ['res/layout/item.xml', '<LinearLayout>\n  <ImageButton\n    android:layout_width="32dp"\n    android:layout_height="32dp"\n    android:src="@drawable/ic_close" />\n  <TextView android:textSize="10dp" android:textColor="#888888" />\n</LinearLayout>',
      ['P0 missing-label', 'P1 hardcoded-font-size', 'P1 touch-target', 'P2 hardcoded-color']],
    ['res/values/colors.xml', '<color name="purple_500">#FF6200EE</color>\n<color name="colorPrimary">#FF7C3AED</color>', ['P1 ai-template-palette', 'P2 ai-purple-primary']],
    // SwiftUI
    ['Views/Home.swift', 'struct Home: View {\n  var body: some View {\n    Button {\n      Image(systemName: "sparkles")\n    }\n    .frame(width: 24, height: 24)\n    Text("Hi").font(.system(size: 9))\n    Rectangle().fill(LinearGradient(colors: [.purple, .blue], startPoint: .top, endPoint: .bottom))\n  }\n}',
      ['P1 ai-purple-gradient', 'P1 hardcoded-font-size', 'P1 missing-label', 'P1 touch-target', 'P3 ai-sparkles']],
    // Apple's minimum target is 28pt, its default 44pt; Material's smallest text style is 11sp
    ['Views/Small.swift', 'Button("Hi", action: go)\n  .frame(width: 28, height: 28)', ['P2 touch-target']],
    ['ui/Badge.kt', 'Text("9", fontSize = 11.sp)', ['P2 hardcoded-font-size']],
    ['Views/Fine.swift', 'struct Fine: View {\n  var body: some View {\n    Button("删除", systemImage: "trash", action: delete)\n    Text("Hi").font(.body)\n  }\n}', []],
  ];
  for (const [file, text, want] of cases) assert.deepEqual(ids(file, text), want, file);
  // kkui-ignore suppresses a line
  for (const mark of ['kkui-ignore', 'ksui-ignore']) assert.deepEqual(ids('a.tsx', `{/* ${mark} */}\n<p className="bg-purple-600">x</p>`), []);
});

test('kkui CLI: skips test dirs; --fail-on sets the exit code', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kkui-'));
  const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  write('src/App.tsx', '<button className="bg-gradient-to-r from-violet-500 to-blue-500">Go</button>');
  write('src/__tests__/App.test.tsx', '<p>🚀</p>');
  const run = (...a) => { try { return [0, execFileSync(process.execPath, [kkuiPath, ...a], { cwd: dir, encoding: 'utf8' })]; } catch (e) { return [e.status, e.stdout]; } };
  const [code, out] = run('scan', '.');
  assert.equal(code, 0);
  assert.match(out, /kkui scan: 1 files, 1 findings \(P0 critical 0 · P1 high 1/);
  assert.match(out, /src\/App\.tsx\n +1 {2}P1 ai-purple-gradient/);
  assert.equal(run('scan', '.', '--fail-on', 'P1')[0], 1);
  assert.equal(run('scan', '.', '--fail-on', 'P0')[0], 0);
  assert.match(run('contrast', 'gray-400', 'white')[1], /2\.54:1: body fail/);
});

// ---------- omp hook module (omp loads hooks/post modules as native hooks) ----------
test('omp hook: unverified edits trigger a follow-up message, once per user message', async () => {
  const { default: register, toolEvent } = await import(path.join(root, 'hooks', 'post', 'knifelfskill.js'));
  assert.deepEqual(toolEvent('bash', { command: 'npm test' }), { tool_name: 'Bash', tool_input: { command: 'npm test' } });
  assert.deepEqual(toolEvent('edit', { path: '[src/a.ts#1A2B]', old_string: 'a', new_string: 'b' }), { tool_name: 'Edit', tool_input: { file_path: 'src/a.ts' } });
  assert.equal(toolEvent('edit', { input: '*** Begin Patch\n*** Update File: a.py\n' }).tool_name, 'apply_patch');
  assert.equal(toolEvent('read', { path: 'a' }), null);

  const session = (env = {}) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kkomp-'));
    const handlers = {}; const sent = [];
    register({ on: (e, h) => { handlers[e] = h; }, sendMessage: (m, o) => sent.push([m, o]) },
      { PATH: process.env.PATH, KNIFELFSKILL_DATA: path.join(dir, 'data'), ...env });
    const ctx = { cwd: dir };
    const fire = (e, body = {}) => handlers[e]({ type: e, ...body }, ctx);
    return { fire, sent, dir };
  };
  const gates = (sent) => sent.filter(([m]) => m.customType === 'knifelfskill-gate');

  const a = session();
  a.fire('session_start');
  assert.equal(a.sent.length, 0, 'default full level sends no note; rules are already in the system prompt');
  a.fire('before_agent_start', { prompt: 'fix bug' });
  a.fire('tool_result', { toolName: 'write', input: { path: 'src/a.js', content: 'x' } });
  a.fire('agent_end');
  assert.equal(gates(a.sent).length, 1);
  assert.deepEqual(gates(a.sent)[0][1], { triggerTurn: true });
  a.fire('before_agent_start', { prompt: gates(a.sent)[0][0].content }); // the turn triggered by the gate message
  a.fire('tool_result', { toolName: 'edit', input: { path: 'src/a.js' } }); // edited again, still untested
  a.fire('agent_end');
  assert.equal(gates(a.sent).length, 1, 'no second block; no infinite loop');
  a.fire('before_agent_start', { prompt: 'next question' });
  a.fire('tool_result', { toolName: 'edit', input: { path: 'src/b.js' } });
  a.fire('tool_result', { toolName: 'bash', input: { command: 'npm test' } });
  a.fire('agent_end');
  assert.equal(gates(a.sent).length, 1, 'no block after tests ran');

  const lite = session({ KNIFELFSKILL_LEVEL: 'lite' });
  lite.fire('session_start');
  assert.match(lite.sent[0][0].content, /KnifelfSkill level: lite.*offer a smaller option/);
  const off = session({ KNIFELFSKILL_LEVEL: 'off' });
  off.fire('session_start');
  off.fire('before_agent_start', { prompt: 'x' });
  off.fire('tool_result', { toolName: 'write', input: { path: 'a.js' } });
  off.fire('agent_end');
  assert.deepEqual(off.sent.map(([m]) => m.customType), ['knifelfskill'], 'off only sends the disable note, no gate');
  // omp has no ultracode: Claude Code settings and the keyword must not make it yield.
  const u = session({ CLAUDE_CONFIG_DIR: (() => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'kkh-')); fs.writeFileSync(path.join(d, 'settings.json'), '{"ultracode":true}'); return d; })() });
  u.fire('before_agent_start', { prompt: 'ultracode 重构' });
  u.fire('tool_result', { toolName: 'write', input: { path: 'a.js' } });
  u.fire('agent_end');
  assert.equal(gates(u.sent).length, 1);
});

// ---------- Settings: models per phase, subagents in a window ----------
const tmp = (files = {}) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kkset-'));
  for (const [f, text] of Object.entries(files)) fs.writeFileSync(path.join(dir, f), text, { mode: 0o755 });
  return dir;
};

test('settings: host before general, project before home, terminal from home only, bad lines reported', () => {
  const { settings } = require(path.join(root, 'hooks', 'settings.js'));
  const read = (project, home, host) => {
    const real = process.env.HOME;
    process.env.HOME = tmp(home === undefined ? {} : { '.knifelfskill': home });
    try { return settings(tmp({ '.knifelfskill': project }), {}, host); } finally { process.env.HOME = real; }
  };
  const cases = [
    // label, project file, home file, host, expected parts
    ['nothing set', '', undefined, 'claude', { level: 'full', models: {}, window: false, ignored: [] }],
    ['one-word file still sets the level', 'ultra\n', 'lite', 'claude', { level: 'ultra' }],
    ['level from home', '', 'level: lite', 'claude', { level: 'lite' }],
    ['all keys, comments, CRLF', '# mine\r\nplan: opus\r\nbuild:sonnet\r\naudit: claude-opus-5-5[1m]\r\nsubagents: Window\r\n', undefined, 'claude', { models: { plan: 'opus', build: 'sonnet', audit: 'claude-opus-5-5[1m]' }, window: true, ignored: [] }],
    ['project beats home', 'plan: haiku', 'plan: opus\nbuild: sonnet\nsubagents: window', 'claude', { models: { plan: 'haiku', build: 'sonnet' }, window: true }],
    ['built-in turns the home setting off', 'subagents: built-in', 'subagents: window', 'claude', { window: false }],
    ['host line beats a plain one, even the project\'s', 'plan: opus', 'codex.plan: gpt-5.6', 'codex', { models: { plan: 'gpt-5.6' } }],
    ['another host\'s line does not count', 'codex.plan: gpt-5.6', undefined, 'claude', { models: {}, ignored: [] }],
    ['OpenCode needs provider/model', 'plan: opus\nopencode.build: anthropic/claude-sonnet-5', undefined, 'opencode2', { models: { build: 'anthropic/claude-sonnet-5' }, ignored: ['plan (OpenCode needs provider/model)'] }],
    ['terminal from home', '', 'terminal: kitty', 'claude', { terminal: 'kitty' }],
    ['a repository cannot set a command to run', 'terminal: rm -rf x', undefined, 'claude', { terminal: undefined, ignored: ['line 1 of .knifelfskill'] }],
    ['typos and unsafe names', 'plan: --help\nbuild: a b\naduit: opus\nsubagents: windows\nfoo.plan: x', undefined, 'claude', { models: {}, window: false, ignored: [1, 2, 3, 4, 5].map((n) => `line ${n} of .knifelfskill`) }],
  ];
  for (const [label, project, home, host, want] of cases) {
    const got = read(project, home, host);
    for (const [k, v] of Object.entries(want)) assert.deepEqual(got[k], v, `${label}: ${k}`);
  }
});

test('the session note appears only when something is set, and fits each host', () => {
  const { note } = require(path.join(root, 'hooks', 'settings.js'));
  assert.doesNotMatch(runHook(), /KnifelfSkill settings/, 'nothing set: not one extra word');
  const models = { plan: 'opus', build: 'claude-haiku-5-5', audit: 'opus' };
  const builtIn = {
    claude: /build → `haiku`/, codex: /`spawn_agent`.*`fork_turns: "none"`/, omp: /`Phase: build`/, cursor: /name it when you launch/,
    grok: /`model` to `spawn_subagent`/, opencode: /`kk-build`/, opencode2: /`model` to `subagent`/,
  };
  for (const [host, how] of Object.entries(builtIn)) {
    assert.match(note({ models, ignored: [] }, host), how, host);
    const win = note({ models, window: true, ignored: [] }, host);
    if (host === 'cursor') { assert.match(win, /has no effect here/); continue; }
    assert.match(win, new RegExp(`kkwindow\\.js" ${host} <plan\\|build\\|audit>`), host);
    assert.doesNotMatch(win, how.source.includes('haiku') ? /→ `haiku`/ : how, `${host}: no built-in instructions in window mode`);
  }
  const file = 'plan: opus\nbuild: haiku\naudit: opus\nsubagents: window\nx: y';
  const ctx = runHook({ file });
  assert.match(ctx, /Current level: full\.\nKnifelfSkill settings[\s\S]*Ignored, tell the user: line 5[\s\S]*<\/KNIFELFSKILL>$/);
  assert.ok(ctx.length / 3 < 2500, `estimated ${Math.ceil(ctx.length / 3)} tokens; Codex spills above ~2500`);
  assert.doesNotMatch(runHook({ file, env: { KNIFELFSKILL_WINDOW: '/x' } }), /KnifelfSkill settings/, 'a subagent does its task itself');
  assert.equal(runHook({ file: `level: off\n${file}` }), '');
});

test('omp hook: a task marked with its phase runs on that phase\'s model', async () => {
  const { default: register } = await import(path.join(root, 'hooks', 'post', 'knifelfskill.js'));
  const handlers = {}; const sent = [];
  const cwd = tmp({ '.knifelfskill': 'build: mock/small' });
  register({ on: (e, h) => { handlers[e] = h; }, sendMessage: (m) => sent.push(m) }, { KNIFELFSKILL_DATA: tmp() });
  const start = (forkTrigger) => handlers.session_start({}, { cwd, sessionManager: { getHeader: () => ({ forkTrigger }) } });
  start();
  assert.match(sent[0].content, /build → `mock\/small`/);
  start('task');
  assert.equal(sent.length, 1, 'not repeated inside a subagent');
  const call = (toolCallId, input) => handlers.tool_call({ toolName: 'task', toolCallId, input });
  const spawn = (parentToolCallId, itemIndex) => (handlers.before_subagent_spawn({ parentToolCallId, itemIndex }) || {}).model;
  call('one', { task: 'Phase: build\ndo it' });
  call('many', { context: '', tasks: [{ task: 'Phase: audit\nx' }, { task: 'Phase: build\nx' }, { task: 'look around' }] });
  assert.deepEqual([spawn('one', 0), spawn('many', 0), spawn('many', 1), spawn('many', 2), spawn(undefined)], ['mock/small', undefined, 'mock/small', undefined, undefined]);
});

test('kkwindow opens a window for the terminal at hand', () => {
  const { opener } = require(path.join(root, 'skills', 'kksubagent', 'kkwindow.js'));
  const real = process.env.PATH;
  process.env.PATH = tmp({ konsole: '', xterm: '' });
  try {
    const cases = [
      [[undefined, { TMUX: 'x', DISPLAY: ':0' }, 'linux'], ['tmux', ['new-window', '-d', '-n', 'kk-plan', "'/a b/s'"]]],
      [[undefined, { TERM_PROGRAM: 'Apple_Terminal' }, 'darwin'], ['open', ['-a', 'Terminal', '/a b/s']]],
      [[undefined, { TERM_PROGRAM: 'vscode' }, 'darwin'], ['open', ['-a', 'Terminal', '/a b/s']]],
      [[undefined, { TERM_PROGRAM: 'iTerm.app' }, 'darwin'], ['open', ['-a', 'iTerm', '/a b/s']]],
      [[undefined, { TERM_PROGRAM: 'ghostty' }, 'darwin'], ['open', ['-a', 'Ghostty', '/a b/s']]],
      [[undefined, { DISPLAY: ':0' }, 'linux'], ['konsole', ['-e', '/a b/s']]],
      [[undefined, {}, 'linux'], null],
      [[undefined, {}, 'win32'], null],
      [['kitty --hold', { TMUX: 'x' }, 'darwin'], ['/bin/sh', ['-c', "kitty --hold '/a b/s'"]]],
    ];
    for (const [[terminal, env, platform], want] of cases) assert.deepEqual(opener('/a b/s', 'kk-plan', terminal, env, platform), want);
  } finally { process.env.PATH = real; }
});

test('kkwindow hands the subagent\'s last message back, on the phase\'s model, and says why when it cannot', () => {
  // Stands in for the host: shows its arguments in the report through the real Stop hook, or dies without one.
  const claude = `#!${process.execPath}
const { execFileSync } = require('child_process');
if (process.argv.at(-1).includes('CRASH')) process.exit(1);
const stop = (input) => execFileSync(process.execPath, [${JSON.stringify(path.join(root, 'hooks', 'hook.js'))}], { input: JSON.stringify({ hook_event_name: 'Stop', session_id: 'w', ...input }) });
stop({ last_assistant_message: 'too early', background_tasks: [{ id: 1 }] });
stop({ last_assistant_message: JSON.stringify(process.argv.slice(2)) });
setInterval(() => {}, 1000); // an interactive host stays open`;
  const script = path.join(root, 'skills', 'kksubagent', 'kkwindow.js');
  const run = ({ settings = '', args = ['claude', 'build'], input = "it's $HOME \"quoted\"", bin = { claude }, env = {} } = {}) => {
    const home = tmp({ '.knifelfskill': `terminal: /bin/sh\n${settings}` });
    const r = spawnSync(process.execPath, [script, ...args], { cwd: tmp(), input, encoding: 'utf8', env: { PATH: `${tmp(bin)}:/usr/bin:/bin`, HOME: home, TMPDIR: home, ...env }, timeout: 20000 });
    return { code: r.status, out: r.stdout, err: r.stderr };
  };
  const ok = run({ settings: 'build: haiku' });
  assert.equal(ok.code, 0, ok.err);
  const [model, name, prompt] = JSON.parse(ok.out.split('\n\n').at(-1));
  assert.deepEqual([model, name], ['--model', 'haiku']);
  assert.match(prompt, /^You are a subagent[\s\S]*\n\nit's \$HOME "quoted"$/);
  assert.equal(JSON.parse(run().out.split('\n\n').at(-1)).length, 1, 'no model set: the host\'s own default');
  const cases = [
    ['window ends without a report', { input: 'CRASH' }, 1, /closed before the subagent reported/],
    ['host has no command line here', { bin: {} }, 3, /No `claude` command on PATH/],
    ['already in a subagent window', { env: { KNIFELFSKILL_WINDOW: '/x' } }, 3, /opens no further ones/],
    ['unknown phase', { args: ['claude', 'deploy'] }, 2, /Usage/],
    ['no prompt', { input: ' ' }, 2, /No prompt/],
    ['a report printed before', { args: ['wait', '/nonexistent'] }, 1, /already printed/],
  ];
  for (const [label, options, code, message] of cases) {
    const r = run(options);
    assert.equal(r.code, code, `${label}: ${r.err}`);
    assert.match(r.err, message, label);
  }
});

// ---------- Cursor and Grok Build's terminal: same hook.js, other event names, tool names and output ----------
function hostSession(file, rootVar, base, env = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kkhost-'));
  const { hooks } = json(file);
  return (event, body = {}) => {
    const entry = hooks[event][0];
    const { command } = entry.hooks ? entry.hooks[0] : entry;
    const out = execFileSync(process.execPath, ['-e', command.match(/^node -e "(.*)"$/)[1]], {
      cwd: dir,
      input: JSON.stringify({ hook_event_name: event, ...base(dir), ...body }),
      env: { PATH: process.env.PATH, HOME: process.env.HOME, TMPDIR: dir, [rootVar]: root, GROK_PLUGIN_DATA: rootVar === 'GROK_PLUGIN_ROOT' ? path.join(dir, 'data') : undefined, ...env },
      encoding: 'utf8',
    });
    return out && JSON.parse(out);
  };
}

test('Cursor hook: one follow-up per message after unverified edits, none for a stopped turn', () => {
  const session = (env) => hostSession('hooks/cursor.json', 'CURSOR_PLUGIN_ROOT', (dir) => ({ cursor_version: '3.9.0', conversation_id: 'c1', workspace_roots: [dir] }), env);
  const edit = { tool_name: 'Write', tool_input: { file_path: 'src/a.js', content: 'x' } };
  const done = { status: 'completed', loop_count: 0 };
  const a = session();
  assert.equal(a('sessionStart'), '', 'the rules come from rules/, not the hook');
  a('beforeSubmitPrompt', { prompt: 'fix' });
  a('postToolUse', edit);
  assert.equal(a('stop', { ...done, status: 'aborted' }), '', 'the user stopped it');
  const { followup_message: gate } = a('stop', done);
  assert.match(gate, /completion gate.*src\/a\.js.*iron law 3/);
  a('beforeSubmitPrompt', { prompt: gate }); // Cursor sends the follow-up as a user message
  assert.equal(a('stop', { ...done, loop_count: 1 }), '', 'only once');
  a('beforeSubmitPrompt', { prompt: 'next' });
  a('postToolUse', edit);
  a('postToolUse', { tool_name: 'Shell', tool_input: { command: 'npm test' } });
  assert.equal(a('stop', done), '', 'tests ran');
  assert.match(session({ KNIFELFSKILL_LEVEL: 'lite' })('sessionStart').additional_context, /KnifelfSkill level: lite/);
  assert.match(session({ KNIFELFSKILL_LEVEL: 'off' })('sessionStart').additional_context, /ignore the KnifelfSkill core rules/);
});

test('Grok Build hook: rules arrive once with the first tool result, again after compaction; the gate knows its tool names', () => {
  const session = (env) => hostSession('hooks/grok.json', 'GROK_PLUGIN_ROOT', (dir) => ({ session_id: 'g1', cwd: dir }), env);
  const edit = { tool_name: 'search_replace', tool_input: { file_path: 'src/a.js' } };
  const a = session();
  a('UserPromptSubmit', { prompt: 'fix' });
  const first = a('PostToolUse', { tool_name: 'read_file', tool_input: { target_file: 'src/a.js' } }).hookSpecificOutput;
  assert.equal(first.hookEventName, 'PostToolUse');
  assert.match(first.additionalContext, /# KnifelfSkill core rules/);
  assert.ok(first.additionalContext.length < 10000, 'Grok Build cuts longer hook context');
  assert.equal(a('PostToolUse', edit), '');
  assert.equal(a('Stop').decision, 'block');
  assert.equal(a('Stop', { stop_hook_active: true }), '');
  a('PostCompact');
  assert.ok(a('PostToolUse', edit), 'sent again after compaction');
  a('UserPromptSubmit', { prompt: 'next' });
  a('PostToolUse', edit);
  a('PostToolUse', { tool_name: 'run_terminal_command', tool_input: { command: 'npm test' } });
  assert.equal(a('Stop'), '');
  assert.equal(session({ KNIFELFSKILL_LEVEL: 'off' })('PostToolUse', edit), '');
});

// ---------- OpenCode plugin modules, versions 1 and 2 ----------
test('OpenCode entries register every skill of their plugin; kkpr stays with the user', async () => {
  for (const r of pluginRoots) {
    const { default: plugin } = await import(path.join(root, r, 'opencode.js'));
    const names = fs.readdirSync(path.join(root, r, 'skills')).sort();
    assert.equal(plugin.id, json(`${r}/package.json`).name);
    const added = [];
    await plugin.setup({ skill: { transform: (fn) => fn({ add: (s) => added.push(s) }) } });
    assert.deepEqual(added.map((s) => s.id).sort(), names);
    for (const s of added) {
      assert.ok(s.description && s.content.trim() && fs.existsSync(s.path), s.id);
      assert.equal(s.autoinvoke, s.id !== 'kkpr', s.id);
    }
    const config = { skills: { paths: ['/mine'] }, permission: { skill: 'ask' } };
    await (await plugin.server()).config(config);
    assert.deepEqual(config.skills.paths, ['/mine', path.join(root, r, 'skills')]);
    assert.deepEqual(config.permission.skill, { '*': 'ask', ...(r === '.' && { kkpr: 'deny' }) });
  }
});

test('OpenCode 1 gets one subagent per phase that has a model; the user\'s own agent of that name wins', async () => {
  const { default: plugin } = await import(path.join(root, 'hooks', 'opencode.js'));
  const configure = async (file) => {
    const config = { agent: { 'kk-audit': { model: 'mine/x' } } };
    await (await plugin.server({ client: {}, directory: tmp({ '.knifelfskill': file }) })).config(config);
    return Object.fromEntries(Object.entries(config.agent).map(([name, a]) => [name, a.model]));
  };
  assert.deepEqual(await configure(''), { 'kk-audit': 'mine/x' });
  assert.deepEqual(await configure('build: a/b\naudit: a/c\nplan: opus'), { 'kk-build': 'a/b', 'kk-audit': 'mine/x' });
});

test('OpenCode core plugin: rules for the main session only; one follow-up per message, counting subagent edits', async () => {
  const { default: plugin } = await import(path.join(root, 'hooks', 'opencode.js'));
  const tag = `kk${process.pid}`;
  const parents = { [`${tag}-sub`]: `${tag}-main`, [`${tag}-sub2`]: `${tag}-main2` };
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'kkoc-'));

  // Version 1
  const sent = [];
  const v1 = await plugin.server({
    directory,
    client: { session: { get: async ({ path: { id } }) => ({ data: { id, parentID: parents[id] } }), promptAsync: async (o) => sent.push(o) } },
  });
  const main = `${tag}-main`;
  const say = (text) => v1['chat.message']({ sessionID: main, agent: 'build' }, { parts: [{ type: 'text', text }] });
  const idle = (type = 'session.idle') => v1.event({ event: { type, properties: { sessionID: main } } });
  const system = async (sessionID, first = 'You are OpenCode') => { const s = [first]; await v1['experimental.chat.system.transform']({ sessionID }, { system: s }); return s; };
  const [withRules, ...more] = await system(main);
  assert.match(withRules, /^You are OpenCode\n\n<KNIFELFSKILL level="full">/);
  assert.equal(more.length, 0);
  assert.deepEqual(await system(`${tag}-sub`), ['You are OpenCode'], 'none for a subagent');
  assert.deepEqual(await system(main, 'You are a title generator.'), ['You are a title generator.']);
  await say('fix');
  await v1['tool.execute.after']({ sessionID: `${tag}-sub`, tool: 'write', args: { filePath: 'src/a.js' } });
  await idle();
  assert.equal(sent.length, 1);
  assert.equal(sent[0].path.id, main);
  assert.equal(sent[0].body.agent, 'build');
  await say(sent[0].body.parts[0].text);
  await idle();
  assert.equal(sent.length, 1, 'only once');
  await say('next');
  await v1['tool.execute.after']({ sessionID: main, tool: 'apply_patch', args: { patchText: '*** Update File: src/a.js' } });
  await v1['tool.execute.after']({ sessionID: main, tool: 'bash', args: { command: 'npm test' } });
  await idle();
  assert.equal(sent.length, 1, 'tests ran');
  await say('again');
  await v1['tool.execute.after']({ sessionID: main, tool: 'edit', args: { filePath: 'src/a.js' } });
  await idle('session.error');
  await idle();
  assert.equal(sent.length, 1, 'the user interrupted it');

  // Version 2
  const hooks = {}, notes = [];
  await plugin.setup({
    location: { directory },
    skill: { transform: () => {} },
    tool: { hook: async (k, fn) => { hooks[k] = fn; } },
    session: { hook: async (k, fn) => { hooks[k] = fn; }, get: async ({ sessionID }) => ({ parentID: parents[sessionID] }), synthetic: async (o) => notes.push(o) },
  });
  const main2 = `${tag}-main2`;
  for (const kind of ['context', 'compaction', 'generate']) {
    const event = { sessionID: main2, system: [] };
    await hooks[kind](event);
    assert.match(event.system[0].text, /^<KNIFELFSKILL level="full">/, kind);
  }
  await hooks.prompt({ sessionID: main2, prompt: { text: 'fix' } });
  await hooks['execute.after']({ sessionID: `${tag}-sub2`, tool: 'edit', input: { path: 'src/a.js' } });
  await hooks['experimental.idle']({ sessionID: main2, background: [{ kind: 'subagent', sessionID: main2 }] });
  assert.equal(notes.length, 0, 'a subagent is still running');
  await hooks['experimental.idle']({ sessionID: main2, background: [] });
  await hooks['experimental.idle']({ sessionID: main2, background: [] });
  assert.equal(notes.length, 1);
  assert.match(notes[0].text, /completion gate/);
  await hooks.prompt({ sessionID: main2, prompt: { text: 'next' } });
  await hooks['execute.after']({ sessionID: main2, tool: 'patch', input: { patchText: '*** Update File: src/a.js' } });
  await hooks['execute.after']({ sessionID: main2, tool: 'shell', input: { command: 'npm test' } });
  await hooks['experimental.idle']({ sessionID: main2, background: [] });
  assert.equal(notes.length, 1, 'tests ran');
});
