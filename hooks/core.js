// KnifelfSkill hook 的逻辑，三个宿主共用：Claude Code 和 Codex 经 hook.js 调用，omp 经 hooks/post/knifelfskill.js 调用。
// 输入是 Claude Code 格式的 hook 输入（omp 那边先换成这个格式），返回要输出的对象，没有就返回 null。
// SessionStart：把 rules/knifelfskill.md 作为会话上下文注入；Claude Code 的 ultracode 设置开着时附一句让路提示。
// UserPromptSubmit：开始新一轮的记录；用户这条消息用了 ultracode 关键词时，附一句让路提示（只在 Claude Code）。
// PostToolUse：记下这一轮改了哪些文件、跑了哪些命令。
// Stop：这一轮改了代码、之后却没跑测试或构建，就拦一次，让助手先验证（完成拦截，铁律 3 的硬约束）。
// omp：规范本身由 rules/knifelfskill.md 作为 alwaysApply 规则进系统提示，SessionStart 只补强度提示；其余事件同上。
const fs = require('fs');
const os = require('os');
const path = require('path');

const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };
const json = (text) => { try { return JSON.parse(text); } catch { return {}; } };

// host：'claude'（默认）、'codex'、'omp'。只有 Claude Code 有 ultracode。
function handle(input, env = process.env, host = env.PLUGIN_ROOT ? 'codex' : 'claude') {
  const event = input.hook_event_name || 'SessionStart';
  const projectDir = env.CLAUDE_PROJECT_DIR || input.cwd || process.cwd();

  // 强度来源：环境变量 KNIFELFSKILL_LEVEL 优先，其次项目根目录的 .knifelfskill 文件，默认 full。
  const LEVELS = ['lite', 'full', 'ultra', 'off'];
  const level = [env.KNIFELFSKILL_LEVEL, read(path.join(projectDir, '.knifelfskill'))]
    .map((s) => (s || '').trim().toLowerCase())
    .find((s) => LEVELS.includes(s)) || 'full';
  // ultracode 只在 Claude Code 里有。Codex 给 hook 设了自己的 PLUGIN_ROOT，借它认出 Codex；omp 由调用方说明。
  // 不在 Claude Code 里就不读它的设置，免得同机的设置让别的宿主误让路。KNIFELFSKILL_ULTRACODE=full：ultracode 开着也不让路。
  const yieldToUltracode = host === 'claude'
    && (env.KNIFELFSKILL_ULTRACODE || '').trim().toLowerCase() !== 'full';

  // hook 拿不到会话内用 /effort 或 --effort 打开的 ultracode，只能读持久设置。
  // 后读的覆盖先读的：用户设置 < 项目设置 < 项目本地设置。
  // shortcut: 不读托管设置和 --settings 传入的设置，那两种情况靠规范第 7 节让模型自己识别。
  function settings() {
    const userDir = env.CLAUDE_CONFIG_DIR || path.join(os.homedir(), '.claude');
    return Object.assign({}, ...[path.join(userDir, 'settings.json'), path.join(projectDir, '.claude', 'settings.json'),
      path.join(projectDir, '.claude', 'settings.local.json')].map((f) => json(read(f))));
  }
  // 关掉动态工作流时 ultracode 和关键词都不起作用，插件也就不该让路。
  const s = yieldToUltracode && event !== 'PostToolUse' ? settings() : {};
  const workflowsOn = !/^(1|true)$/i.test(env.CLAUDE_CODE_DISABLE_WORKFLOWS || '') && s.disableWorkflows !== true;
  const ultracodeSetting = yieldToUltracode && workflowsOn && s.ultracode === true;

  const YIELD = 'yield per KnifelfSkill core rules section 7.';
  const out = (context) => (context ? { hookSpecificOutput: { hookEventName: event, additionalContext: context } } : null);

  // ---------- 完成拦截：每个会话一个只追加的记录文件，一行一个事件 ----------
  const stateDir = path.join(env.PLUGIN_DATA || env.CLAUDE_PLUGIN_DATA || path.join(os.tmpdir(), 'knifelfskill'), 'turns');
  const logFile = path.join(stateDir, `${String(input.session_id || 'default').replace(/[^\w-]/g, '_')}.log`);
  const log = (entry, fresh) => {
    try {
      fs.mkdirSync(stateDir, { recursive: true });
      (fresh ? fs.writeFileSync : fs.appendFileSync)(logFile, `${JSON.stringify(entry)}\n`);
    } catch { /* 记录失败只是少拦一次，不影响会话 */ }
  };

  // 文档、图片和工具自己的目录不算"改了代码"。
  const NOT_CODE = /\.(md|mdx|markdown|txt|rst|adoc|png|jpe?g|gif|svg|webp|ico|pdf)$|(^|[\\/])\.(ksgraph|git)[\\/]/i;
  function editedFiles(tool, ti = {}) {
    if (tool === 'apply_patch') return [...String(ti.command || ti.input || '').matchAll(/^\*\*\* (?:Add|Update|Delete) File: (.+)$|^\*\*\* Move to: (.+)$/gm)].map((m) => (m[1] || m[2]).trim());
    return [ti.file_path || ti.notebook_path].filter(Boolean);
  }

  // 能证明改动没问题的命令：项目里 /ks-init 记录的命令，或常见的测试、构建、检查命令。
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
  function recordedCommands() {
    try {
      return require(path.join(__dirname, '..', 'skills', 'ks-init', 'ksinit.js')).recorded(projectDir)
        .filter((c) => ['测试', '构建', 'Lint', '类型检查'].includes(c.purpose));
    } catch { return []; }
  }

  function stopGate() {
    if (input.stop_hook_active || /^off$/i.test(env.KNIFELFSKILL_GATE || '')) return null;
    const events = read(logFile).split('\n').filter(Boolean).map(json);
    if (ultracodeSetting || events.some((e) => e.t === 'turn' && e.ultracode)) return null; // 工作流自己交叉验证
    const recorded = recordedCommands();
    let pending = new Set();
    for (const e of events) {
      if (e.t === 'edit') e.files.filter((f) => !NOT_CODE.test(f)).forEach((f) => pending.add(f));
      if (e.t === 'run' && verifies(e.cmd, recorded.map((r) => r.cmd))) pending = new Set();
    }
    if (!pending.size) return null;
    const names = [...pending].map((f) => path.relative(projectDir, path.resolve(projectDir, f)) || f);
    const shown = names.slice(0, 3).join(', ') + (names.length > 3 ? ` (${names.length} files)` : '');
    const tests = recorded.filter((r) => r.purpose === '测试').map((r) => `\`${r.cmd}\``);
    const how = tests.length ? tests.join(' or ') : "the project's test or build command (none recorded yet; /ks-init can record them)";
    return {
      decision: 'block',
      reason: `KnifelfSkill completion gate: this turn edited ${shown} with no test or build run afterwards. Per iron law 3, run ${how} and read the output before finishing. `
        + "If you truly can't (missing environment, needs a real device, user said not to), say in the reply it's unverified and why; don't claim done.",
    };
  }

  if (level === 'off') {
    // omp 的系统提示里一直有规范，只能用一条提示告诉模型本会话停用。
    return host === 'omp' && event === 'SessionStart' ? out('KnifelfSkill level is off for this project: KnifelfSkill is disabled this session; ignore the KnifelfSkill core rules in the system prompt.') : null;
  }
  if (event === 'UserPromptSubmit') {
    // 反引号里的 ultracode 不算关键词，和 Claude Code 自己的规则一致。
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
    }
    return null;
  }
  if (event === 'Stop') return stopGate();
  // SessionStart。顺手清掉三天前的会话记录。
  try { for (const f of fs.readdirSync(stateDir)) if (Date.now() - fs.statSync(path.join(stateDir, f)).mtimeMs > 3 * 864e5) fs.rmSync(path.join(stateDir, f)); } catch { /* 没有目录就算了 */ }
  // omp 已经把规范当规则放进系统提示，这里只补当前强度。
  if (host === 'omp') return level === 'full' ? null : out(`KnifelfSkill level: ${level} (from KNIFELFSKILL_LEVEL or the project's .knifelfskill file).`);
  const rules = read(path.join(__dirname, '..', 'rules', 'knifelfskill.md')).replace(/^---\r?\n[\s\S]*?\r?\n---\r?\n/, '').trim();
  const note = ultracodeSetting ? `\nultracode setting detected as on; ${YIELD}` : '';
  return out(`<KNIFELFSKILL level="${level}">\n${rules}\n\nCurrent level: ${level}${note}\n</KNIFELFSKILL>`);
}

module.exports = { handle };
