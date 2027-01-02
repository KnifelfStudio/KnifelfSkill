// KnifelfSkill settings: level, a model per phase, and how subagents run.
// One per line, "plan: opus", in .knifelfskill in the project root or the home folder; the project's wins.
// "codex.plan: gpt-5.6" counts for that host only and beats a plain "plan:". A line holding just a level word sets the level.
const fs = require('fs');
const os = require('os');
const path = require('path');

const FILE = '.knifelfskill';
const LEVELS = ['lite', 'full', 'ultra', 'off'];
const PHASES = ['plan', 'build', 'audit'];
const HOSTS = ['claude', 'codex', 'omp', 'cursor', 'grok', 'opencode'];
// Model names end up in command lines and in the session notes, so nothing but name characters; no leading dash.
const MODEL = /^[a-z0-9][\w.:/@#[\]-]{0,99}$/i;
const VALID = {
  level: (v) => LEVELS.includes(v.toLowerCase()),
  subagents: (v) => /^(built-in|window)$/i.test(v),
  terminal: () => true,
  ...Object.fromEntries(PHASES.map((p) => [p, (v) => MODEL.test(v)])),
};

function parse(file, home) {
  let text = '';
  try { text = fs.readFileSync(file, 'utf8'); } catch { /* not set */ }
  const all = {};
  const ignored = [];
  text.split('\n').map((l) => l.trim()).forEach((line, i) => {
    const [, host, key, value] = line.match(/^(?:(\w+)\.)?(\w+)\s*:\s*(.+)$/) || (LEVELS.includes(line.toLowerCase()) ? [, , 'level', line] : []);
    if (!key) return;
    // terminal is a command to run, so a cloned repository must not be able to set it.
    const ok = Object.hasOwn(VALID, key) && VALID[key](value) && (!host || HOSTS.includes(host)) && (key !== 'terminal' || home);
    if (ok) all[host ? `${host}.${key}` : key] = value;
    else ignored.push(`line ${i + 1} of ${home ? '~/' : ''}${FILE}`);
  });
  return { all, ignored };
}

function settings(projectDir, env = process.env, host = 'claude') {
  const home = path.join(os.homedir(), FILE);
  const project = path.join(projectDir, FILE);
  const files = [...(path.resolve(project) === home ? [] : [parse(project, false)]), parse(home, true)];
  const name = host.replace(/\d$/, ''); // opencode2 shares OpenCode's settings
  const get = (key) => [`${name}.${key}`, key].flatMap((k) => files.map((f) => f.all[k])).find(Boolean);
  const ignored = files.flatMap((f) => f.ignored);
  const models = Object.fromEntries(PHASES.map((p) => [p, get(p)]).filter(([p, m]) => {
    // OpenCode knows models only as provider/model; a name meant for another host would fail there.
    const usable = m && (name !== 'opencode' || m.includes('/'));
    if (m && !usable) ignored.push(`${p} (OpenCode needs provider/model)`);
    return usable;
  }));
  const level = [(env.KNIFELFSKILL_LEVEL || '').trim(), get('level')].map((v) => (v || '').toLowerCase()).find((v) => LEVELS.includes(v));
  return {
    level: level || 'full',
    models,
    window: /^window$/i.test(get('subagents') || ''),
    terminal: get('terminal'),
    ignored,
  };
}

// Claude Code's Agent tool takes only a family name; a full model ID works in a window, where it goes to --model.
const family = (m) => (m.match(/opus|sonnet|haiku|fable/i) || [m])[0].toLowerCase();

// How each host gives a built-in subagent its model.
const PASS = {
  claude: () => "pass it as the Agent tool's `model`",
  codex: () => 'pass it as `model` to `spawn_agent`, without the conversation history (`fork_turns: "none"`; older versions: leave out `fork_context`)',
  omp: () => 'start the `task` text with the line `Phase: plan`, `Phase: build` or `Phase: audit` and use the `task` agent; the plugin sets the model',
  cursor: () => 'name it when you launch the subagent',
  grok: () => 'pass it as `model` to `spawn_subagent`',
  opencode: () => 'use the subagent `kk-plan`, `kk-build` or `kk-audit`, which runs on it',
  opencode2: () => 'pass it as `model` to `subagent`',
};
const DUTY = {
  plan: 'the design note of kkclarify and the plan of kkplan: settle the requirements with the user yourself, then have one subagent read the code and write the file per that skill; check the file against the requirements',
  build: 'each task of a plan, per kksubagent; recommend that way of working when you hand over a plan',
  audit: 'kkreview, kkaudit, and the reviewers of kksubagent and kkpr: a read-only subagent works per that skill; check its findings and pass them on',
};

// The note added to the session context; '' when nothing is set, so nobody else pays for it.
function note({ models, window, ignored }, host) {
  const lines = [];
  const set = Object.entries(models);
  const canWindow = window && host !== 'cursor'; // the app has no command line to start in a window
  const show = (m) => (host === 'claude' && !canWindow ? family(m) : m);
  if (set.length) {
    lines.push(`- Models the user explicitly chose for subagents, by phase${canWindow ? '' : `; ${PASS[host]()}`}:`);
    for (const [phase, model] of set) lines.push(`  - ${phase} → \`${show(model)}\`: ${DUTY[phase]}.`);
    lines.push("  Small changes (section 1) stay in this session. Model refused: say so, then run the subagent without one.");
  }
  if (canWindow) {
    const script = path.join(__dirname, '..', 'skills', 'kksubagent', 'kkwindow.js');
    lines.push(`- Subagents run in a new terminal window. For those of plan, build and audit${set.length ? '' : ' (kksubagent implementers are build; reviewers in kksubagent and kkpr are audit)'} don't use the built-in tool; run \`node "${script}" ${host} <plan|build|audit>\` with the whole prompt on stdin (quoted heredoc).${set.length ? ' It sets the model.' : ''} It waits and prints the subagent's last message. A window takes one prompt: fixes go to a new one, with the task and the findings. Run it in the background if you can, else with the longest timeout; if it is cut off, run the \`wait\` command it printed first. Exit code 3: no window possible, so tell the user why and use the built-in tool.${host === 'codex' ? ' If the sandbox blocks it, ask to run it outside the sandbox.' : ''}`);
  } else if (window) lines.push('- `subagents: window` has no effect here: this host has no command line to start in a window.');
  if (set.length && host === 'claude') lines.push('- In an ultracode workflow, give these models to the agents of the matching stages.');
  if (ignored.length) lines.push(`- Ignored, tell the user: ${ignored.slice(0, 5).join(', ')} (see \`/kk config\`).`);
  return lines.length ? `KnifelfSkill settings from the user's ${FILE}:\n${lines.join('\n')}` : '';
}

module.exports = { settings, note, PHASES };
