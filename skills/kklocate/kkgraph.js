#!/usr/bin/env node
// kkgraph: KnifelfSkill's local code graph. Zero deps, node only.
// Idea from codegraph (colbymchenry/codegraph, MIT): build a symbol index; one query gives definition, source, callers, callees and impact.
// Rewritten and lighter: regex symbol extraction (no tree-sitter), JSON index (no SQLite),
// refs not stored but found via git grep at query time; incremental sync by mtime/size before each query (no daemon, no watcher).
'use strict';
const fs = require('fs');
const path = require('path');
const { execFileSync } = require('child_process');

// Parser changes (this file's size changes) invalidate old indexes, which then rebuild.
const INDEX_VERSION = `1:${fs.statSync(__filename).size}`;
const DIR = '.kkgraph';
const MAX_BYTES = 1 << 20;
const SKIP_DIRS = new Set(['node_modules', 'build', 'dist', 'out', 'target', 'vendor', 'Pods', 'DerivedData', '__pycache__', 'venv', 'coverage']);

// ---------- Languages and definition rules ----------
const EXT = {};
for (const [lang, exts] of Object.entries({
  kotlin: 'kt kts', java: 'java cs dart', scala: 'scala', c: 'c h cc cpp cxx hpp hh m mm', js: 'js jsx mjs cjs ts tsx mts cts vue svelte',
  go: 'go', rust: 'rs', swift: 'swift', php: 'php', python: 'py', ruby: 'rb', xml: 'xml',
})) for (const e of exts.split(' ')) EXT[`.${e}`] = lang;

const ANN = String.raw`(?:@[\w.]+(?:\([^)]*\))?\s+)*`;
const mods = (words) => String.raw`(?:(?:${words})\s+)*`;
const TYPE_KW = 'class|interface|enum|record|struct|union|trait|object|mixin|extension|namespace|protocol|actor|module|impl|type';
// Each rule: [regex (named groups k and n), fixed kind (optional; defaults to group k)]. First matching rule per line wins.
const RULES = {
  kotlin: [[String.raw`^\s*${mods('public|private|protected|internal')}companion\s+object\b\s*(?<n>\w*)`, 'object'], [String.raw`^\s*${ANN}${mods('public|private|protected|internal|abstract|open|final|override|data|sealed|enum|annotation|inner|value|inline|suspend|operator|infix|tailrec|external|const|lateinit|expect|actual|fun(?=\s+interface)')}(?<k>class|interface|object|fun|val|var|typealias)\s+(?:<[^>]*>\s*)?(?:[\w.?<>]+\.)?(?<n>\w+)`]],
  java: [
    [String.raw`^\s*${ANN}${mods('public|private|protected|internal|static|final|abstract|sealed|partial|readonly|non-sealed|base')}(?<k>class|interface|enum|record|struct|@interface|mixin|extension)\s+(?<n>\w+)`],
    [String.raw`^\s*${ANN}${mods('public|private|protected|internal|static|final|abstract|synchronized|native|override|virtual|async|extern|default|unsafe|new|sealed|external|factory|static')}(?:<[^>]+>\s+)?(?<t>[\w.$]+(?:<[^()]*>)?(?:\[\])*\??)\s+(?<n>\w+)\s*\(`, 'method'],
  ],
  scala: [[String.raw`^\s*${mods('private|protected|override|final|sealed|abstract|implicit|lazy|case|inline')}(?<k>class|object|trait|def|val|var|type|enum)\s+(?<n>\w+)`]],
  c: [
    [String.raw`^\s*(?:typedef\s+)?(?<k>class|struct|union|enum|namespace)\s+(?<n>\w+)`],
    [String.raw`^\s*#\s*define\s+(?<n>\w+)`, 'macro'],
    [String.raw`^\s*${mods('static|inline|extern|virtual|explicit|constexpr|const|unsigned|signed|friend')}(?<t>[\w:<>*&]+[*&]?)\s+[*&]*(?<n>(?:\w+::)*~?\w+)\s*\(`, 'func'],
  ],
  js: [
    [String.raw`^\s*(?:export\s+)?(?:default\s+)?(?:declare\s+)?(?:abstract\s+)?(?:async\s+)?(?<k>function\*?|class|interface|type|enum|namespace)\s+(?<n>[\w$]+)`],
    [String.raw`^\s*(?:export\s+)?(?:const|let|var)\s+(?<n>[\w$]+)\s*(?::[^=]+)?=\s*(?:async\s+)?(?:function\b|(?:<.*?>\s*)?\(|[\w$]+\s*=>)`, 'function'],
    [String.raw`^\s*(?:export\s+)?(?:const|let|var)\s+(?<n>[\w$]+)\s*(?::[^=]+)?=`, 'var'],
    [String.raw`^\s*${mods('public|private|protected|static|readonly|async|override|abstract|get|set')}(?<n>#?[\w$]+)\s*(?:<[^>]*>)?\s*\([^)]*\)\s*(?::\s*[^{=;]+)?\{`, 'method'],
    // `name(` / `name<T>(` directly in a class body is a method; params may span lines.
    [String.raw`^\s*${mods('public|private|protected|static|readonly|async|override|abstract|get|set')}(?<n>#?[\w$]+)\s*(?:<.*>)?\s*\(`, 'method', 'classBody'],
  ],
  go: [
    [String.raw`^func\s+(?:\([^)]*\)\s*)?(?<n>\w+)`, 'func'],
    [String.raw`^\s*type\s+(?<n>\w+)\s+(?<k>struct|interface)?`, 'type'],
    [String.raw`^(?:var|const)\s+(?<n>\w+)`, 'var'],
  ],
  rust: [
    [String.raw`^\s*(?:pub(?:\([^)]*\))?\s+)?${mods('async|const|unsafe|default|extern\s+"[^"]*"')}(?<k>fn|struct|enum|trait|type|mod|union|static|const|macro_rules!)\s+(?<n>\w+)`],
    [String.raw`^\s*(?:unsafe\s+)?impl(?:<[^>]*>)?\s+(?:[\w:<>, ]+\s+for\s+)?(?:[\w]+::)*(?<n>\w+)`, 'impl'],
  ],
  swift: [[String.raw`^\s*${ANN}${mods('public|private|fileprivate|internal|open|package|static|class|final|override|mutating|nonmutating|convenience|required|lazy|weak|unowned|nonisolated|indirect|dynamic|@MainActor')}(?<k>func|class|struct|enum|protocol|extension|actor|typealias|var|let|init)\b\s*(?<n>\w*)`]],
  php: [
    [String.raw`^\s*${mods('abstract|final|readonly')}(?<k>class|interface|trait|enum)\s+(?<n>\w+)`],
    [String.raw`^\s*${mods('public|private|protected|static|abstract|final')}function\s+&?(?<n>\w+)`, 'function'],
  ],
  python: [
    [String.raw`^\s*(?:async\s+)?(?<k>def|class)\s+(?<n>\w+)`],
    [String.raw`^(?<n>[A-Z_][A-Z0-9_]*)\s*(?::[^=]+)?=`, 'const'],
  ],
  ruby: [[String.raw`^\s*(?<k>def|class|module)\s+(?:self\.)?(?<n>[\w:]+[?!=]?)`]],
  xml: [
    [String.raw`<(?:string|color|dimen|style|integer|bool|array|string-array|integer-array|plurals|attr|declare-styleable)\s[^>]*?name="(?<n>[\w.]+)"`, 'res'],
    [String.raw`@\+id/(?<n>\w+)`, 'id'],
    [String.raw`<(?:activity|activity-alias|service|receiver|provider)\s[^>]*?android:name="[\w.$]*?(?<n>\w+)"`, 'component'],
  ],
};
for (const k of Object.keys(RULES)) RULES[k] = RULES[k].map(([re, kind, only]) => [new RegExp(re), kind, only]);

const NOT_A_TYPE = new Set('return new else throw case goto await yield delete typeof sizeof using import package if for while switch catch do'.split(' '));
const NOT_A_NAME = new Set('if for while switch catch return function do else with new typeof sizeof super this constructor'.split(' '));
const MEMBER_ONLY = new Set(['val', 'var', 'let', 'const', 'prop', 'res', 'id', 'macro']); // no body of its own
const FUNC_KINDS = new Set(['fun', 'func', 'function', 'function*', 'method', 'def', 'init', 'fn']);
const INDENT_LANGS = new Set(['python', 'ruby']);
const QUOTE_IS_STRING = new Set(['js', 'python', 'ruby', 'php']); // elsewhere single quotes are char literals only (plus Rust lifetimes 'a)

// Strip strings and comments, keep structure, for brace counting. state tracks multi-line block comments and triple quotes.
function strip(line, lang, state) {
  if (lang === 'xml') return line; // XML names are all in quotes; keep as is
  let out = '';
  const hash = lang === 'python' || lang === 'ruby';
  for (let i = 0; i < line.length; i++) {
    if (state.block) {
      const end = line.indexOf(state.block, i);
      if (end < 0) return out;
      i = end + state.block.length - 1; state.block = null; continue;
    }
    const c = line[i], two = line.substr(i, 2), three = line.substr(i, 3);
    if (hash ? c === '#' : two === '//') return out;
    if (!hash && two === '/*') { state.block = '*/'; i++; continue; }
    if (lang === 'python' && (three === '"""' || three === "'''")) { state.block = three; i += 2; continue; }
    if (c === "'" && !QUOTE_IS_STRING.has(lang)) {
      const ch = /^'(?:\\[^']{1,9}|[^'\\])'/.exec(line.slice(i));
      if (ch) { out += "''"; i += ch[0].length - 1; }
      else out += c;
      continue;
    }
    if (c === '"' || c === "'" || c === '`') {
      let j = i + 1;
      while (j < line.length && line[j] !== c) j += line[j] === '\\' ? 2 : 1;
      if (j < line.length) { out += c + c; i = j; continue; } // quote unclosed on the same line (Rust lifetime etc.) is a plain char
    }
    out += c;
  }
  return out;
}

function parse(text, lang) {
  const rules = RULES[lang];
  const lines = text.split('\n');
  const syms = []; // [name, kind, line, end, parentIndex]
  const state = {};
  const open = []; // symbols whose body we're inside {i, depth}
  let depth = 0, parens = 0, pending = -1, pendingAge = 0;
  const indents = [];
  const parent = () => (pending >= 0 ? pending : open.length ? open[open.length - 1].i : -1);
  for (let ln = 0; ln < lines.length; ln++) {
    const code = strip(lines[ln], lang, state);
    if (INDENT_LANGS.has(lang)) indents.push(code.trim() ? code.search(/\S/) : -1);
    const top = open[open.length - 1];
    const inClassBody = pending < 0 && top && top.depth === depth && /^(class|interface|object|struct)$/.test(syms[top.i][1]);
    for (const [re, fixed, only] of rules) {
      if (only === 'classBody' && !inClassBody) continue;
      const m = re.exec(code);
      if (!m) continue;
      const { n, k, t } = m.groups;
      let kind = fixed || k || 'symbol';
      if (t && NOT_A_TYPE.has(t)) break;
      if (kind === 'method' && t && /^(public|private|protected|internal|static)$/.test(t)) kind = 'ctor';
      const name = n || { init: 'init', object: 'Companion' }[kind] || '';
      if (!name || NOT_A_NAME.has(name)) break;
      const p = INDENT_LANGS.has(lang) ? -1 : parent();
      // Locals inside function bodies are not symbols.
      if (MEMBER_ONLY.has(kind) && p >= 0 && FUNC_KINDS.has(syms[p][1])) break;
      if (lang === 'js' && kind === 'var' && p >= 0) break;
      syms.push([name, kind, ln + 1, ln + 1, p]);
      if (!MEMBER_ONLY.has(kind) && lang !== 'xml') { pending = syms.length - 1; pendingAge = 0; }
      break;
    }
    if (INDENT_LANGS.has(lang) || lang === 'xml') continue;
    let took = false, reopen = -1;
    for (const c of code) {
      if (c === '(') parens++;
      else if (c === ')') parens = Math.max(0, parens - 1);
      else if (c === '{') {
        depth++;
        // Blocks reopened on the same line (`} catch {`, `} else {`) still belong to the symbol just closed.
        // { inside a param list is destructuring or a type, not a body.
        const i = pending >= 0 ? pending : reopen;
        if (i >= 0 && parens === 0) { open.push({ i, depth }); pending = reopen = -1; took = true; }
      } else if (c === '}') {
        if (open.length && open[open.length - 1].depth === depth) { reopen = open.pop().i; syms[reopen][3] = ln + 1; }
        depth = Math.max(0, depth - 1);
        if (parens === 0) pending = -1;
      } else if (c === ';' && parens === 0) pending = reopen = -1;
    }
    // No { on the definition line or the next one (paren continuations excluded) means no body;
    // one-line expression bodies like `fun x() = expr` end on that line.
    if (pending >= 0 && !took && parens === 0) {
      if (++pendingAge > 1 || (syms[pending][2] === ln + 1 && /=[^=>]*\S/.test(code) && !/[=({,:]\s*$/.test(code))) pending = -1;
    }
  }
  if (INDENT_LANGS.has(lang)) {
    const stack = [];
    for (let i = 0; i < syms.length; i++) {
      const s = syms[i], ind = indents[s[2] - 1];
      while (stack.length && indents[syms[stack[stack.length - 1]][2] - 1] >= ind) stack.pop();
      s[4] = stack.length ? stack[stack.length - 1] : -1;
      let end = s[2];
      for (let l = s[2]; l < indents.length; l++) {
        if (indents[l] < 0) continue;
        if (indents[l] <= ind) { if (lang === 'ruby' && /^\s*end\b/.test(lines[l])) end = l + 1; break; }
        end = l + 1;
      }
      s[3] = end;
      stack.push(i);
    }
  }
  return syms;
}

// ---------- Index and incremental sync ----------
function git(root, args, opts = {}) {
  return execFileSync('git', ['-C', root, ...args], { encoding: 'utf8', maxBuffer: 256 << 20, stdio: ['ignore', 'pipe', 'ignore'], ...opts });
}

function findRoot(start) {
  try { return git(start, ['rev-parse', '--show-toplevel']).trim(); } catch { return path.resolve(start); }
}

function listFiles(root) {
  try {
    return git(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard'])
      .split('\0').filter((f) => f && EXT[path.extname(f).toLowerCase()] && !f.startsWith(`${DIR}/`));
  } catch {
    const out = [];
    const walk = (dir) => {
      for (const e of fs.readdirSync(path.join(root, dir), { withFileTypes: true })) {
        const rel = dir ? `${dir}/${e.name}` : e.name;
        if (e.isDirectory()) { if (!e.name.startsWith('.') && !SKIP_DIRS.has(e.name)) walk(rel); } else if (EXT[path.extname(e.name).toLowerCase()]) out.push(rel);
      }
    };
    walk('');
    return out;
  }
}

function load(root, { rebuild = false } = {}) {
  const dir = path.join(root, DIR), file = path.join(dir, 'index.json');
  try { if (!fs.existsSync(dir)) fs.renameSync(path.join(root, '.ksgraph'), dir); } catch { /* no index from before 0.11.0 */ }
  let idx = { version: INDEX_VERSION, files: {} };
  if (!rebuild) {
    try { const old = JSON.parse(fs.readFileSync(file, 'utf8')); if (old.version === INDEX_VERSION) idx = old; } catch { /* missing or corrupt index: rebuild */ }
  }
  const seen = new Set();
  let changed = 0;
  for (const rel of listFiles(root)) {
    let st;
    try { st = fs.statSync(path.join(root, rel)); } catch { continue; }
    if (!st.isFile() || st.size > MAX_BYTES) continue;
    seen.add(rel);
    const old = idx.files[rel];
    if (old && old.m === st.mtimeMs && old.s === st.size) continue;
    const text = fs.readFileSync(path.join(root, rel), 'utf8');
    const lang = EXT[path.extname(rel).toLowerCase()];
    // Skip minified single-line files; no readable structure.
    const syms = /\n/.test(text.slice(0, 5000)) || text.length < 5000 ? parse(text, lang) : [];
    idx.files[rel] = { m: st.mtimeMs, s: st.size, l: lang, y: syms };
    changed++;
  }
  for (const rel of Object.keys(idx.files)) if (!seen.has(rel)) { delete idx.files[rel]; changed++; }
  if (changed) {
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, '.gitignore'), '*\n'); // index never enters the user's git
    const tmp = `${file}.${process.pid}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(idx));
    fs.renameSync(tmp, file);
  }
  return { root, idx, changed, ...flatten(idx) };
}

function flatten(idx) {
  const all = [], byName = new Map(), byFile = new Map();
  for (const [file, f] of Object.entries(idx.files)) {
    const base = all.length;
    for (const [name, kind, line, end, p] of f.y) {
      const s = { name, kind, file, line, end, parent: p >= 0 ? base + p : -1 };
      all.push(s);
      if (!byName.has(name)) byName.set(name, []);
      byName.get(name).push(s);
      if (!byFile.has(file)) byFile.set(file, []);
      byFile.get(file).push(s);
    }
  }
  return { all, byName, byFile };
}

// ---------- Queries ----------
const words = (s) => s.replace(/([a-z0-9])([A-Z])/g, '$1 $2').toLowerCase().split(/[^a-z0-9\u4e00-\u9fff]+/).filter(Boolean);
const loc = (s) => (s.end > s.line ? `${s.file}:${s.line}-${s.end}` : `${s.file}:${s.line}`);
const qualified = (g, s) => (s.parent >= 0 ? `${g.all[s.parent].name}.${s.name}` : s.name);
const readLines = (g, file) => { try { return fs.readFileSync(path.join(g.root, file), 'utf8').split('\n'); } catch { return []; } };
const signature = (g, s) => (readLines(g, s.file)[s.line - 1] || '').trim().slice(0, 160);

function enclosing(g, file, line) {
  let best = null;
  for (const s of g.byFile.get(file) || []) if (s.line <= line && s.end >= line && !MEMBER_ONLY.has(s.kind) && (!best || s.end - s.line < best.end - best.line)) best = s;
  return best;
}

function rank(g, query) {
  const q = query.replace(/^.*[.#:]/, ''), terms = words(query);
  const scored = [];
  for (const s of g.all) {
    let sc = 0;
    if (s.name === q) sc = 100;
    else if (s.name.toLowerCase() === q.toLowerCase()) sc = 90;
    else if (q.length > 2 && s.name.toLowerCase().startsWith(q.toLowerCase())) sc = 60;
    else if (q.length > 2 && s.name.toLowerCase().includes(q.toLowerCase())) sc = 40;
    const parts = words(s.name), up = s.parent >= 0 ? words(g.all[s.parent].name) : [], fp = s.file.toLowerCase();
    for (const t of terms) {
      if (parts.includes(t)) sc += 15; else if (parts.some((p) => p.startsWith(t))) sc += 8; else if (up.includes(t)) sc += 10;
      if (fp.includes(t)) sc += 4;
    }
    if (/[.#:]/.test(query) && s.parent >= 0 && query.startsWith(`${g.all[s.parent].name}`)) sc += 30;
    if (sc < (terms.length > 1 ? 15 * terms.length - 7 : 1)) continue; // with several terms, most must match
    if (!MEMBER_ONLY.has(s.kind)) sc += 3;
    if (TEST_PATH.test(s.file)) sc -= 5;
    scored.push([sc, s]);
  }
  return scored.sort((a, b) => b[0] - a[0] || a[1].file.length - b[1].file.length);
}

// Refs on demand: git grep whole word, map to the enclosing symbol. Outside git, scan indexed files.
function grep(g, needles, { word = true, ignoreCase = false } = {}) {
  needles = [].concat(needles);
  if (!needles.length) return [];
  let out;
  try {
    out = git(g.root, ['grep', '-n', '-I', '--untracked', '--no-color', ...(word ? ['-w'] : []), ...(ignoreCase ? ['-i'] : []), '-F',
      ...needles.flatMap((n) => ['-e', n]), '--', '.', `:!${DIR}`]);
  } catch (e) {
    if (e.status === 1) return [];
    const alt = needles.map((n) => n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|');
    const re = new RegExp(word ? `(?<![\\w$])(?:${alt})(?![\\w$])` : alt, ignoreCase ? 'i' : '');
    out = '';
    for (const file of Object.keys(g.idx.files)) readLines(g, file).forEach((t, i) => { if (re.test(t)) out += `${file}:${i + 1}:${t}\n`; });
  }
  return out.split('\n').filter(Boolean).map((l) => {
    const m = l.match(/^(.*?):(\d+):(.*)$/);
    return m && { file: m[1], line: +m[2], text: m[3].trim().slice(0, 160) };
  }).filter(Boolean);
}

// One git grep for several names; hit lines that aren't the definition itself count as refs.
function refs(g, names) {
  names = [].concat(names);
  const defs = new Set(names.flatMap((n) => (g.byName.get(n) || []).map((s) => `${s.file}:${s.line}`)));
  return grep(g, names).filter((h) => !defs.has(`${h.file}:${h.line}`)).map((h) => ({ ...h, in: enclosing(g, h.file, h.line) }));
}

const TEST_PATH = /(^|\/)(test|tests|__tests__|androidTest|testFixtures|[\w-]*-test)\/|(Test|Tests|Spec)\.\w+$|\.(test|spec)\.|_test\.|(^|\/)Fake/;

// Pick the likeliest of same-named defs: parent matching Foo in `Foo.bar` / `foo.bar` first, then same file, then non-test code.
function resolve(g, name, qual, from) {
  const defs = (g.byName.get(name) || []).filter((d) => !MEMBER_ONLY.has(d.kind) && !(d.file === from.file && d.line > from.line && d.end <= from.end));
  const score = (d) => (qual && d.parent >= 0 && g.all[d.parent].name.toLowerCase() === qual.toLowerCase() ? 10 : 0)
    + (d.file === from.file ? 5 : 0) + (TEST_PATH.test(d.file) ? 0 : 2);
  return defs.sort((a, b) => score(b) - score(a))[0];
}

function callees(g, s) {
  const lines = readLines(g, s.file).slice(s.line - 1, s.end), state = {}; // include the def line: param types and expression bodies count
  const lang = g.idx.files[s.file].l, seen = new Set(), out = [];
  for (const l of lines) {
    for (const [, qual, id] of strip(l, lang, state).matchAll(/(?:([A-Za-z_$][\w$]*)\s*(?:\?\.|\.|::|->))?([A-Za-z_$][\w$]*)/g)) {
      if (seen.has(id) || id === s.name) continue;
      const d = resolve(g, id, qual, s);
      if (d) { seen.add(id); out.push(d); }
    }
  }
  return out;
}

function impact(g, name, depth = 2, cap = 40) {
  const levels = [], done = new Set([name]);
  let frontier = [name];
  for (let d = 0; d < depth && frontier.length; d++) {
    const next = new Map();
    for (const r of refs(g, frontier)) if (r.in && !done.has(r.in.name)) next.set(`${r.in.name}@${r.in.file}`, r.in);
    // Tests aren't called by others; common names like setup/Factory only add noise. Don't expand either.
    // Production code first, tests last.
    const level = [...next.values()].sort((a, b) => TEST_PATH.test(a.file) - TEST_PATH.test(b.file)).slice(0, cap);
    level.forEach((s) => done.add(s.name));
    levels.push(level);
    // Nested types (Foo.Factory) are usually referenced via the outer name, already counted; don't expand.
    frontier = level.filter((s) => !TEST_PATH.test(s.file) && g.byName.get(s.name).length <= 3
      && (s.parent < 0 || FUNC_KINDS.has(s.kind))).map((s) => s.name);
  }
  return levels;
}

// ---------- Output ----------
function printRefs(g, hits, limit, out) {
  if (!hits.length) return out.push('  (none found)');
  const byFile = new Map();
  for (const h of hits) { if (!byFile.has(h.file)) byFile.set(h.file, []); byFile.get(h.file).push(h); }
  let n = 0;
  for (const [file, hs] of byFile) {
    if (n >= limit) { out.push(`  ... ${hits.length - n} more`); break; }
    out.push(`  ${file}`);
    for (const h of hs) { if (n++ >= limit) break; out.push(`    ${h.line}: ${h.text}${h.in ? `    (in ${qualified(g, h.in)})` : ''}`); }
  }
}

function printSource(g, s, max, out) {
  const lines = readLines(g, s.file), last = Math.min(s.end, s.line + max - 1);
  for (let i = s.line; i <= last; i++) out.push(`${String(i).padStart(5)}  ${lines[i - 1] ?? ''}`);
  if (last < s.end) out.push(`  ... ${s.end - last} more lines; Read ${s.file} lines ${last + 1}-${s.end}`);
}

const listLine = (g, s) => `  ${s.kind.padEnd(9)} ${qualified(g, s).padEnd(36)} ${loc(s)}`;

function explore(g, query, { limit = 30 } = {}) {
  const out = [];
  const isText = /^["'].*["']$/.test(query) || /[\s\u4e00-\u9fff]/.test(query.trim()) || /[^\w$.#:]/.test(query);
  const text = query.replace(/^["'](.*)["']$/, '$1');
  if (isText) {
    const hits = grep(g, text, { word: false, ignoreCase: true }).map((h) => ({ ...h, in: enclosing(g, h.file, h.line) }));
    out.push(`## Text "${text}": ${hits.length} hits`);
    printRefs(g, hits, limit, out);
  }
  const ranked = rank(g, isText ? text : query).map(([, s]) => s);
  // For a qualified name like `Foo.bar`, prefer bar inside Foo.
  const [, qual, bare] = query.match(/^(?:.*?([\w$]+)[.#:]+)?([\w$]+)$/) || [];
  let exact = ranked.filter((s) => s.name === bare || s.name.toLowerCase() === query.toLowerCase());
  const inQual = exact.filter((s) => s.parent >= 0 && g.all[s.parent].name === qual);
  if (qual && inQual.length) exact = inQual;
  if (!isText && exact.length && exact.length <= 3) {
    for (const s of exact) {
      out.push(`## ${s.kind} ${qualified(g, s)}  ${loc(s)}`);
      printSource(g, s, exact.length === 1 ? 80 : 30, out);
    }
    const name = exact[0].name;
    const r = refs(g, name);
    out.push(`## References to ${name} (${r.length})`);
    printRefs(g, r, limit, out);
    if (!MEMBER_ONLY.has(exact[0].kind)) {
      const c = callees(g, exact[0]);
      if (c.length) { out.push(`## Project symbols used by ${name}`); c.slice(0, 20).forEach((s) => out.push(listLine(g, s))); }
    }
    const imp = impact(g, name);
    if (imp.some((l) => l.length)) {
      out.push(`## Impact of changing ${name}`);
      imp.forEach((level, i) => level.length && out.push(`  Level ${i + 1} (${level.length}): ${level.slice(0, 15).map((s) => qualified(g, s)).join(', ')}${level.length > 15 ? ' ...' : ''}`));
    }
  } else {
    const top = ranked.slice(0, 15);
    out.push(top.length ? `## Closest symbol names` : `## No similar symbol names: try another word, or quote the query for a literal search`);
    top.forEach((s) => out.push(listLine(g, s)));
    if (top.length && !isText) { out.push(`## Source of the first`); printSource(g, top[0], 40, out); }
  }
  return out.join('\n');
}

function main(argv) {
  const opts = { limit: 30, depth: 2 };
  const args = [];
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === '--root') opts.root = argv[++i];
    else if (argv[i] === '--limit') opts.limit = +argv[++i];
    else if (argv[i] === '--depth') opts.depth = +argv[++i];
    else args.push(argv[i]);
  }
  const CMDS = ['explore', 'find', 'refs', 'callers', 'callees', 'impact', 'text', 'status', 'index', 'help'];
  const cmd = CMDS.includes(args[0]) ? args.shift() : args.length ? 'explore' : 'help';
  const query = args.join(' ');
  if (cmd === 'help' || (!query && !['status', 'index'].includes(cmd))) {
    return `Usage: kkgraph <command> <query> [--root dir] [--limit 30] [--depth 2]
  explore <name|"some text">  definition, source, refs, callees and impact in one go (default)
  find <name or keywords>     find symbols by name; shows kind, location
  refs <name>                 who references it (with enclosing function); alias callers
  callees <name>              project symbols it uses
  impact <name>               symbols affected by changing it (by level)
  text <text>                 literal search for errors, logs, routes etc.; shows enclosing function
  status | index              index status | force rebuild`;
  }
  const g = load(findRoot(opts.root || process.cwd()), { rebuild: cmd === 'index' });
  const out = [];
  if (cmd === 'status' || cmd === 'index') {
    const langs = {};
    for (const f of Object.values(g.idx.files)) langs[f.l] = (langs[f.l] || 0) + 1;
    return `Project ${g.root}\nIndex ${DIR}/index.json: ${Object.keys(g.idx.files).length} files, ${g.all.length} symbols, ${g.changed} files updated\nLanguages: ${Object.entries(langs).map(([l, n]) => `${l} ${n}`).join(', ')}`;
  }
  if (cmd === 'explore') return explore(g, query, opts);
  if (cmd === 'find') { rank(g, query).slice(0, opts.limit).forEach(([, s]) => out.push(listLine(g, s))); return out.join('\n') || 'None found'; }
  if (cmd === 'text') { printRefs(g, grep(g, query, { word: false, ignoreCase: true }).map((h) => ({ ...h, in: enclosing(g, h.file, h.line) })), opts.limit, out); return out.join('\n'); }
  if (cmd === 'refs' || cmd === 'callers') { printRefs(g, refs(g, query.replace(/^.*[.#:]/, '')), opts.limit, out); return out.join('\n'); }
  const [, target] = rank(g, query)[0] || [];
  if (!target) return 'Symbol not found';
  if (cmd === 'callees') { out.push(`${target.kind} ${qualified(g, target)}  ${loc(target)}`); callees(g, target).forEach((s) => out.push(listLine(g, s))); }
  if (cmd === 'impact') impact(g, target.name, opts.depth, opts.limit).forEach((level, i) => { out.push(`Level ${i + 1} (${level.length})`); level.forEach((s) => out.push(listLine(g, s))); });
  return out.join('\n');
}

if (require.main === module) {
  try { process.stdout.write(`${main(process.argv.slice(2))}\n`); } catch (e) { process.stderr.write(`kkgraph error: ${e.message}\n`); process.exit(1); }
}
module.exports = { parse, main };
