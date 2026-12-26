#!/usr/bin/env node
// Run several scenarios in a real OpenCode session loop against a fake model to check KnifelfSkill's rules, skills and completion gate.
// No model account needed. Usage: node eval/opencode/run.js <opencode binary>   (1.18.29 or later, or 2.x; local ports 18090-18101 free, one run at a time)
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const repo = path.join(__dirname, '..', '..');
const bin = path.resolve(process.argv[2]);
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'kkopencode-'));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const v2 = /2\.\d+\.\d+/.test(execFileSync(bin, ['--version'], { encoding: 'utf8', env: { ...process.env, HOME: work } }));

// The network settings for OpenCode's own package install; the rest of the caller's environment stays out.
const network = Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(https?_proxy|SSL_CERT_FILE|NODE_EXTRA_CA_CERTS)$/i.test(k)));

async function run([name, mode, extra = {}], i) {
  const dir = path.join(work, name);
  const home = path.join(dir, 'home');
  const proj = path.join(dir, 'proj');
  const log = path.join(dir, 'model.log');
  const port = 18090 + i * 2;
  execFileSync(process.execPath, [path.join(repo, 'eval', 'run.js'), 'prepare', 'slug', proj], { stdio: 'ignore' });
  fs.cpSync(path.join(work, '.config'), path.join(home, '.config'), { recursive: true });
  fs.writeFileSync(path.join(home, '.config', 'opencode', 'opencode.json'), JSON.stringify({
    model: 'mock/mock-1',
    [v2 ? 'plugins' : 'plugin']: [repo, path.join(repo, 'plugins', 'kkui')],
    provider: { mock: { npm: '@ai-sdk/openai-compatible', options: { baseURL: `http://127.0.0.1:${port}/v1`, apiKey: 'dummy' }, models: { 'mock-1': { tool_call: true, limit: { context: 128000, output: 4096 } } } } },
  }));
  const env = { ...network, PATH: process.env.PATH, HOME: home, TMPDIR: dir, NO_PROXY: '127.0.0.1', OPENCODE_DISABLE_MODELS_FETCH: '1', OPENCODE_DISABLE_AUTOUPDATE: '1', ...extra };
  const start = (cmd, args) => spawn(cmd, args, { cwd: proj, env: { ...env, MOCK_DUMP: path.join(dir, 'requests.jsonl') }, stdio: 'ignore' });
  fs.writeFileSync(log, '');
  const model = start(process.execPath, [path.join(repo, 'eval', 'mock-model.js'), log, mode, port, proj]);
  await sleep(500);
  if (v2) {
    await new Promise((done) => { start(bin, ['run', '--standalone', 'fix src/slug.js']).on('exit', done); });
  } else {
    // OpenCode 1's `run` exits as soon as the session goes idle, before the gate's message is answered, so drive its server as the TUI does.
    const server = start(bin, ['serve', '--port', port + 1]);
    const api = async (method, url, body) => {
      const res = await fetch(`http://127.0.0.1:${port + 1}${url}`, { method, headers: { 'content-type': 'application/json' }, body: body && JSON.stringify(body), signal: AbortSignal.timeout(10000) }); // a request sent while the server starts can go unanswered
      return res.status === 204 ? null : res.json();
    };
    for (let n = 0; n < 40; n++) { try { await api('GET', '/session'); break; } catch { await sleep(500); } }
    const { id } = await api('POST', '/session', {});
    await api('POST', `/session/${id}/prompt_async`, { parts: [{ type: 'text', text: 'fix src/slug.js' }] });
    for (let n = 0, quiet = 0, size = -1; quiet < 6 && n < 120; n++, await sleep(500)) { // three seconds without a model request: done
      const now = fs.statSync(log).size;
      quiet = now === size && now ? quiet + 1 : 0;
      size = now;
    }
    server.kill();
  }
  model.kill();
  if (!fs.statSync(log).size) return `| ${name} | no model request, see ${dir} |`;
  const calls = fs.readFileSync(log, 'utf8').trim().split('\n').map(JSON.parse).filter((c) => c.tools.length); // without title requests
  const first = fs.readFileSync(path.join(dir, 'requests.jsonl'), 'utf8').trim().split('\n').find((l) => JSON.parse(l).tools);
  const skills = new Set(first.match(/<name>kk[\w-]*<\/name>/g) || []);
  const text = JSON.parse(first).messages.map((m) => JSON.stringify(m.content)).join('');
  return `| ${name} | ${calls.length} | ${calls[0].rules} (${(text.match(/Current level: (\w+)/) || [, 'none'])[1]}) | ${skills.size}${skills.has('<name>kkpr</name>') ? ', kkpr visible' : ''} | ${calls.filter((c) => c.reply === 'text').length} | ${calls.filter((c) => c.gateSeen).length} | ${calls.filter((c) => /^(bash|shell)$/.test(c.reply)).length} |`;
}

(async () => {
  console.log(`OpenCode ${v2 ? 2 : 1}. Work dir: ${work}\n`);
  // OpenCode 1 installs its plugin package into the config folder on first start, which can take a minute: do it once and copy it.
  fs.mkdirSync(path.join(work, '.config', 'opencode'), { recursive: true });
  fs.writeFileSync(path.join(work, '.config', 'opencode', 'opencode.json'), JSON.stringify({ [v2 ? 'plugins' : 'plugin']: [repo] }));
  if (!v2) execFileSync(bin, ['debug', 'config'], { cwd: work, stdio: 'ignore', env: { ...network, PATH: process.env.PATH, HOME: work, TMPDIR: work } });
  console.log('| Case | Model requests | Core rules (level) | kk skills offered | Answers without a tool call | Requests with the gate | Ran tests |');
  console.log('|---|---|---|---|---|---|---|');
  const cases = [
    ['no-test', 'gate'],
    ['test', 'verify'],
    ['ignore-gate', 'ignore'],
    ['subagent-edits', 'subagent'],
    ['level-lite', 'verify', { KNIFELFSKILL_LEVEL: 'lite' }],
    ['level-off', 'gate', { KNIFELFSKILL_LEVEL: 'off' }],
  ];
  for (const line of await Promise.all(cases.map(run))) console.log(line);
})();
