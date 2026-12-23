// KnifelfSkill self-test: hook behavior tables plus structure checks. Run: node --test tests/*.test.js
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');

const root = path.join(__dirname, '..');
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
    env: { PATH: process.env.PATH, CLAUDE_PLUGIN_ROOT: root, CLAUDE_CONFIG_DIR: path.join(dir, 'home'), CLAUDE_PLUGIN_DATA: path.join(dir, 'data'), ...env },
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

test('omp rules file has alwaysApply', () => {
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
  for (const [, name] of rules.matchAll(/`(ks[\w-]*)`/g)) {
    assert.ok(skills.includes(name), `core rules mention missing skill ${name}`);
  }
});

test('every plugin has both manifests, is listed in both marketplaces, with matching name and version', () => {
  const version = json('.claude-plugin/plugin.json').version;
  const market = json('.claude-plugin/marketplace.json').plugins;
  const agents = json('.agents/plugins/marketplace.json').plugins;
  const norm = (p) => path.posix.join(p, '.');
  for (const r of pluginRoots) {
    const claude = json(`${r}/.claude-plugin/plugin.json`);
    const codex = json(`${r}/.codex-plugin/plugin.json`);
    const m = market.find((e) => e.name === claude.name);
    const a = agents.find((e) => e.name === claude.name);
    assert.ok(m && a, `${claude.name} not in marketplace`);
    assert.equal(norm(m.source), norm(`./${r}`));
    assert.equal(norm(a.source.path), norm(`./${r}`));
    for (const v of [claude.version, codex.version, m.version]) assert.equal(v, version, claude.name);
    assert.equal(codex.name, claude.name);
    assert.ok(fs.existsSync(path.join(root, r, codex.skills)));
    // Packs need the core rules; Claude Code must install knifelfskill with them.
    if (r !== '.') assert.deepEqual(claude.dependencies, ['knifelfskill'], `${claude.name} missing dependency`);
  }
  assert.equal(market.length, pluginRoots.length, 'extra marketplace entries');
  assert.equal(agents.length, pluginRoots.length, 'extra Codex marketplace entries');
});

// ---------- ks-locate local code graph ----------
const ksgraph = path.join(root, 'skills', 'ks-locate', 'ksgraph.js');
const { parse } = require(ksgraph);

test('ksgraph extracts symbols, owners and line ranges per language', () => {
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

test('ksgraph finds definitions, refs, text and impact in a git repo; updates incrementally; index stays out of git', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksgraph-'));
  const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
  const ks = (...a) => execFileSync(process.execPath, [ksgraph, ...a], { cwd: dir, encoding: 'utf8' });
  git('init', '-q');
  write('src/repo.kt', 'class Repo {\n  fun load(id: String): String {\n    if (id.isEmpty()) error("Missing id")\n    return id\n  }\n}\n');
  write('src/vm.kt', 'class Vm(private val repo: Repo) {\n  fun show(id: String) = repo.load(id)\n}\n');
  write('src/page.kt', 'fun page(vm: Vm) {\n  vm.show("1")\n}\n');
  assert.match(ks('status'), /3 files, 5 symbols/);

  const out = ks('explore', 'Repo.load');
  assert.match(out, /## fun Repo\.load {2}src\/repo\.kt:2-5/);
  assert.match(out, /2: fun show\(id: String\) = repo\.load\(id\) {4}\(in Vm\.show\)/);
  assert.match(out, /Level 1 \(1\): Vm\.show\n {2}Level 2 \(1\): page/);
  assert.match(ks('explore', '"Missing id"'), /3: if \(id\.isEmpty\(\)\) error\("Missing id"\) {4}\(in Repo\.load\)/);
  assert.match(ks('callees', 'show'), /fun {7}Repo\.load/);
  assert.match(ks('find', 'repo load'), /^ {2}fun {7}Repo\.load/);

  write('src/page.kt', 'fun page(vm: Vm) {\n  vm.show("1")\n}\nfun other() {}\n');
  fs.rmSync(path.join(dir, 'src/vm.kt'));
  assert.match(ks('status'), /2 files, 4 symbols, 2 files updated/);
  assert.equal(git('status', '--porcelain', '--untracked-files=all').includes('.ksgraph'), false);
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
    ['already blocked once', [turn(), edit('a.kt'), ['Stop', { stop_hook_active: true }]], ''],
    ['previous turn edits do not count', [turn(), edit('a.kt'), turn('next question')], ''],
    ['ultracode keyword: workflow verifies itself', [turn('ultracode 重构登录'), edit('a.kt')], ''],
    ['custom command recorded by /ks-init counts', [turn(), edit('a.kt'), bash('./tools/check.sh --fast')], '', '| Test | `./tools/check.sh` | |'],
  ];
  for (const [label, events, want, row, env = {}] of [...cases,
    ['gate off', [turn(), edit('a.kt')], '', undefined, { KNIFELFSKILL_GATE: 'off' }],
    ['level off', [turn(), edit('a.kt')], '', undefined, { KNIFELFSKILL_LEVEL: 'off' }]]) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksgate-'));
    if (row) fs.writeFileSync(path.join(dir, 'AGENTS.md'), `# Project\n\n${START}\n| Purpose | Command | Note |\n|---|---|---|\n${row}\n${END}\n`);
    let res = '';
    for (const [event, body] of [...events, ...(events.at(-1)[0] === 'Stop' ? [] : [['Stop', {}]])]) {
      res = runHook({ dir, env, event, stdin: JSON.stringify({ hook_event_name: event, session_id: 's/1', cwd: dir, ...body }) });
    }
    assert.equal(res.decision || '', want, label);
    if (want) assert.match(res.reason, /completion gate.*iron law 3/, label);
  }
});

test('completion gate message includes the test command recorded by /ks-init', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksgate-'));
  fs.writeFileSync(path.join(dir, 'CLAUDE.md'), `${START}\n| Test | \`./gradlew testDebugUnitTest\` | |\n${END}\n`);
  const run = (event, body = {}) => runHook({ dir, event, stdin: JSON.stringify({ hook_event_name: event, session_id: 'x', cwd: dir, ...body }) });
  run('UserPromptSubmit', { prompt: 'x' });
  run('PostToolUse', { tool_name: 'Edit', tool_input: { file_path: path.join(dir, 'app/src/A.kt') } });
  assert.match(run('Stop').reason, /edited app\/src\/A\.kt .*`\.\/gradlew testDebugUnitTest`/);
});

// ---------- ks-init ----------
const ksinit = require(path.join(root, 'skills', 'ks-init', 'ksinit.js'));
const { START, END } = ksinit;

test('ksinit finds build, test, lint commands and modules per project type', () => {
  const T = (files) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksinit-'));
    for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); }
    const info = ksinit.detect(dir);
    return [info.commands.map((c) => `${c.purpose}=${c.cmd}`), info.modules.map(([m, d]) => `${m}:${d}`)];
  };
  const app = 'plugins { id("com.android.application") }\nandroid { buildFeatures { compose = true } }';
  const cases = [
    ['Android single variant, multi-module', {
      gradlew: '', 'settings.gradle.kts': 'include(":app")\ninclude(":core:data", ":core:model")',
      'app/build.gradle.kts': app, 'core/data/build.gradle.kts': 'plugins { alias(libs.plugins.android.library) }',
      'core/model/build.gradle.kts': 'plugins { kotlin("jvm") }', 'gradle/libs.versions.toml': 'detekt = { id = "io.gitlab.arturbosch.detekt" }',
    }, [['Build=./gradlew :app:assembleDebug', 'Test=./gradlew testDebugUnitTest :core:model:test', 'Lint=./gradlew lintDebug detekt', 'Run=./gradlew :app:installDebug', 'Device test=./gradlew connectedDebugAndroidTest'],
      [':app:Android app', ':core:data:Android library', ':core:model:JVM library']]],
    ['Android multi-flavor, CI test command, build-logic not a separate project', {
      gradlew: '', 'settings.gradle': "pluginManagement { includeBuild('build-logic') }\ninclude ':app'", 'app/build.gradle': app,
      'build-logic/convention/build.gradle.kts': 'plugins { `kotlin-dsl` }', 'build-logic/convention/src/main/kotlin/a/b/c/d/Flavor.kt': 'productFlavors { }',
      '.github/workflows/ci.yml': 'steps:\n  - run: |\n      echo hi\n  - run: ./gradlew testDemoDebug\n',
    }, [['Build=./gradlew :app:assembleDebug', 'Test=./gradlew testDemoDebug', 'Lint=./gradlew lint', 'Run=./gradlew :app:installDebug', 'Device test=./gradlew connectedCheck'], [':app:Android app']]],
    ['Node: pnpm, infer test from deps without a test script, workspaces', {
      'pnpm-lock.yaml': '', 'tsconfig.json': '{}', 'pnpm-workspace.yaml': 'packages:\n  - "packages/*"\n', 'packages/ui/package.json': '{"name":"@x/ui"}',
      'package.json': JSON.stringify({ scripts: { build: 'vite build', dev: 'vite', test: 'echo "Error: no test specified" && exit 1' }, devDependencies: { vitest: '1', typescript: '5' } }),
    }, [['Build=pnpm build', 'Test=pnpm exec vitest run', 'Typecheck=pnpm exec tsc --noEmit', 'Run=pnpm dev'], ['packages/ui:@x/ui']]],
    ['Makefile first, subdir frontend gets cd prefix', {
      'go.mod': 'module x', Makefile: 'build:\n\tgo build\ntest:\n\tgo test ./...\nGO := go\n', 'web/package.json': JSON.stringify({ scripts: { test: 'vitest', build: 'vite build' } }),
    }, [['Build=make build', 'Build=cd web && npm run build', 'Test=make test', 'Test=cd web && npm test', 'Lint=go vet ./...'], ['web/:Node (npm)']]],
    ['Python uv', { 'pyproject.toml': '[tool.ruff]\n[tool.pytest.ini_options]\n', 'uv.lock': '' }, [['Test=uv run pytest', 'Lint=uv run ruff check .'], []]],
    ['nothing else: use the CI test command', { '.github/workflows/t.yml': '- run: node --test\n' }, [['Test=node --test'], []]],
  ];
  for (const [label, files, want] of cases) assert.deepEqual(T(files), want, label);
});

test('ksinit replaces only between markers, keeps user text, and reads records back', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksinit-'));
  const f = path.join(dir, 'AGENTS.md');
  fs.writeFileSync(f, '# My rules\n\nleave this alone');
  fs.writeFileSync(path.join(dir, 'CLAUDE.md'), '@AGENTS.md\n');
  fs.writeFileSync(path.join(dir, 'go.mod'), 'module x');
  assert.deepEqual(ksinit.targets(dir).map((t) => path.basename(t)), ['AGENTS.md'], 'only AGENTS.md when CLAUDE.md just references it');
  ksinit.write(f, ksinit.render(ksinit.detect(dir)));
  fs.appendFileSync(f, '\nstart the database before tests\n');
  ksinit.write(f, ksinit.render(ksinit.detect(dir)));
  const text = fs.readFileSync(f, 'utf8');
  assert.ok(text.startsWith('# My rules\n\nleave this alone\n\n<!-- knifelfskill:init'));
  assert.ok(text.endsWith(`${END}\n\nstart the database before tests\n`));
  assert.equal(text.split(START).length, 2, 'rerun must not add a second block');
  assert.deepEqual(ksinit.recorded(dir).map((c) => `${c.purpose}=${c.cmd}`), ['Build=go build ./...', 'Test=go test ./...', 'Lint=go vet ./...']);
  assert.equal(ksinit.targets(fs.mkdtempSync(path.join(os.tmpdir(), 'ksinit-'))).length, 0, '--target required when neither file exists');
});

test('ksinit reads and replaces blocks written with the pre-0.10.1 Chinese markers', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksinit-'));
  const f = path.join(dir, 'AGENTS.md');
  const old = '<!-- knifelfskill:init 开始（/ks-init 生成，重跑会整段覆盖，自己的说明请写在这段外面） -->\n## 项目命令（KnifelfSkill）\n\n| 用途 | 命令 | 说明 |\n|------|------|------|\n| 测试 | `go test ./...` | |\n<!-- knifelfskill:init 结束 -->';
  fs.writeFileSync(f, `# Mine\n\n${old}\n\nafter\n`);
  fs.writeFileSync(path.join(dir, 'go.mod'), 'module x');
  assert.deepEqual(ksinit.recorded(dir).map((c) => `${c.purpose}=${c.cmd}`), ['Test=go test ./...']);
  ksinit.write(f, ksinit.render(ksinit.detect(dir)));
  const text = fs.readFileSync(f, 'utf8');
  assert.ok(text.startsWith(`# Mine\n\n${START}`) && text.endsWith(`${END}\n\nafter\n`), text);
  assert.doesNotMatch(text, /结束|项目命令/);
});

// ---------- ks-ui scanner ----------
const ksuiPath = path.join(root, 'plugins', 'ks-ui', 'skills', 'ks-ui-review', 'ksui.js');
const ksui = require(ksuiPath);

test('ksui contrast and purple detection', () => {
  assert.equal(ksui.contrast('9ca3af', 'ffffff'), 2.54);
  assert.equal(ksui.contrast('000000', 'ffffff'), 21);
  assert.equal(ksui.parseColor('0xFF6650A4', true), '6650a4');
  assert.equal(ksui.parseColor('#6366f180'), '6366f1');
  assert.deepEqual(['6366f1', '7c3aed', 'a855f7', '8b418f', '3b82f6', 'ec4899', '0ea5e9'].map(ksui.isPurple), [true, true, true, true, false, false, false]);
});

test('ksui catches AI tells and defects per platform; clean code passes', () => {
  const ids = (file, text) => [...new Set(ksui.scanText(text, file).map((x) => `${x.sev} ${x.id}`))].sort();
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
    ['Views/Home.swift', 'struct Home: View {\n  var body: some View {\n    Button {\n      Image(systemName: "sparkles")\n    }\n    .frame(width: 28, height: 28)\n    Text("Hi").font(.system(size: 9))\n    Rectangle().fill(LinearGradient(colors: [.purple, .blue], startPoint: .top, endPoint: .bottom))\n  }\n}',
      ['P1 ai-purple-gradient', 'P1 hardcoded-font-size', 'P1 missing-label', 'P1 touch-target', 'P3 ai-sparkles']],
    ['Views/Fine.swift', 'struct Fine: View {\n  var body: some View {\n    Button("删除", systemImage: "trash", action: delete)\n    Text("Hi").font(.body)\n  }\n}', []],
  ];
  for (const [file, text, want] of cases) assert.deepEqual(ids(file, text), want, file);
  // ksui-ignore suppresses a line
  assert.deepEqual(ids('a.tsx', '{/* ksui-ignore */}\n<p className="bg-purple-600">x</p>'), []);
});

test('ksui CLI: skips test dirs; --fail-on sets the exit code', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksui-'));
  const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  write('src/App.tsx', '<button className="bg-gradient-to-r from-violet-500 to-blue-500">Go</button>');
  write('src/__tests__/App.test.tsx', '<p>🚀</p>');
  const run = (...a) => { try { return [0, execFileSync(process.execPath, [ksuiPath, ...a], { cwd: dir, encoding: 'utf8' })]; } catch (e) { return [e.status, e.stdout]; } };
  const [code, out] = run('scan', '.');
  assert.equal(code, 0);
  assert.match(out, /ksui scan: 1 files, 1 findings \(P0 critical 0 · P1 high 1/);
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
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksomp-'));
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
  assert.match(lite.sent[0][0].content, /KnifelfSkill level: lite/);
  const off = session({ KNIFELFSKILL_LEVEL: 'off' });
  off.fire('session_start');
  off.fire('before_agent_start', { prompt: 'x' });
  off.fire('tool_result', { toolName: 'write', input: { path: 'a.js' } });
  off.fire('agent_end');
  assert.deepEqual(off.sent.map(([m]) => m.customType), ['knifelfskill'], 'off only sends the disable note, no gate');
  // omp has no ultracode: Claude Code settings and the keyword must not make it yield.
  const u = session({ CLAUDE_CONFIG_DIR: (() => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ksh-')); fs.writeFileSync(path.join(d, 'settings.json'), '{"ultracode":true}'); return d; })() });
  u.fire('before_agent_start', { prompt: 'ultracode 重构' });
  u.fire('tool_result', { toolName: 'write', input: { path: 'a.js' } });
  u.fire('agent_end');
  assert.equal(gates(u.sent).length, 1);
});
