// KnifelfSkill hook logic shared by every host: Claude Code, Codex, Cursor and Grok Build call it via hook.js,
// omp via hooks/post/knifelfskill.js, OpenCode via hooks/opencode.js.
// Input is a Claude Code-format hook input (the other hosts' is converted first); returns the output object, or null.
// SessionStart: inject rules/knifelfskill.md as session context; add a yield note when Claude Code's ultracode setting is on,
//   and the user's phase models and subagent window setting (settings.js) when there are any.
// UserPromptSubmit: start a new turn log; add a yield note if the message uses the ultracode keyword (Claude Code only).
// PostToolUse: record files edited and commands run this turn; keep docs/knifelfskill (design notes, plans) out of git.
// Stop: if code was edited this turn with no test/build run after, block once so the assistant verifies (completion gate, enforcing iron law 3).
//   In a window opened by skills/kksubagent/kkwindow.js, the last message is the subagent's report: hand it back.
// omp, Cursor: the rules enter the context as an alwaysApply rule, so SessionStart only adds the level and settings; other events as above.
const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync } = require('child_process');
const { settings: userSettings, note: settingsNote } = require('./settings');

const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };
const json = (text) => { try { return JSON.parse(text); } catch { return {}; } };

const GATE = 'KnifelfSkill completion gate';
const LOADS_RULES_FILE = ['omp', 'cursor'];

// Where kkwindow.js waits for the subagent's report. Background work still running wakes the session again: not its last message yet.
function report(input, dir) {
  if ((input.background_tasks || []).length) return;
  const file = path.join(dir, 'report.md');
  try {
    fs.writeFileSync(`${file}.tmp`, input.last_assistant_message || '(The subagent ended without a message.)');
    fs.renameSync(`${file}.tmp`, file); // complete as soon as it is there
  } catch { /* nobody is waiting any more */ }
}

function handle(input, env = process.env, host = env.PLUGIN_ROOT ? 'codex' : 'claude') {
  const result = run(input, env, host);
  if (input.hook_event_name === 'Stop' && !result && env.KNIFELFSKILL_WINDOW && !input.subagent) report(input, env.KNIFELFSKILL_WINDOW);
  return result;
}

// host: 'claude' (default), 'codex', 'omp', 'cursor', 'grok', 'opencode' (version 1), 'opencode2'. Only Claude Code has ultracode.
function run(input, env, host) {
  const event = input.hook_event_name || 'SessionStart';
  const projectDir = env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

  // Level: env KNIFELFSKILL_LEVEL first, then the .knifelfskill files, default full.
  const user = userSettings(projectDir, env, host);
  const { level } = user;
  // ultracode exists only in Claude Code. Codex sets its own PLUGIN_ROOT for hooks, which identifies it; the caller names the others.
  // Outside Claude Code, don't read its settings, so they can't make another host yield. KNIFELFSKILL_ULTRACODE=full: never yield.
  const yieldToUltracode = host === 'claude'
    && (env.KNIFELFSKILL_ULTRACODE || '').trim().toLowerCase() !== 'full';

  // Hooks can't see ultracode enabled in-session via /effort or --effort; only persisted settings.
  // Later wins: user settings < project settings < project local settings.
  // shortcut: managed settings and --settings aren't read; rules section 7 lets the model recognize those cases.
  function settings() {
    const userDir = env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
    return Object.assign({}, ...[path.join(userDir, 'settings.json'), path.join(projectDir, '.claude', 'settings.json'),
      path.join(projectDir, '.claude', 'settings.local.json')].map((f) => json(read(f))));
  }
  // With dynamic workflows disabled, ultracode and the keyword do nothing, so don't yield.
  const s = yieldToUltracode && event !== 'PostToolUse' ? settings() : {};
  const workflowsOn = !/^(1|true)$/i.test(env.CLAUDE_CODE_DISABLE_WORKFLOWS || '') && s.disableWorkflows !== true;
  const ultracodeSetting = yieldToUltracode && workflowsOn && s.ultracode === true;

  // The rules only describe full; the other levels' meaning is added when one is set, so everyone else doesn't pay for it.
  const LEVEL_MEANING = {
    lite: ' Do what the user says and offer a smaller option in one line; iron laws and security floor still apply.',
    ultra: ' Challenge the requirement first; every change, small ones too, goes kkclarify → kkplan → kktdd → kkverify.',
  }[level] || '';

  const YIELD = 'yield per KnifelfSkill core rules section 7.';
  const out = (context) => (context ? { hookSpecificOutput: { hookEventName: event, additionalContext: context } } : null);

  // ---------- Completion gate: one append-only log per session, one event per line ----------
  const stateDir = path.join(env.PLUGIN_DATA || env.CLAUDE_PLUGIN_DATA || path.join(os.tmpdir(), 'knifelfskill'), 'turns');
  const logFile = path.join(stateDir, `${String(input.session_id || 'default').replace(/[^\w-]/g, '_')}.log`);
  const log = (entry, fresh) => {
    try {
      fs.mkdirSync(stateDir, { recursive: true });
      (fresh ? fs.writeFileSync : fs.appendFileSync)(logFile, `${JSON.stringify(entry)}\n`);
    } catch { /* a failed write only means one missed gate */ }
  };

  // Docs, images and tool dirs don't count as code edits.
  const NOT_CODE = /\.(md|mdx|markdown|txt|rst|adoc|png|jpe?g|gif|svg|webp|ico|pdf)$|(^|[\\/])\.(k[ks]graph|git)[\\/]/i;
  function editedFiles(tool, ti = {}) {
    if (tool === 'apply_patch') return [...String(ti.command || ti.input || '').matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$|^\*\*\* Move to: (.+)$/gm)].map((m) => (m[1] || m[2]).trim());
    return [ti.file_path || ti.notebook_path].filter(Boolean);
  }

  // Commands that verify a change: those recorded by /kkinit, or common test/build/check commands.
  const RUNNERS = new RegExp(String.raw`^(?:node\s+(?:--test|\S*test)|(?:deno|bun)\s+test|(?:npm|pnpm|yarn|bun)\s+(?:run\s+)?(?:test|build|lint|check|typecheck|type-check|verify|ci)\b|(?:npx|pnpm\s+exec|bunx|yarn)\s+(?:vitest|jest|mocha|tsc|eslint|playwright|ava|biome)|vitest|jest|tsc|eslint`
    + String.raw`|(?:\S*gradlew(?:\.bat)?|gradle)\s+.*\b(?:test|build|assemble|check|lint|compile|detekt|ktlint|spotless|connected)\w*|(?:\S*mvnw|mvn)\s+.*\b(?:test|verify|package|compile|install)\b`
    + String.raw`|go\s+(?:test|build|vet)|cargo\s+(?:test|build|check|clippy|nextest)|(?:python3?\s+-m\s+)?(?:pytest|tox|nox|unittest)\b|python3?\s+manage\.py\s+test|(?:uv|poetry|pdm)\s+run\s+(?:pytest|tox|ruff|mypy)|ruff\s+check|mypy|pyright`
    + String.raw`|swift\s+(?:build|test)|xcodebuild|(?:flutter|dart)\s+(?:test|analyze)|dotnet\s+(?:build|test)|bazel\s+(?:test|build)|make\b)`);
  function verifies(command, recorded) {
    const flat = String(command).replace(/\s+/g, ' ');
    if (recorded.some((r) => flat.includes(r.replace(/^cd \S+ && /, '')))) return true;
    return flat.split(/&&|\|\||[;|\n]/).some((seg) => RUNNERS.test(seg.trim()
      .replace(/^(?:\w+=\S*\s+)+/, '').replace(/^(?:sudo|time|timeout\s+\S+|env)\s+/, '')));
  }
  // Running an edited shell script checks that script: packaging or smoke scripts have no unit tests to run instead.
  function runsScript(command, file) {
    if (!/\.(sh|bash|zsh|ps1)$/i.test(file)) return false;
    return String(command).split(/&&|\|\||[;|\n]/).some((seg) => {
      const [cmd, ...args] = seg.trim().replace(/^(?:\w+=\S*\s+)+/, '').replace(/^(?:sudo|time|timeout\s+\S+|env)\s+/, '').split(/\s+/);
      const script = /^(?:ba|z)?sh$|^pwsh$|^powershell$/.test(cmd) ? (args.includes('-n') ? '' : args.find((x) => !x.startsWith('-'))) : cmd; // bash -n only parses
      return (script || '').replace(/["']/g, '').split(/[\\/]/).pop() === file.split(/[\\/]/).pop();
    });
  }
  function recordedCommands() {
    try {
      return require(path.join(__dirname, '..', 'skills', 'kkinit', 'kkinit.js')).recorded(projectDir)
        .filter((c) => ['Test', 'Build', 'Lint', 'Typecheck'].includes(c.purpose));
    } catch { return []; }
  }

  // Design notes and plans are local: list their folder in the repo's own exclude file, which is never committed.
  // To commit them, the user puts !docs/knifelfskill/ in .gitignore, which git ranks above the exclude file.
  function keepNotesLocal(files) {
    const note = files.map((f) => path.resolve(input.cwd || projectDir, f)).find((f) => /[\\/]docs[\\/]knifelfskill[\\/]/.test(f));
    if (!note) return;
    const line = '**/docs/knifelfskill/';
    const cwd = path.dirname(note);
    try {
      const exclude = path.resolve(cwd, execFileSync('git', ['rev-parse', '--git-path', 'info/exclude'], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim());
      const text = read(exclude);
      if (text.split(/\r?\n/).includes(line)) return;
      fs.mkdirSync(path.dirname(exclude), { recursive: true });
      fs.appendFileSync(exclude, `${text && !text.endsWith('\n') ? '\n' : ''}${line}\n`);
    } catch { /* not a git repo, or no git: nothing to ignore */ }
  }

  function stopGate() {
    if (input.stop_hook_active || /^off$/i.test(env.KNIFELFSKILL_GATE || '')) return null;
    const events = read(logFile).split('\n').filter(Boolean).map(json);
    if (ultracodeSetting || events.some((e) => e.t === 'turn' && e.ultracode)) return null; // the workflow cross-checks itself
    if (events.some((e) => e.t === 'gate')) return null; // once per turn; not every host passes stop_hook_active
    const recorded = recordedCommands();
    let pending = new Set();
    for (const e of events) {
      if (e.t === 'edit') e.files.filter((f) => !NOT_CODE.test(f)).forEach((f) => pending.add(f));
      if (e.t === 'run') {
        if (verifies(e.cmd, recorded.map((r) => r.cmd))) pending = new Set();
        else pending.forEach((f) => { if (runsScript(e.cmd, f)) pending.delete(f); });
      }
    }
    if (!pending.size) return null;
    const names = [...pending].map((f) => path.relative(projectDir, path.resolve(projectDir, f)) || f);
    const shown = names.slice(0, 3).join(', ') + (names.length > 3 ? ` (${names.length} files)` : '');
    const tests = recorded.filter((r) => r.purpose === 'Test').map((r) => `\`${r.cmd}\``);
    const how = `the tests or build that cover it, not the full suite unless core rules section 5 calls for it (${tests.length ? `full suite: ${tests.join(' or ')}` : 'no test command recorded yet; /kkinit can record one'}),`;
    log({ t: 'gate' });
    return {
      decision: 'block',
      reason: `${GATE}: this turn edited ${shown} with no test or build run afterwards. Per iron law 3, run ${how} and read the output before finishing. `
        + "If you truly can't (missing environment, needs a real device, user said not to), say in the reply it's unverified and why; don't claim done.",
    };
  }

  if (level === 'off') {
    // Where the host loads the rules file itself, a note is the only way to disable them for the session.
    return LOADS_RULES_FILE.includes(host) && event === 'SessionStart' ? out('KnifelfSkill level is off for this project: KnifelfSkill is disabled this session; ignore the KnifelfSkill core rules in the system prompt.') : null;
  }
  if (event === 'UserPromptSubmit') {
    if (String(input.prompt || '').startsWith(GATE)) return null; // the gate itself, sent as a user message: still the same turn
    // ultracode inside backticks isn't the keyword, matching Claude Code's own rule.
    const prompt = String(input.prompt || '').replace(/`[^`]*`/g, '');
    const keyword = yieldToUltracode && workflowsOn && s.workflowKeywordTriggerEnabled !== false && /(^|[^\w-])ultracode([^\w-]|$)/i.test(prompt);
    log({ t: 'turn', ultracode: keyword }, true);
    return out(keyword ? `The user's message uses the ultracode keyword; for this turn, ${YIELD}` : '');
  }
  if (event === 'PostToolUse') {
    const tool = input.tool_name;
    if (tool === 'Bash') log({ t: 'run', cmd: String((input.tool_input || {}).command || '') });
    else {
      const files = editedFiles(tool, input.tool_input);
      if (files.length) log({ t: 'edit', files });
      keepNotesLocal(files);
    }
    return null;
  }
  if (event === 'Stop') return stopGate();
  // SessionStart. Also clean up session logs older than three days.
  try { for (const f of fs.readdirSync(stateDir)) if (Date.now() - fs.statSync(path.join(stateDir, f)).mtimeMs > 3 * 864e5) fs.rmSync(path.join(stateDir, f)); } catch { /* no dir, nothing to do */ }
  // A subagent does its one task itself: no note in its own window, nor where its host runs this event for it (omp).
  const phases = env.KNIFELFSKILL_WINDOW || input.subagent ? '' : settingsNote(user, host);
  // The host already loaded the rules; only add what differs from the default.
  if (LOADS_RULES_FILE.includes(host)) return out([level !== 'full' && `KnifelfSkill level: ${level} (from KNIFELFSKILL_LEVEL or a .knifelfskill file).${LEVEL_MEANING}`, phases].filter(Boolean).join('\n'));
  const rules = read(path.join(__dirname, '..', 'rules', 'knifelfskill.md')).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim()
    // Section 7 is about ultracode; leave it out where ultracode can't be on.
    .replace(yieldToUltracode && workflowsOn ? /$^/ : /## 7\.[\s\S]*?(?=## 8\.)/, '');
  const note = ultracodeSetting ? `\nultracode setting detected as on; ${YIELD}` : '';
  return out(`<KNIFELFSKILL level="${level}">\n${rules}\n\nCurrent level: ${level}.${LEVEL_MEANING}${note}${phases && `\n${phases}`}\n</KNIFELFSKILL>`);
}

module.exports = { handle };
