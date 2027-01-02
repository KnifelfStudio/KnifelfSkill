#!/usr/bin/env node
// Checks phase models and subagent windows in a real host against a fake model. No model account needed; everything happens in a temporary home.
// Usage: node eval/phases/run.js <claude|codex|omp|grok|opencode|opencode2> <host binary> [port]
// Built-in: a headless main session starts one subagent, and the fake model logs which model each of the two asked for.
// Window (needs tmux): kkwindow.js opens the host in a new window, and its report has to come back.
const { spawn, spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const [, , host, binary, port = '18200'] = process.argv;
const repo = path.join(__dirname, '..', '..');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'kkphases-'));
const [home, proj, bin, log] = ['home', 'proj', 'bin', 'model.log'].map((d) => path.join(work, d));
const base = `http://127.0.0.1:${port}`;
const name = host.replace(/\d$/, '');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const write = (file, text) => { fs.mkdirSync(path.dirname(path.join(home, file)), { recursive: true }); fs.writeFileSync(path.join(home, file), text); };
const json = (file, data) => write(file, JSON.stringify(data));

// The caller's own sessions, keys and settings stay out; only the network settings for package installs come along.
const network = Object.fromEntries(Object.entries(process.env).filter(([k]) => /^(https?_proxy|SSL_CERT_FILE|NODE_EXTRA_CA_CERTS)$/i.test(k)));
const env = {
  ...network, HOME: home, TMPDIR: work, TMUX_TMPDIR: work, PATH: `${bin}:${process.env.PATH}`, TERM: 'xterm-256color', NO_PROXY: '127.0.0.1',
  ANTHROPIC_BASE_URL: base, ANTHROPIC_API_KEY: 'dummy', CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC: '1', DISABLE_AUTOUPDATER: '1',
  OPENCODE_DISABLE_MODELS_FETCH: '1', OPENCODE_DISABLE_AUTOUPDATE: '1',
};
const call = (args) => spawnSync(name, args, { cwd: proj, env, encoding: 'utf8', input: '', timeout: 180000 });

const MODELS = ['main-1', 'sub-1'];
const opencode = () => json('.config/opencode/opencode.json', {
  model: 'mock/main-1',
  [host === 'opencode2' ? 'plugins' : 'plugin']: [repo],
  provider: { mock: { npm: '@ai-sdk/openai-compatible', options: { baseURL: `${base}/v1`, apiKey: 'dummy' }, models: Object.fromEntries(MODELS.map((m) => [m, { tool_call: true, limit: { context: 128000, output: 4096 } }])) } },
});
// sub: the model set for `build`. setup: the fake model, the plugin, and the first-run questions answered. main: the headless main session.
const HOSTS = {
  claude: {
    sub: 'haiku',
    setup() {
      json('.claude.json', { hasCompletedOnboarding: true, customApiKeyResponses: { approved: ['dummy'], rejected: [] }, projects: { [proj]: { hasTrustDialogAccepted: true } } });
      call(['plugin', 'marketplace', 'add', repo]); call(['plugin', 'install', 'knifelfskill@knifelfskill']);
    },
    main: (p) => ['-p', p],
  },
  codex: {
    sub: 'gpt-6-luna',
    setup() {
      write('.codex/config.toml', `model = "gpt-5.5"\nmodel_provider = "mock"\ncheck_for_update_on_startup = false\n[model_providers.mock]\nname = "mock"\nbase_url = "${base}/v1"\nwire_api = "responses"\n[projects."${proj}"]\ntrust_level = "trusted"\n`);
      call(['plugin', 'marketplace', 'add', repo]); call(['plugin', 'add', 'knifelfskill@knifelfskill']);
    },
    main: (p) => ['exec', p],
  },
  omp: {
    sub: 'mock/sub-1',
    setup() {
      write('.omp/agent/models.yml', `providers:\n  mock:\n    baseUrl: ${base}/v1\n    apiKey: dummy\n    api: openai-completions\n    models:\n${MODELS.map((m) => `      - { id: ${m}, name: ${m}, supportsTools: true }\n`).join('')}`);
      write('.omp/agent/config.yml', 'setupVersion: 3\n');
      call(['plugin', 'marketplace', 'add', repo]); call(['plugin', 'install', 'knifelfskill@knifelfskill']);
    },
    main: (p) => ['-p', '--model', 'mock/main-1', p],
  },
  grok: {
    sub: 'sub-1',
    setup() {
      write('.grok/config.toml', `${MODELS.map((m) => `[model.${m}]\nmodel = "${m}"\nbase_url = "${base}/v1"\napi_key = "dummy"\napi_backend = "chat_completions"\ncontext_window = 128000\n`).join('')}[models]\ndefault = "main-1"\n`);
      write('.grok/trusted_folders.toml', `[folders."${proj}"]\ntrusted = true\ndecided_at = 1798861450\n`);
      call(['plugin', 'marketplace', 'add', repo]); call(['plugin', 'install', 'knifelfskill', '--trust']);
    },
    main: (p) => ['-p', p, '--yolo'],
  },
  // The first start of OpenCode 1 installs its plugin package, which can take a minute.
  opencode: { sub: 'mock/sub-1', setup() { opencode(); call(['debug', 'config']); }, main: (p) => ['run', p] },
  opencode2: { sub: 'mock/sub-1', setup: opencode, main: (p) => ['run', '--standalone', p] },
};

const read = (file) => { try { return fs.readFileSync(file, 'utf8'); } catch { return ''; } };
const requests = () => read(log).trim().split('\n').filter(Boolean).map(JSON.parse).filter((r) => r.who !== 'side');
const models = (who) => [...new Set(requests().filter((r) => r.who === who).map((r) => r.model))].join(', ') || 'none';

(async () => {
  const { sub, setup, main } = HOSTS[host];
  for (const d of [home, proj, bin]) fs.mkdirSync(d);
  // Codex runs a plugin's hooks only after the user trusts them in /hooks; this stands in for that.
  fs.writeFileSync(path.join(bin, name), `#!/bin/sh\nexec '${path.resolve(binary)}' ${name === 'codex' ? '--dangerously-bypass-hook-trust ' : ''}"$@"\n`, { mode: 0o755 });
  spawnSync('git', ['init', '-q'], { cwd: proj });
  setup();
  const model = spawn(process.execPath, [path.join(__dirname, 'mock-model.js'), log, port], { stdio: 'ignore', env: { ...env, MOCK_DUMP: path.join(work, 'requests.jsonl') } });
  await sleep(500);

  write('.knifelfskill', `build: ${sub}\n`);
  // The fake model passes SUB-MODEL where the host's subagent tool takes a model; omp and OpenCode 1 have to get it from the plugin.
  call(main(`MAIN-TASK SUB-MODEL=${sub}`));
  const noted = requests().some((r) => r.who === 'main' && r.note);
  console.log(`${host} ${call(['--version']).stdout.trim()}, build: ${sub}. Work dir: ${work}\n`);
  console.log('| Mode | Main session asked for | Subagent asked for | Settings note reached the main session | Report came back |\n|---|---|---|---|---|');
  console.log(`| built-in | ${models('main')} | ${models('sub')} | ${noted} | ${read(path.join(work, 'requests.jsonl')).split('\n').some((l) => l.includes('MAIN-TASK') && l.includes('REPORT-7'))} |`);

  fs.writeFileSync(log, '');
  write('.knifelfskill', `build: ${sub}\nsubagents: window\n`);
  const [out, code] = ['window.out', 'window.code'].map((f) => path.join(work, f));
  spawnSync('tmux', ['-L', 'kkphases', 'new-session', '-d', '-x', '150', '-y', '45', `echo 'SUB-TASK: reply with the report.' | node '${repo}/skills/kksubagent/kkwindow.js' ${host} build > '${out}' 2>&1; echo $? > '${code}'`], { cwd: proj, env });
  for (let i = 0; i < 90 && !read(code); i++) await sleep(1000);
  console.log(`| window | | ${models('sub')} | | ${read(code).trim() === '0' && read(out).includes('REPORT-7')} |`);
  await sleep(2500); // the window closes itself
  spawnSync('tmux', ['-L', 'kkphases', 'kill-server'], { env });
  model.kill();
})();
