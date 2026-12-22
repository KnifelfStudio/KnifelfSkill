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
function runHook({ env = {}, file, user, local, stdin = '', event = 'SessionStart' } = {}) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'knifelfskill-'));
  const write = (f, data) => { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, data); };
  if (file !== undefined) write(path.join(dir, '.knifelfskill'), file);
  if (user) write(path.join(dir, 'home', 'settings.json'), JSON.stringify(user));
  if (local) write(path.join(dir, '.claude', 'settings.local.json'), JSON.stringify(local));
  const { command } = json('hooks/hooks.json').hooks[event][0].hooks[0];
  const script = command.match(/^node -e "(.*)"$/)[1];
  const out = execFileSync(process.execPath, ['-e', script], {
    cwd: dir,
    input: stdin,
    env: { PATH: process.env.PATH, CLAUDE_PLUGIN_ROOT: root, CLAUDE_CONFIG_DIR: path.join(dir, 'home'), ...env },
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
    assert.equal(/检测到 ultracode 设置已开启|ultracode 关键词，本轮/.test(ctx), yields, label);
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
    assert.ok(fm.description && fm.description.length <= 1024, `${dir} description`);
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
