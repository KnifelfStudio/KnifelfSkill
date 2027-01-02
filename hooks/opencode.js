// KnifelfSkill for OpenCode, core plugin: skills (../opencode.js), the rules, and the completion gate.
// OpenCode 1 calls server(), OpenCode 2 calls setup(). Both map to the Claude Code format of ./core.js:
//   system prompt of each request → SessionStart: add the core rules and level
//   user message                  → UserPromptSubmit: start a new turn log
//   finished tool call            → PostToolUse: record edited files and commands run
//   session about to go idle      → Stop: code edited without verification → send a message so the assistant continues
// Subagents get no rules and no gate; their edits and test runs count for the session that started them.
import { createRequire } from 'node:module';
import skills from '../opencode.js';

const require = createRequire(import.meta.url);
const { handle } = require('./core.js');
const { settings } = require('./settings.js');

const TOOLS = {
  bash: (i) => ['Bash', { command: i.command }],
  edit: (i) => ['Edit', { file_path: i.filePath }],
  write: (i) => ['Write', { file_path: i.filePath }],
  apply_patch: (i) => ['apply_patch', { command: i.patchText }],
  // OpenCode 2 names
  shell: (i) => ['Bash', { command: i.command }],
  patch: (i) => ['apply_patch', { command: i.patchText }],
};

// host: 'opencode' (version 1) or 'opencode2'. getSession(id) → the session's record, with parentID on a subagent's.
// lastMessage(id) → the text of its last answer, asked for only in a window opened by skills/kksubagent/kkwindow.js.
function core(host, cwd, getSession, lastMessage) {
  const roots = new Map();
  const rootOf = async (id) => {
    if (!roots.has(id)) {
      const { parentID } = await getSession(id);
      roots.set(id, parentID ? await rootOf(parentID) : id);
    }
    return roots.get(id);
  };
  const call = (event, id, extra) => handle(
    { hook_event_name: event, session_id: id, cwd, ...extra },
    { ...process.env, CLAUDE_PROJECT_DIR: cwd },
    host,
  );
  const isMain = async (id) => (await rootOf(id)) === id;
  return {
    rules: async (id) => {
      const result = (await isMain(id)) && call('SessionStart', id);
      return result && result.hookSpecificOutput.additionalContext;
    },
    prompt: async (id, prompt) => { if (await isMain(id)) call('UserPromptSubmit', id, { prompt }); },
    tool: async (id, name, input) => {
      if (!TOOLS[name]) return;
      const [tool_name, tool_input] = TOOLS[name]({ filePath: (input || {}).path, ...input });
      call('PostToolUse', await rootOf(id), { tool_name, tool_input });
    },
    gate: async (id) => {
      if (!(await isMain(id))) return undefined;
      return (call('Stop', id, process.env.KNIFELFSKILL_WINDOW && { last_assistant_message: await lastMessage(id) }) || {}).reason;
    },
  };
}

const textOf = (parts) => parts.filter((p) => p.type === 'text').map((p) => p.text).join('\n').trim();

async function setup(ctx) {
  await skills.setup(ctx);
  const kk = core('opencode2', ctx.location.directory, (sessionID) => ctx.session.get({ sessionID }), async (sessionID) => {
    const last = (await ctx.session.context({ sessionID })).findLast((m) => m.type === 'assistant');
    return last && textOf(last.content);
  });
  // compaction and generate reuse the conversation's cached prefix, so they need the same system prompt.
  for (const kind of ['context', 'compaction', 'generate']) {
    await ctx.session.hook(kind, async (event) => {
      const text = await kk.rules(event.sessionID);
      if (text) event.system.push({ type: 'text', text });
    });
  }
  await ctx.session.hook('prompt', (event) => kk.prompt(event.sessionID, event.prompt.text));
  await ctx.tool.hook('execute.after', (event) => kk.tool(event.sessionID, event.tool, event.input));
  await ctx.session.hook('experimental.idle', async ({ sessionID, background }) => {
    // A running subagent wakes the session when it finishes, and this hook runs again.
    if (background.some((work) => work.kind === 'subagent' && work.sessionID === sessionID)) return;
    const text = await kk.gate(sessionID);
    if (text) await ctx.session.synthetic({ sessionID, text, description: 'KnifelfSkill completion gate' });
  });
}

async function server({ client, directory }) {
  const kk = core('opencode', directory, async (id) => (await client.session.get({ path: { id }, throwOnError: true })).data, async (id) => {
    const last = (await client.session.messages({ path: { id }, throwOnError: true })).data.findLast((m) => m.info.role === 'assistant');
    return last && textOf(last.parts);
  });
  const last = new Map(); // session → agent, model and variant of its last user message, for the gate's follow-up
  const stopped = new Set(); // sessions whose turn the user interrupted or an error ended
  const base = await skills.server();
  return {
    ...base,
    // OpenCode 1's task tool takes no model, only an agent: register one per phase that has a model.
    config: async (config) => {
      await base.config(config);
      const models = Object.entries(settings(directory, process.env, 'opencode').models);
      const agents = models.map(([phase, model]) => [`kk-${phase}`, { mode: 'subagent', model, description: `KnifelfSkill ${phase} subagent on ${model}, the model the user chose for this phase.` }]);
      if (agents.length) config.agent = { ...Object.fromEntries(agents), ...config.agent };
    },
    'chat.message': async ({ sessionID, agent, model, variant }, { parts }) => {
      stopped.delete(sessionID);
      last.set(sessionID, { agent, model, variant });
      await kk.prompt(sessionID, textOf(parts));
    },
    'experimental.chat.system.transform': async ({ sessionID }, { system }) => {
      if (!sessionID || /^You are a title generator/.test(system[0])) return;
      const text = await kk.rules(sessionID);
      if (text) system[0] += `\n\n${text}`; // one system message: some models reject a second
    },
    'tool.execute.after': ({ sessionID, tool, args }) => kk.tool(sessionID, tool, args),
    event: async ({ event: { type, properties } }) => {
      if (type === 'session.error') stopped.add(properties.sessionID);
      if (type !== 'session.idle' || stopped.has(properties.sessionID)) return;
      const text = await kk.gate(properties.sessionID);
      if (text) await client.session.promptAsync({ path: { id: properties.sessionID }, body: { ...last.get(properties.sessionID), parts: [{ type: 'text', text }] } });
    },
  };
}

export default { id: skills.id, setup, server };
