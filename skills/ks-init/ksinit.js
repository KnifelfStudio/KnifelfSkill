#!/usr/bin/env node
// ksinit：KnifelfSkill 的项目初始化，零依赖，只要 node。
// 扫一遍仓库，找出构建、测试、lint、运行命令和模块结构，写成 CLAUDE.md / AGENTS.md 里的一段带标记的"项目命令"。
// 三个宿主都原生读这两个文件（Claude Code 读 CLAUDE.md，Codex 读 AGENTS.md，omp 两个都读），所以不靠 hook 也能生效；
// 完成拦截 hook 也从这一段读测试和构建命令。只改标记之间的内容，用户自己写的部分不动。
'use strict';
const fs = require('fs');
const path = require('path');

const START = '<!-- knifelfskill:init 开始（/ks-init 生成，重跑会整段覆盖，自己的说明请写在这段外面） -->';
const END = '<!-- knifelfskill:init 结束 -->';
const HEADING = '## 项目命令（KnifelfSkill）';
const PURPOSES = ['构建', '测试', 'Lint', '类型检查', '运行', '设备测试'];
const SKIP = new Set(['node_modules', 'build', 'dist', 'out', 'target', 'vendor', 'Pods', 'DerivedData', '__pycache__', 'venv', '.venv', 'coverage', 'docs']);

const read = (f) => { try { return fs.readFileSync(f, 'utf8'); } catch { return ''; } };
const exists = (f) => fs.existsSync(f);
const json = (f) => { try { return JSON.parse(read(f)); } catch { return null; } };
const dirs = (d) => { try { return fs.readdirSync(d, { withFileTypes: true }).filter((e) => e.isDirectory() && !e.name.startsWith('.') && !SKIP.has(e.name)).map((e) => e.name); } catch { return []; } };
const files = (d) => { try { return fs.readdirSync(d); } catch { return []; } };

// ---------- 各生态的探测：每个返回 { name, commands: {用途: [命令, 备注]}, modules: [[名字, 说明]], notes: [] } 或 null ----------

function gradle(dir) {
  const settings = ['settings.gradle.kts', 'settings.gradle'].map((f) => read(path.join(dir, f))).join('');
  const rootBuild = ['build.gradle.kts', 'build.gradle'].some((f) => exists(path.join(dir, f)));
  if (!settings && !rootBuild) return null;
  const g = exists(path.join(dir, 'gradlew')) ? './gradlew' : 'gradle';
  // include(":app", ":core:data") 和 include ':app', ':feature' 两种写法都认。
  const ids = [...settings.matchAll(/^\s*include\b(.*)$/gm)].flatMap((m) => [...m[1].matchAll(/["'](:?[\w.:-]+)["']/g)].map((x) => (x[1].startsWith(':') ? x[1] : `:${x[1]}`)));
  const buildText = (rel) => ['build.gradle.kts', 'build.gradle'].map((f) => read(path.join(dir, rel, f))).join('\n');
  // 约定插件（build-logic、buildSrc）和版本目录里也可能声明 flavor、detekt 这类东西。
  const logic = [...settings.matchAll(/includeBuild\(?\s*["']([^"']+)["']/g)].map((m) => m[1]).concat(['buildSrc']);
  const scan = (d, depth = 0) => (depth > 12 ? '' : files(d).map((f) => {
    const p = path.join(d, f);
    if (/\.(kts?|gradle|toml)$/.test(f)) return read(p);
    return !SKIP.has(f) && !f.startsWith('.') && fs.statSync(p).isDirectory() ? scan(p, depth + 1) : '';
  }).join('\n'));
  const everything = [buildText('.'), read(path.join(dir, 'gradle', 'libs.versions.toml')), ...logic.map((l) => scan(path.join(dir, l))), ...ids.map((id) => buildText(id.slice(1).replace(/:/g, '/')))].join('\n');

  const kind = (text) => {
    if (/com\.android\.application|android[._-]application/.test(text)) return 'app';
    if (/com\.android\.test|android[._-]test\b/.test(text)) return 'android-test';
    if (/multiplatform/i.test(text)) return 'kmp';
    if (/com\.android\.library|android[._-]library|\bandroid\s*\{|plugins\.[\w.]*android/.test(text)) return 'android';
    if (/kotlin\(\s*["']jvm["']\s*\)|kotlin[._-]jvm|java-library|\bid\(?\s*["']java["']|`java`|\bjvm\b/.test(text)) return 'jvm';
    return '';
  };
  const LABEL = { app: 'Android 应用', android: 'Android 库', 'android-test': 'Android 测试模块', kmp: 'Kotlin 多平台', jvm: 'JVM 库', '': '未识别' };
  const modules = ids.map((id) => [id, kind(buildText(id.slice(1).replace(/:/g, '/')))]);
  if (!ids.length) modules.push([':', kind(buildText('.'))]);
  const isAndroid = modules.some(([, k]) => ['app', 'android', 'android-test'].includes(k)) || /com\.android\./.test(everything);
  const apps = modules.filter(([, k]) => k === 'app').map(([id]) => id);
  const jvm = modules.filter(([, k]) => k === 'jvm').map(([id]) => id);
  const flavors = /productFlavors|flavorDimensions/.test(everything);

  const commands = {}; const notes = [];
  if (isAndroid) {
    const app = apps[0] && apps[0] !== ':' ? `${apps[0]}:` : '';
    commands['构建'] = [`${g} ${app}assembleDebug`, ''];
    commands['测试'] = flavors
      ? [`${g} test`, '有 productFlavors，`test` 会跑所有变体；只跑一个更快：`test<Flavor>DebugUnitTest`，名字用 `' + g + ' :模块:tasks --group verification` 查']
      : [[`${g} testDebugUnitTest`, ...jvm.map((id) => `${id}:test`)].join(' '), ''];
    commands['Lint'] = [`${g} ${flavors ? 'lint' : 'lintDebug'}`, 'Android Lint'];
    commands['运行'] = [`${g} ${app}installDebug`, '需要已连接的模拟器或真机'];
    commands['设备测试'] = [`${g} ${flavors ? 'connectedCheck' : 'connectedDebugAndroidTest'}`, '需要模拟器或真机，耗时长，改了界面或 instrumented 测试时再跑'];
  } else {
    commands['构建'] = [`${g} assemble`, ''];
    commands['测试'] = [`${g} test`, ''];
  }
  // 只认插件 id，免得把 spotless 里配置的 ktlint 当成 ktlint 插件。
  const extra = [[/io\.gitlab\.arturbosch\.detekt|dev\.detekt/, 'detekt'], [/org\.jlleitschuh\.gradle\.ktlint/, 'ktlintCheck'], [/com\.diffplug\.spotless/, 'spotlessCheck'], [/["'`]checkstyle["'`]/, 'checkstyleMain']]
    .filter(([re]) => re.test(everything)).map(([, t]) => t);
  if (extra.length) commands['Lint'] = [[commands['Lint'] ? commands['Lint'][0] : g, ...extra].join(' '), [commands['Lint'] && commands['Lint'][1], '静态检查'].filter(Boolean).join(' + ')];
  if (exists(path.join(dir, 'gradlew.bat'))) notes.push('Windows 上把 `./gradlew` 换成 `gradlew.bat`。');
  if (/composeCompiler|compose\s*=\s*true|buildFeatures[\s\S]{0,80}compose/.test(everything)) notes.push('用了 Jetpack Compose。');
  return { name: isAndroid ? 'Android（Gradle）' : 'Gradle', commands, notes, owns: logic, modules: modules.filter(([id]) => id !== ':').map(([id, k]) => [id, LABEL[k]]) };
}

function node(dir) {
  const pkg = json(path.join(dir, 'package.json'));
  if (!pkg) return null;
  const has = (f) => exists(path.join(dir, f));
  const pm = has('pnpm-lock.yaml') ? 'pnpm' : has('yarn.lock') ? 'yarn' : has('bun.lockb') || has('bun.lock') ? 'bun' : 'npm';
  const run = (s) => (pm === 'npm' ? (s === 'test' ? 'npm test' : `npm run ${s}`) : pm === 'bun' ? `bun run ${s}` : `${pm} ${s}`);
  const exec = { npm: 'npx', pnpm: 'pnpm exec', yarn: 'yarn', bun: 'bunx' }[pm];
  const scripts = pkg.scripts || {};
  const deps = { ...pkg.dependencies, ...pkg.devDependencies };
  const pick = (...names) => names.find((n) => scripts[n] && !/no test specified/.test(scripts[n]));
  const commands = {};
  const set = (purpose, script, fallback) => {
    const s = pick(...script);
    if (s) commands[purpose] = [run(s), ''];
    else if (fallback) commands[purpose] = [fallback, '`package.json` 里没有对应脚本，按依赖推断'];
  };
  set('构建', ['build']);
  set('测试', ['test', 'test:unit', 'tests'], deps.vitest ? `${exec} vitest run` : deps.jest ? `${exec} jest` : deps.mocha ? `${exec} mocha` : null);
  set('Lint', ['lint', 'lint:check'], deps.eslint ? `${exec} eslint .` : deps['@biomejs/biome'] ? `${exec} biome check .` : null);
  set('类型检查', ['typecheck', 'type-check', 'check-types', 'tsc', 'check'], deps.typescript && has('tsconfig.json') ? `${exec} tsc --noEmit` : null);
  set('运行', ['dev', 'start', 'serve']);
  if (!Object.keys(commands).length && !Object.keys(scripts).length) return null;
  const modules = [];
  const ws = Array.isArray(pkg.workspaces) ? pkg.workspaces : (pkg.workspaces && pkg.workspaces.packages) || [...read(path.join(dir, 'pnpm-workspace.yaml')).matchAll(/^\s*-\s*["']?([^"'\n]+)["']?/gm)].map((m) => m[1]);
  for (const glob of ws) {
    const base = glob.replace(/\/\*+$/, '');
    for (const d of glob.endsWith('*') ? dirs(path.join(dir, base)).map((x) => `${base}/${x}`) : [base]) {
      const p = json(path.join(dir, d, 'package.json'));
      if (p) modules.push([d, p.name || '']);
    }
  }
  const fw = ['next', 'nuxt', 'vite', 'react', 'vue', 'svelte', '@angular/core', 'express', 'fastify', 'nestjs', '@nestjs/core'].filter((d) => deps[d]);
  return { name: `Node（${pm}${fw.length ? `，${fw.slice(0, 3).join('、')}` : ''}）`, commands, notes: [], modules };
}

function python(dir) {
  const py = read(path.join(dir, 'pyproject.toml')) + read(path.join(dir, 'setup.cfg')) + read(path.join(dir, 'requirements.txt')) + read(path.join(dir, 'requirements-dev.txt'));
  if (!py && !exists(path.join(dir, 'setup.py'))) return null;
  const pre = exists(path.join(dir, 'uv.lock')) ? 'uv run ' : exists(path.join(dir, 'poetry.lock')) ? 'poetry run ' : exists(path.join(dir, 'pdm.lock')) ? 'pdm run ' : '';
  const commands = {};
  if (/pytest/.test(py) || exists(path.join(dir, 'tests')) || exists(path.join(dir, 'test'))) commands['测试'] = [`${pre}pytest`, ''];
  else if (exists(path.join(dir, 'manage.py'))) commands['测试'] = [`${pre}python manage.py test`, ''];
  if (/ruff/.test(py)) commands['Lint'] = [`${pre}ruff check .`, ''];
  else if (/flake8/.test(py)) commands['Lint'] = [`${pre}flake8`, ''];
  if (/mypy/.test(py)) commands['类型检查'] = [`${pre}mypy .`, ''];
  else if (/pyright/.test(py)) commands['类型检查'] = [`${pre}pyright`, ''];
  return { name: 'Python', commands, notes: [], modules: [] };
}

function simple(dir) {
  const has = (f) => exists(path.join(dir, f));
  if (has('go.mod')) return { name: 'Go', commands: { '构建': ['go build ./...', ''], '测试': ['go test ./...', ''], 'Lint': [has('.golangci.yml') || has('.golangci.yaml') ? 'golangci-lint run' : 'go vet ./...', ''] }, notes: [], modules: [] };
  if (has('Cargo.toml')) {
    const members = (read(path.join(dir, 'Cargo.toml')).match(/members\s*=\s*\[([^\]]*)\]/) || [, ''])[1].match(/"[^"]+"/g) || [];
    return { name: 'Rust', commands: { '构建': ['cargo build', ''], '测试': ['cargo test', ''], 'Lint': ['cargo clippy --all-targets', ''] }, notes: [], modules: members.map((m) => [m.slice(1, -1), 'crate']) };
  }
  const pub = read(path.join(dir, 'pubspec.yaml'));
  if (pub) {
    const t = /sdk:\s*flutter/.test(pub) ? 'flutter' : 'dart';
    return { name: t === 'flutter' ? 'Flutter' : 'Dart', commands: { '测试': [`${t} test`, ''], 'Lint': [`${t} analyze`, ''], ...(t === 'flutter' ? { '运行': ['flutter run', '需要设备或模拟器'] } : {}) }, notes: [], modules: [] };
  }
  if (has('Package.swift')) return { name: 'Swift Package', commands: { '构建': ['swift build', ''], '测试': ['swift test', ''] }, notes: [], modules: [] };
  const xcode = files(dir).find((f) => /\.xcworkspace$/.test(f) && f !== 'project.xcworkspace') || files(dir).find((f) => /\.xcodeproj$/.test(f));
  if (xcode) {
    const flag = xcode.endsWith('.xcworkspace') ? '-workspace' : '-project';
    const schemeDir = path.join(dir, xcode.endsWith('.xcodeproj') ? xcode : xcode.replace(/\.xcworkspace$/, '.xcodeproj'), 'xcshareddata', 'xcschemes');
    const scheme = (files(schemeDir).find((f) => f.endsWith('.xcscheme')) || '<Scheme>.xcscheme').replace(/\.xcscheme$/, '');
    const base = `xcodebuild ${flag} ${xcode} -scheme ${scheme} -destination 'platform=iOS Simulator,name=iPhone 16'`;
    return { name: 'Xcode', commands: { '构建': [`${base} build`, ''], '测试': [`${base} test`, '模拟器名用 `xcrun simctl list devices available` 核对'] }, notes: [], modules: [] };
  }
  if (has('pom.xml')) {
    const m = has('mvnw') ? './mvnw' : 'mvn';
    return { name: 'Maven', commands: { '构建': [`${m} -q package -DskipTests`, ''], '测试': [`${m} -q test`, ''] }, notes: [], modules: [...read(path.join(dir, 'pom.xml')).matchAll(/<module>([^<]+)<\/module>/g)].map((x) => [x[1], 'Maven 模块']) };
  }
  if (files(dir).some((f) => /\.(sln|csproj|fsproj)$/.test(f))) return { name: '.NET', commands: { '构建': ['dotnet build', ''], '测试': ['dotnet test', ''] }, notes: [], modules: [] };
  return null;
}

// Makefile 里团队自己包好的目标优先于各生态的默认命令。
function make(dir) {
  const mk = read(path.join(dir, 'Makefile')) || read(path.join(dir, 'makefile'));
  if (!mk) return null;
  const targets = new Set([...mk.matchAll(/^([\w-]+)\s*:(?!=)/gm)].map((m) => m[1]));
  const commands = {};
  for (const [purpose, names] of [['构建', ['build']], ['测试', ['test', 'tests', 'check']], ['Lint', ['lint', 'vet']], ['运行', ['run', 'dev']]]) {
    const t = names.find((n) => targets.has(n));
    if (t) commands[purpose] = [`make ${t}`, 'Makefile 目标'];
  }
  return Object.keys(commands).length ? { name: 'Makefile', commands, notes: [], modules: [] } : null;
}

const DETECTORS = [make, gradle, node, python, simple];

// 扫根目录，再扫一层子目录（比如 Go 后端加 web/ 前端）。根目录的 Gradle 子模块不当作独立项目。
function detect(root) {
  const found = [];
  const at = (dir, rel) => {
    for (const d of DETECTORS) {
      const r = d(dir);
      if (r && !(rel && d === make)) found.push({ ...r, rel });
    }
  };
  at(root, '');
  const gradleRoot = found.find((f) => f.name.includes('Gradle'));
  // Gradle 子模块和 build-logic 这类 includeBuild 都属于根项目，不当作独立项目。
  const taken = new Set((gradleRoot ? gradleRoot.modules.map(([id]) => id.slice(1).split(':')[0]).concat(gradleRoot.owns) : []));
  for (const d of dirs(root)) if (!taken.has(d) && !exists(path.join(root, d, 'build.gradle.kts')) && !exists(path.join(root, d, 'build.gradle'))) at(path.join(root, d), d);

  // 每个用途：根目录的 Makefile > 根目录生态 > 子目录（加 cd 前缀）。
  const ci = [...new Set(files(path.join(root, '.github', 'workflows')).filter((f) => /\.ya?ml$/.test(f))
    .flatMap((f) => [...read(path.join(root, '.github', 'workflows', f)).matchAll(/^\s*(?:-\s*)?run:[ \t]*([^\s|>].*)$/gm)].map((m) => m[1].trim().replace(/^["']|["']$/g, ''))))];
  // CI 里跑的测试命令是团队实际在用的，比按构建文件推断的准（比如 Android 多 flavor 只跑一个变体）。
  const ciTest = ci.find((c) => /^(\.\/gradlew|gradle)\b.*\btest/i.test(c));
  if (gradleRoot && ciTest && !(found[0].name === 'Makefile' && found[0].commands['测试'])) gradleRoot.commands['测试'] = [ciTest, '取自 CI'];
  if (!found.some((f) => !f.rel && f.commands['测试'])) {
    const t = ci.find((c) => /(^|\s)(node --test|npm (run )?test|pnpm test|yarn test|go test|cargo test|pytest|make test|\.\/gradlew \S*test)/.test(c));
    if (t) found.unshift({ name: 'CI', commands: { '测试': [t, '取自 CI'] }, notes: [], modules: [], rel: '' });
  }

  const commands = [];
  for (const p of PURPOSES) {
    for (const f of found) {
      if (!f.commands[p]) continue;
      if (!f.rel && commands.some((c) => c.purpose === p && !c.rel)) continue;
      const [cmd, note] = f.commands[p];
      commands.push({ purpose: p, cmd: f.rel ? `cd ${f.rel} && ${cmd}` : cmd, note, rel: f.rel, from: f.name });
    }
  }
  const modules = found.flatMap((f) => f.modules.map(([m, d]) => [f.rel ? `${f.rel}/${m}` : m, d]));
  if (!modules.length) for (const d of dirs(root)) modules.push([`${d}/`, (found.find((f) => f.rel === d) || {}).name || '']);
  return { stacks: [...new Set(found.filter((f) => f.name !== 'CI').map((f) => (f.rel ? `${f.name}（${f.rel}/）` : f.name)))], commands, modules: modules.slice(0, 30), ci: ci.slice(0, 8), notes: found.flatMap((f) => f.notes) };
}

function render(info) {
  const lines = [START, HEADING, ''];
  lines.push(`技术栈：${info.stacks.join('、') || '未识别'}。改完代码先跑"测试"，再按需要跑"构建""Lint"，看到输出再说完成。`, '');
  if (info.commands.length) {
    lines.push('| 用途 | 命令 | 说明 |', '|------|------|------|');
    for (const c of info.commands) lines.push(`| ${c.purpose} | \`${c.cmd}\` | ${c.note.replace(/\|/g, '\\|')} |`);
  } else lines.push('没找到构建和测试命令，请在这段外面写明。');
  if (info.modules.length) lines.push('', '模块：', ...info.modules.map(([m, d]) => `- \`${m}\`${d ? ` ${d}` : ''}`));
  if (info.ci.length) lines.push('', 'CI 里跑的命令（核对用）：', ...info.ci.map((c) => `- \`${c}\``));
  if (info.notes.length) lines.push('', ...info.notes.map((n) => `- ${n}`));
  lines.push(END);
  return lines.join('\n');
}

// 从 CLAUDE.md / AGENTS.md 里读回记录的命令，给 hook 和测试用。返回 [{ purpose, cmd }]。
function recorded(root) {
  return ['AGENTS.md', 'CLAUDE.md'].flatMap((f) => {
    const text = read(path.join(root, f));
    const i = text.indexOf(START.slice(0, 22));
    const j = text.indexOf(END);
    if (i < 0 || j < i) return [];
    return [...text.slice(i, j).matchAll(/^\|\s*([^|]+?)\s*\|\s*`([^`]+)`/gm)].map((m) => ({ purpose: m[1], cmd: m[2] }));
  });
}

// 只替换标记之间的内容；没有标记就追加到文件末尾。
function write(file, block) {
  const text = read(file);
  const i = text.indexOf(START.slice(0, 22));
  const j = text.indexOf(END);
  const next = i >= 0 && j > i ? text.slice(0, i) + block + text.slice(j + END.length) : `${text}${text && !text.endsWith('\n') ? '\n' : ''}${text ? '\n' : ''}${block}\n`;
  fs.writeFileSync(file, next);
  return next;
}

// 默认写进已有的 CLAUDE.md 和 AGENTS.md；CLAUDE.md 只是 @AGENTS.md 引用时只写 AGENTS.md。都没有时必须用 --target 指定。
function targets(root, target) {
  if (target) return [path.resolve(root, target)];
  const claude = read(path.join(root, 'CLAUDE.md'));
  const out = [];
  if (exists(path.join(root, 'AGENTS.md'))) out.push(path.join(root, 'AGENTS.md'));
  if (claude && !(out.length && /@AGENTS\.md/.test(claude))) out.push(path.join(root, 'CLAUDE.md'));
  return out;
}

function main(argv) {
  const opt = (name) => { const i = argv.indexOf(name); return i >= 0 ? argv[i + 1] : undefined; };
  const root = path.resolve(opt('--root') || process.cwd());
  const block = render(detect(root));
  if (!argv.includes('--write')) { process.stdout.write(`${block}\n`); return; }
  const list = targets(root, opt('--target'));
  if (!list.length) { process.stderr.write('仓库里没有 CLAUDE.md 也没有 AGENTS.md，用 --target CLAUDE.md 或 --target AGENTS.md 指定写到哪。\n'); process.exitCode = 2; return; }
  for (const f of list) write(f, block);
  process.stdout.write(`已写入：${list.map((f) => path.relative(root, f)).join('、')}\n`);
}

module.exports = { detect, render, recorded, write, targets, START, END };
if (require.main === module) main(process.argv.slice(2));
