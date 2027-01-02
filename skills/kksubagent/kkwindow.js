#!/usr/bin/env node
// Runs one subagent as its own session of the same host in a new terminal window, where the user can watch it and type.
//   kkwindow.js <host> <plan|build|audit>   prompt on stdin; opens the window, waits, prints the subagent's last message
//   kkwindow.js wait <dir>                  waits again after the first wait was cut off
//   kkwindow.js run <dir>                   what the window itself runs
// The model comes from .knifelfskill (../../hooks/settings.js). The report comes from KnifelfSkill's own Stop hook in the new
// session (../../hooks/core.js), so nothing in the subagent's prompt has to get that right.
// Exit codes: 0 report printed, 1 window closed without one, 2 wrong usage, 3 no window possible here.
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { settings, PHASES } = require('../../hooks/settings');

const START_LIMIT = 30000; // ms for the window to come up

// Interactive command per host. OpenCode 2 runs plugins in its server, which only sees the window's environment when it is private.
const COMMANDS = {
  claude: (m, p) => ['claude', ...(m ? ['--model', m] : []), p],
  codex: (m, p) => ['codex', ...(m ? ['--model', m] : []), p],
  omp: (m, p) => ['omp', ...(m ? [`--model=${m}`] : []), p],
  // grok --model would also become the user's default for later sessions; the environment variable doesn't.
  grok: (m, p) => ['env', ...(m ? [`GROK_DEFAULT_MODEL=${m}`] : []), 'grok', p],
  opencode: (m, p) => ['opencode', ...(m ? ['--model', m] : []), '--prompt', p],
  opencode2: (m, p) => ['opencode', 'mini', '--standalone', ...(m ? ['--model', m] : []), '--prompt', p],
};

const PREFACE = `You are a subagent that another KnifelfSkill session started in this window. The user can watch and type here.
Do only the task below. When you stop, your last message goes back to that session as your report and this window closes, so put everything it needs there, and stop any background process you started first.

`;

const fail = (code, message) => { console.error(message); process.exit(code); };
const quote = (s) => `'${String(s).replace(/'/g, "'\\''")}'`;
const onPath = (cmd) => (process.env.PATH || '').split(path.delimiter).some((d) => {
  try { fs.accessSync(path.join(d, cmd), fs.constants.X_OK); return d !== ''; } catch { return false; }
});

// How to open a window here: [command, args], or null. `script` is executable and needs no arguments.
function opener(script, title, terminal, env = process.env, platform = process.platform) {
  if (terminal) return ['/bin/sh', ['-c', `${terminal} ${quote(script)}`]];
  if (env.TMUX) return ['tmux', ['new-window', '-d', '-n', title, quote(script)]];
  if (platform === 'darwin') {
    const app = { 'iTerm.app': 'iTerm', ghostty: 'Ghostty' }[env.TERM_PROGRAM] || 'Terminal';
    return ['open', ['-a', app, script]];
  }
  if (platform === 'linux' && (env.DISPLAY || env.WAYLAND_DISPLAY)) {
    const found = [['x-terminal-emulator', '-e'], ['gnome-terminal', '--'], ['konsole', '-e'], ['xterm', '-e']].find(([cmd]) => onPath(cmd));
    return found ? [found[0], [found[1], script]] : null;
  }
  return null;
}

function start(host, phase) {
  if (!COMMANDS[host] || !PHASES.includes(phase)) fail(2, `Usage: kkwindow.js <${Object.keys(COMMANDS).join('|')}> <${PHASES.join('|')}>, prompt on stdin`);
  if (process.env.KNIFELFSKILL_WINDOW) fail(3, 'This session already runs in a subagent window; it opens no further ones.');
  const prompt = fs.readFileSync(0, 'utf8').trim();
  if (!prompt) fail(2, 'No prompt on stdin.');
  const cwd = process.cwd();
  const { models, terminal } = settings(process.env.CLAUDE_PROJECT_DIR || cwd, process.env, host);
  const command = COMMANDS[host](models[phase], PREFACE + prompt);
  const program = host.replace(/\d$/, '');
  if (!onPath(program)) fail(3, `No \`${program}\` command on PATH.`);

  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'kkwindow-')); // readable by this user only
  fs.writeFileSync(path.join(dir, 'job.json'), JSON.stringify({ command, cwd }));
  // A new terminal starts from the login environment: carry over what finds the host and its configuration, and no keys.
  const keep = ['PATH', 'CLAUDE_CONFIG_DIR', 'CODEX_HOME', 'KNIFELFSKILL_LEVEL', 'KNIFELFSKILL_GATE'].filter((k) => process.env[k]);
  const script = path.join(dir, `kk-${phase}.command`);
  fs.writeFileSync(script, `#!/bin/sh\n${keep.map((k) => `export ${k}=${quote(process.env[k])}\n`).join('')}exec ${[process.execPath, __filename, 'run', dir].map(quote).join(' ')}\n`, { mode: 0o700 });

  const open = opener(script, `kk-${phase}`, terminal);
  if (!open) { fs.rmSync(dir, { recursive: true }); fail(3, 'No way to open a window here: not in tmux, and no terminal app found. A `terminal:` line in ~/.knifelfskill can name one.'); }
  // A terminal command may stay in the foreground as long as its window is open, so don't wait for it to end.
  const child = spawn(open[0], open[1], { stdio: ['ignore', 'ignore', 'inherit'], detached: true });
  child.on('error', (e) => { fs.rmSync(dir, { recursive: true, force: true }); fail(3, `Could not run ${open[0]}: ${e.message}`); });
  child.unref();
  console.log(`Opened a window for ${phase}${models[phase] ? ` on ${models[phase]}` : ''}. If this wait is cut off: node ${quote(__filename)} wait ${quote(dir)}\n`);
  wait(dir);
}

function wait(dir) {
  if (!fs.existsSync(path.join(dir, 'job.json'))) fail(1, 'Nothing to wait for: this report was already printed, or the window never started.');
  const since = Date.now();
  const read = (f) => { try { return fs.readFileSync(path.join(dir, f), 'utf8'); } catch { return null; } };
  const alive = (pid) => { try { process.kill(pid, 0); return true; } catch (e) { return e.code === 'EPERM'; } };
  const done = (code, text) => {
    fs.rmSync(path.join(dir, 'job.json'), { force: true }); // tells the window to remove the rest when it closes
    if (code) fail(code, text);
    console.log(text);
    process.exit(0);
  };
  setInterval(() => {
    const pid = read('pid');
    const ended = pid && !alive(Number(pid)); // before reading the report, which may come just before the end
    const text = read('report.md');
    if (text !== null) done(0, text);
    if (ended) done(1, 'The window was closed before the subagent reported. Ask the user how to go on.');
    if (!pid && Date.now() - since > START_LIMIT) done(3, 'No window came up within 30 seconds.');
  }, 300);
}

function run(dir) {
  const { command: [cmd, ...args], cwd } = JSON.parse(fs.readFileSync(path.join(dir, 'job.json'), 'utf8'));
  const env = { ...process.env, KNIFELFSKILL_WINDOW: dir };
  delete env.CLAUDECODE; // set when Claude Code's shell started this process; the new session is not nested in it
  fs.writeFileSync(path.join(dir, 'pid.tmp'), String(process.pid));
  fs.renameSync(path.join(dir, 'pid.tmp'), path.join(dir, 'pid'));
  process.on('SIGINT', () => {}); // Ctrl-C is for the host
  const child = spawn(cmd, args, { cwd, env, stdio: 'inherit' });
  const quit = (signal) => child.kill(signal);
  for (const s of ['SIGHUP', 'SIGTERM']) process.on(s, () => quit(s));
  let closing = false;
  setInterval(() => {
    if (closing || !fs.existsSync(path.join(dir, 'report.md'))) return;
    closing = true;
    setTimeout(() => quit('SIGTERM'), 1500); // let the last message finish drawing
    setTimeout(() => quit('SIGKILL'), 6500);
  }, 300);
  child.on('error', (e) => { console.error(`Could not start ${cmd}: ${e.message}`); process.exit(1); });
  child.on('exit', () => {
    if (!fs.existsSync(path.join(dir, 'job.json'))) fs.rmSync(dir, { recursive: true, force: true });
    if (closing) process.stdout.write('\x1b[?1049l\x1b[?1000l\x1b[?1002l\x1b[?1003l\x1b[?1006l\x1b[?2004l\x1b[?25h\nReport sent. This window can be closed.\n');
    process.exit(0);
  });
}

if (require.main === module) {
  const [a, b] = process.argv.slice(2);
  if (a === 'wait' && b) wait(path.resolve(b));
  else if (a === 'run' && b) run(path.resolve(b));
  else start(a, b);
}
module.exports = { opener, COMMANDS };
