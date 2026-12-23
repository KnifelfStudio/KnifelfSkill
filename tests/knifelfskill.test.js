// KnifelfSkill 自检：一个 hook 行为表 + 一组结构检查。运行：node --test tests/*.test.js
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
// 核心插件和每个扩展包各是一个插件根目录。
const pluginRoots = ['.', ...packs.map((p) => `plugins/${p}`)];
const skillDirs = pluginRoots.flatMap((r) => fs.readdirSync(path.join(root, r, 'skills')).map((s) => [r, s]));
const skills = skillDirs.map(([, s]) => s);
const frontmatter = (text) => Object.fromEntries(
  (text.match(/^---\n([\s\S]*?)\n---\n/) || [, ''])[1].split('\n')
    .map((line) => line.match(/^([\w-]+):\s*(.*)$/)).filter(Boolean).map((m) => [m[1], m[2]]),
);

// 按 hooks.json 里的原命令跑 hook，返回注入的上下文（没有输出时为空串）。
// user/local 是写进用户设置和项目本地设置的 JSON，stdin 是 hook 收到的输入。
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
    assert.match(ctx, /# KnifelfSkill core rules/);
    assert.doesNotMatch(ctx, /alwaysApply/, '注入内容不该带 frontmatter');
  }
});

test('hook 在 ultracode 设置开启或用了关键词时提示让路，可用环境变量关掉让路', () => {
  const prompt = (text) => ({ event: 'UserPromptSubmit', stdin: JSON.stringify({ hook_event_name: 'UserPromptSubmit', prompt: text }) });
  const cases = [
    [{}, false],
    [{ user: { ultracode: true } }, true],
    [{ user: { ultracode: true }, local: { ultracode: false } }, false],
    [{ local: { ultracode: true } }, true],
    [{ user: { ultracode: true }, env: { KNIFELFSKILL_ULTRACODE: 'full' } }, false],
    [{ user: { ultracode: true }, env: { KNIFELFSKILL_LEVEL: 'off' } }, null],
    [prompt('ultracode: 审计所有接口'), true],
    [prompt('帮我修这个 bug'), false],
    [prompt('找出提到 `ultracode` 的文件'), false],
    [prompt('看看 ultracodes 目录'), false],
    [{ ...prompt('ultracode 重构'), env: { KNIFELFSKILL_ULTRACODE: 'full' } }, false],
    // 动态工作流关掉时 ultracode 和关键词都不生效。
    [{ user: { ultracode: true, disableWorkflows: true } }, false],
    [{ user: { ultracode: true }, env: { CLAUDE_CODE_DISABLE_WORKFLOWS: '1' } }, false],
    [{ ...prompt('ultracode 重构'), user: { workflowKeywordTriggerEnabled: false } }, false],
    // Codex 设了 PLUGIN_ROOT，它没有 ultracode，不该读同机 Claude Code 的设置。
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

test('核心规范足够短（Codex 超过约 2500 token 会把上下文落盘）', () => {
  // 保守估算：中文按每字 1.5 token，其余按每 3 个字符 1 token。
  const ctx = runHook();
  const cjk = (ctx.match(/[\u3000-\u9fff\uff00-\uffef]/g) || []).length;
  const tokens = Math.ceil(cjk * 1.5 + (ctx.length - cjk) / 3);
  assert.ok(tokens < 2500, `估算 ${tokens} token`);
});

test('omp 规则文件带 alwaysApply', () => {
  assert.equal(frontmatter(read('rules/knifelfskill.md')).alwaysApply, 'true');
});

test('核心和扩展包的每个技能 name 与目录一致、有 description，并都能从核心规范路由到', () => {
  const rules = read('rules/knifelfskill.md');
  for (const [r, dir] of skillDirs) {
    const fm = frontmatter(read(`${r}/skills/${dir}/SKILL.md`));
    assert.equal(fm.name, dir);
    // 技能列表里显示的介绍：简短英文，不要大段中文。
    assert.ok(fm.description && fm.description.length <= 200, `${dir} description 太长`);
    assert.doesNotMatch(fm.description, /[\u3000-\u9fff]/, `${dir} description 要用英文`);
    // 核心技能和扩展包入口由核心规范路由；扩展包里的专项技能由该包的入口技能路由。
    const entry = r === '.' || dir === path.basename(r) ? rules : read(`${r}/skills/${path.basename(r)}/SKILL.md`);
    assert.ok(entry.includes(`\`${dir}\``), `${dir} 没有被路由到`);
  }
  for (const [, name] of rules.matchAll(/`(ks[\w-]*)`/g)) {
    assert.ok(skills.includes(name), `核心规范提到了不存在的技能 ${name}`);
  }
});

test('每个插件都有两份清单，且在两个市场里登记、名字和版本一致', () => {
  const version = json('.claude-plugin/plugin.json').version;
  const market = json('.claude-plugin/marketplace.json').plugins;
  const agents = json('.agents/plugins/marketplace.json').plugins;
  const norm = (p) => path.posix.join(p, '.');
  for (const r of pluginRoots) {
    const claude = json(`${r}/.claude-plugin/plugin.json`);
    const codex = json(`${r}/.codex-plugin/plugin.json`);
    const m = market.find((e) => e.name === claude.name);
    const a = agents.find((e) => e.name === claude.name);
    assert.ok(m && a, `${claude.name} 没在市场里登记`);
    assert.equal(norm(m.source), norm(`./${r}`));
    assert.equal(norm(a.source.path), norm(`./${r}`));
    for (const v of [claude.version, codex.version, m.version]) assert.equal(v, version, claude.name);
    assert.equal(codex.name, claude.name);
    assert.ok(fs.existsSync(path.join(root, r, codex.skills)));
    // 扩展包离开核心规范没法用，要让 Claude Code 一起装上 knifelfskill。
    if (r !== '.') assert.deepEqual(claude.dependencies, ['knifelfskill'], `${claude.name} 没声明依赖`);
  }
  assert.equal(market.length, pluginRoots.length, '市场里有多余的条目');
  assert.equal(agents.length, pluginRoots.length, 'Codex 市场里有多余的条目');
});

// ---------- ks-locate 的本地代码图谱 ----------
const ksgraph = path.join(root, 'skills', 'ks-locate', 'ksgraph.js');
const { parse } = require(ksgraph);

test('ksgraph 按语言抽出符号、所属和行范围', () => {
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

test('ksgraph 在 git 仓库里查定义、引用、文字和影响面，增量更新且索引不进 git', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksgraph-'));
  const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  const git = (...a) => execFileSync('git', a, { cwd: dir, encoding: 'utf8' });
  const ks = (...a) => execFileSync(process.execPath, [ksgraph, ...a], { cwd: dir, encoding: 'utf8' });
  git('init', '-q');
  write('src/repo.kt', 'class Repo {\n  fun load(id: String): String {\n    if (id.isEmpty()) error("Missing id")\n    return id\n  }\n}\n');
  write('src/vm.kt', 'class Vm(private val repo: Repo) {\n  fun show(id: String) = repo.load(id)\n}\n');
  write('src/page.kt', 'fun page(vm: Vm) {\n  vm.show("1")\n}\n');
  assert.match(ks('status'), /3 个文件，5 个符号/);

  const out = ks('explore', 'Repo.load');
  assert.match(out, /## fun Repo\.load {2}src\/repo\.kt:2-5/);
  assert.match(out, /2: fun show\(id: String\) = repo\.load\(id\) {4}〔在 Vm\.show〕/);
  assert.match(out, /第 1 层（1）：Vm\.show\n {2}第 2 层（1）：page/);
  assert.match(ks('explore', '"Missing id"'), /3: if \(id\.isEmpty\(\)\) error\("Missing id"\) {4}〔在 Repo\.load〕/);
  assert.match(ks('callees', 'show'), /fun {7}Repo\.load/);
  assert.match(ks('find', 'repo load'), /^ {2}fun {7}Repo\.load/);

  write('src/page.kt', 'fun page(vm: Vm) {\n  vm.show("1")\n}\nfun other() {}\n');
  fs.rmSync(path.join(dir, 'src/vm.kt'));
  assert.match(ks('status'), /2 个文件，4 个符号，本次更新 2 个文件/);
  assert.equal(git('status', '--porcelain', '--untracked-files=all').includes('.ksgraph'), false);
});

// ---------- 完成拦截 ----------
test('完成拦截：改了代码之后没跑测试或构建才拦，只拦一次', () => {
  const B = 'block';
  const turn = (prompt = '改一下') => ['UserPromptSubmit', { prompt }];
  const edit = (file_path, tool_name = 'Edit') => ['PostToolUse', { tool_name, tool_input: { file_path } }];
  const bash = (command) => ['PostToolUse', { tool_name: 'Bash', tool_input: { command } }];
  const patch = (f) => ['PostToolUse', { tool_name: 'apply_patch', tool_input: { command: `*** Begin Patch\n*** Update File: ${f}\n@@\n-a\n+b\n*** End Patch` } }];
  const cases = [
    ['什么都没改', [turn(), bash('ls')], ''],
    ['改了代码没跑', [turn(), edit('src/a.kt')], B],
    ['改完跑了测试', [turn(), edit('src/a.kt'), bash('cd app && ./gradlew testDebugUnitTest --offline')], ''],
    ['先跑测试后又改', [turn(), bash('npm test'), edit('src/a.ts', 'Write')], B],
    ['只改文档', [turn(), edit('README.md'), edit('docs/x.mdx')], ''],
    ['cat 构建文件不算验证', [turn(), edit('a.py'), bash('cat build.gradle | head')], B],
    ['带环境变量和 timeout 的命令', [turn(), edit('a.go'), bash('CI=1 timeout 300 go test ./...')], ''],
    ['Codex 的 apply_patch', [turn(), patch('lib/x.rs')], B],
    ['Codex 跑 cargo', [turn(), patch('lib/x.rs'), bash('cargo test -q')], ''],
    ['已经被拦过一次', [turn(), edit('a.kt'), ['Stop', { stop_hook_active: true }]], ''],
    ['上一轮的改动不算', [turn(), edit('a.kt'), turn('下一个问题')], ''],
    ['ultracode 关键词：工作流自己验证', [turn('ultracode 重构登录'), edit('a.kt')], ''],
    ['/ks-init 记录的自定义命令算验证', [turn(), edit('a.kt'), bash('./tools/check.sh --fast')], '', '| 测试 | `./tools/check.sh` | |'],
  ];
  for (const [label, events, want, row, env = {}] of [...cases,
    ['关掉拦截', [turn(), edit('a.kt')], '', undefined, { KNIFELFSKILL_GATE: 'off' }],
    ['强度 off', [turn(), edit('a.kt')], '', undefined, { KNIFELFSKILL_LEVEL: 'off' }]]) {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksgate-'));
    if (row) fs.writeFileSync(path.join(dir, 'AGENTS.md'), `# 项目\n\n${START}\n| 用途 | 命令 | 说明 |\n|---|---|---|\n${row}\n${END}\n`);
    let res = '';
    for (const [event, body] of [...events, ...(events.at(-1)[0] === 'Stop' ? [] : [['Stop', {}]])]) {
      res = runHook({ dir, env, event, stdin: JSON.stringify({ hook_event_name: event, session_id: 's/1', cwd: dir, ...body }) });
    }
    assert.equal(res.decision || '', want, label);
    if (want) assert.match(res.reason, /completion gate.*iron law 3/, label);
  }
});

test('完成拦截提示里带上 /ks-init 记录的测试命令', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksgate-'));
  fs.writeFileSync(path.join(dir, 'CLAUDE.md'), `${START}\n| 测试 | \`./gradlew testDebugUnitTest\` | |\n${END}\n`);
  const run = (event, body = {}) => runHook({ dir, event, stdin: JSON.stringify({ hook_event_name: event, session_id: 'x', cwd: dir, ...body }) });
  run('UserPromptSubmit', { prompt: 'x' });
  run('PostToolUse', { tool_name: 'Edit', tool_input: { file_path: path.join(dir, 'app/src/A.kt') } });
  assert.match(run('Stop').reason, /edited app\/src\/A\.kt .*`\.\/gradlew testDebugUnitTest`/);
});

// ---------- ks-init ----------
const ksinit = require(path.join(root, 'skills', 'ks-init', 'ksinit.js'));
const { START, END } = ksinit;

test('ksinit 按项目类型找出构建、测试、Lint 命令和模块', () => {
  const T = (files) => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksinit-'));
    for (const [f, text] of Object.entries(files)) { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), text); }
    const info = ksinit.detect(dir);
    return [info.commands.map((c) => `${c.purpose}=${c.cmd}`), info.modules.map(([m, d]) => `${m}:${d}`)];
  };
  const app = 'plugins { id("com.android.application") }\nandroid { buildFeatures { compose = true } }';
  const cases = [
    ['Android 单变体多模块', {
      gradlew: '', 'settings.gradle.kts': 'include(":app")\ninclude(":core:data", ":core:model")',
      'app/build.gradle.kts': app, 'core/data/build.gradle.kts': 'plugins { alias(libs.plugins.android.library) }',
      'core/model/build.gradle.kts': 'plugins { kotlin("jvm") }', 'gradle/libs.versions.toml': 'detekt = { id = "io.gitlab.arturbosch.detekt" }',
    }, [['构建=./gradlew :app:assembleDebug', '测试=./gradlew testDebugUnitTest :core:model:test', 'Lint=./gradlew lintDebug detekt', '运行=./gradlew :app:installDebug', '设备测试=./gradlew connectedDebugAndroidTest'],
      [':app:Android 应用', ':core:data:Android 库', ':core:model:JVM 库']]],
    ['Android 多 flavor，CI 里有测试命令，build-logic 不当独立项目', {
      gradlew: '', 'settings.gradle': "pluginManagement { includeBuild('build-logic') }\ninclude ':app'", 'app/build.gradle': app,
      'build-logic/convention/build.gradle.kts': 'plugins { `kotlin-dsl` }', 'build-logic/convention/src/main/kotlin/a/b/c/d/Flavor.kt': 'productFlavors { }',
      '.github/workflows/ci.yml': 'steps:\n  - run: |\n      echo hi\n  - run: ./gradlew testDemoDebug\n',
    }, [['构建=./gradlew :app:assembleDebug', '测试=./gradlew testDemoDebug', 'Lint=./gradlew lint', '运行=./gradlew :app:installDebug', '设备测试=./gradlew connectedCheck'], [':app:Android 应用']]],
    ['Node：pnpm、没有 test 脚本时按依赖推断、workspaces', {
      'pnpm-lock.yaml': '', 'tsconfig.json': '{}', 'pnpm-workspace.yaml': 'packages:\n  - "packages/*"\n', 'packages/ui/package.json': '{"name":"@x/ui"}',
      'package.json': JSON.stringify({ scripts: { build: 'vite build', dev: 'vite', test: 'echo "Error: no test specified" && exit 1' }, devDependencies: { vitest: '1', typescript: '5' } }),
    }, [['构建=pnpm build', '测试=pnpm exec vitest run', '类型检查=pnpm exec tsc --noEmit', '运行=pnpm dev'], ['packages/ui:@x/ui']]],
    ['Makefile 优先，子目录前端加 cd 前缀', {
      'go.mod': 'module x', Makefile: 'build:\n\tgo build\ntest:\n\tgo test ./...\nGO := go\n', 'web/package.json': JSON.stringify({ scripts: { test: 'vitest', build: 'vite build' } }),
    }, [['构建=make build', '构建=cd web && npm run build', '测试=make test', '测试=cd web && npm test', 'Lint=go vet ./...'], ['web/:Node（npm）']]],
    ['Python uv', { 'pyproject.toml': '[tool.ruff]\n[tool.pytest.ini_options]\n', 'uv.lock': '' }, [['测试=uv run pytest', 'Lint=uv run ruff check .'], []]],
    ['什么都没有时用 CI 里的测试命令', { '.github/workflows/t.yml': '- run: node --test\n' }, [['测试=node --test'], []]],
  ];
  for (const [label, files, want] of cases) assert.deepEqual(T(files), want, label);
});

test('ksinit 只替换标记之间的内容，用户自己写的不动；记录能读回', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksinit-'));
  const f = path.join(dir, 'AGENTS.md');
  fs.writeFileSync(f, '# 我的规则\n\n不要动这里');
  fs.writeFileSync(path.join(dir, 'CLAUDE.md'), '@AGENTS.md\n');
  fs.writeFileSync(path.join(dir, 'go.mod'), 'module x');
  assert.deepEqual(ksinit.targets(dir).map((t) => path.basename(t)), ['AGENTS.md'], 'CLAUDE.md 只是引用 AGENTS.md 时只写 AGENTS.md');
  ksinit.write(f, ksinit.render(ksinit.detect(dir)));
  fs.appendFileSync(f, '\n跑测试前先起数据库\n');
  ksinit.write(f, ksinit.render(ksinit.detect(dir)));
  const text = fs.readFileSync(f, 'utf8');
  assert.ok(text.startsWith('# 我的规则\n\n不要动这里\n\n<!-- knifelfskill:init'));
  assert.ok(text.endsWith(`${END}\n\n跑测试前先起数据库\n`));
  assert.equal(text.split(START).length, 2, '重跑不该多出第二段');
  assert.deepEqual(ksinit.recorded(dir).map((c) => `${c.purpose}=${c.cmd}`), ['构建=go build ./...', '测试=go test ./...', 'Lint=go vet ./...']);
  assert.equal(ksinit.targets(fs.mkdtempSync(path.join(os.tmpdir(), 'ksinit-'))).length, 0, '两个文件都没有时要用 --target 指定');
});

// ---------- ks-ui 的界面扫描 ----------
const ksuiPath = path.join(root, 'plugins', 'ks-ui', 'skills', 'ks-ui-review', 'ksui.js');
const ksui = require(ksuiPath);

test('ksui 对比度和紫色判断', () => {
  assert.equal(ksui.contrast('9ca3af', 'ffffff'), 2.54);
  assert.equal(ksui.contrast('000000', 'ffffff'), 21);
  assert.equal(ksui.parseColor('0xFF6650A4', true), '6650a4');
  assert.equal(ksui.parseColor('#6366f180'), '6366f1');
  assert.deepEqual(['6366f1', '7c3aed', 'a855f7', '8b418f', '3b82f6', 'ec4899', '0ea5e9'].map(ksui.isPurple), [true, true, true, true, false, false, false]);
});

test('ksui 按平台抓 AI 痕迹和硬伤，干净的写法不报', () => {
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
  // ksui-ignore 压掉一行
  assert.deepEqual(ids('a.tsx', '{/* ksui-ignore */}\n<p className="bg-purple-600">x</p>'), []);
});

test('ksui 命令行：扫目录时跳过测试目录，--fail-on 决定退出码', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'ksui-'));
  const write = (f, s) => { fs.mkdirSync(path.dirname(path.join(dir, f)), { recursive: true }); fs.writeFileSync(path.join(dir, f), s); };
  write('src/App.tsx', '<button className="bg-gradient-to-r from-violet-500 to-blue-500">Go</button>');
  write('src/__tests__/App.test.tsx', '<p>🚀</p>');
  const run = (...a) => { try { return [0, execFileSync(process.execPath, [ksuiPath, ...a], { cwd: dir, encoding: 'utf8' })]; } catch (e) { return [e.status, e.stdout]; } };
  const [code, out] = run('scan', '.');
  assert.equal(code, 0);
  assert.match(out, /ksui 扫描：1 个文件，1 条（P0 严重 0 · P1 高 1/);
  assert.match(out, /src\/App\.tsx\n +1 {2}P1 ai-purple-gradient/);
  assert.equal(run('scan', '.', '--fail-on', 'P1')[0], 1);
  assert.equal(run('scan', '.', '--fail-on', 'P0')[0], 0);
  assert.match(run('contrast', 'gray-400', 'white')[1], /2\.54:1：正文不达标/);
});

// ---------- omp 的 hook 模块（omp 把 hooks/post 下的模块当 omp 原生 hook 加载） ----------
test('omp hook：改了代码没验证时发消息让助手接着干，每条用户消息只拦一次', async () => {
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
  assert.equal(a.sent.length, 0, '默认 full 强度不发提示，规范已在系统提示里');
  a.fire('before_agent_start', { prompt: '修 bug' });
  a.fire('tool_result', { toolName: 'write', input: { path: 'src/a.js', content: 'x' } });
  a.fire('agent_end');
  assert.equal(gates(a.sent).length, 1);
  assert.deepEqual(gates(a.sent)[0][1], { triggerTurn: true });
  a.fire('before_agent_start', { prompt: gates(a.sent)[0][0].content }); // 拦截消息触发的那一轮
  a.fire('tool_result', { toolName: 'edit', input: { path: 'src/a.js' } }); // 又改了代码，还是没测
  a.fire('agent_end');
  assert.equal(gates(a.sent).length, 1, '被拦过一次后不再拦，不会死循环');
  a.fire('before_agent_start', { prompt: '下一个问题' });
  a.fire('tool_result', { toolName: 'edit', input: { path: 'src/b.js' } });
  a.fire('tool_result', { toolName: 'bash', input: { command: 'npm test' } });
  a.fire('agent_end');
  assert.equal(gates(a.sent).length, 1, '跑了测试就不拦');

  const lite = session({ KNIFELFSKILL_LEVEL: 'lite' });
  lite.fire('session_start');
  assert.match(lite.sent[0][0].content, /KnifelfSkill level: lite/);
  const off = session({ KNIFELFSKILL_LEVEL: 'off' });
  off.fire('session_start');
  off.fire('before_agent_start', { prompt: 'x' });
  off.fire('tool_result', { toolName: 'write', input: { path: 'a.js' } });
  off.fire('agent_end');
  assert.deepEqual(off.sent.map(([m]) => m.customType), ['knifelfskill'], 'off 时只提示停用，不拦');
  // omp 没有 ultracode：同机 Claude Code 的设置和关键词都不该让它让路。
  const u = session({ CLAUDE_CONFIG_DIR: (() => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'ksh-')); fs.writeFileSync(path.join(d, 'settings.json'), '{"ultracode":true}'); return d; })() });
  u.fire('before_agent_start', { prompt: 'ultracode 重构' });
  u.fire('tool_result', { toolName: 'write', input: { path: 'a.js' } });
  u.fire('agent_end');
  assert.equal(gates(u.sent).length, 1);
});
