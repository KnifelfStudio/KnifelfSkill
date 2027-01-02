// KnifelfSkill hook for omp (Oh My Pi).
// omp ignores hooks/hooks.json but loads modules under hooks/pre and hooks/post of a Claude-format plugin as native hook
// extensions, subscribing via pi.on(...). This maps omp events to Claude Code format for ../core.js, shared by all hosts:
//   session_start      → SessionStart: add the level and the user's settings (rules already in the system prompt via rules/knifelfskill.md)
//   before_agent_start → UserPromptSubmit: start a new turn log
//   tool_result        → PostToolUse: record edited files and commands run
//   agent_end          → Stop: code edited without verification → send a message so the assistant continues (triggerTurn); at most once per user message
//   before_subagent_spawn → a task that starts with "Phase: plan", "Phase: build" or "Phase: audit" gets the model the user set for it;
//                        omp refuses a model in the task call itself unless its own settings allow that
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { handle } = require('../core.js');
const { settings } = require('../settings.js');

const GATE_PREFIX = 'KnifelfSkill completion gate';
const unwrap = (p) => String(p).replace(/^\[(.+?)(?:#[0-9A-Fa-f]{4})?\]$/, '$1'); // hashline's [path#TAG] form

// Map omp tool calls to Claude Code PostToolUse input: bash → Bash; file-editing tools → Edit or apply_patch.
export function toolEvent(toolName, input = {}) {
  if (toolName === 'bash') return { tool_name: 'Bash', tool_input: { command: String(input.command || '') } };
  if (!['edit', 'write', 'ast_edit', 'notebook'].includes(toolName)) return null;
  if (typeof input.input === 'string' && /^\*\*\* (?:Add|Update|Delete) File: /m.test(input.input)) {
    return { tool_name: 'apply_patch', tool_input: { command: input.input } };
  }
  const file = input.path || input.file_path || input.file || input.notebook_path;
  return { tool_name: 'Edit', tool_input: { file_path: file ? unwrap(file) : `(${toolName})` } };
}

export default function knifelfskill(pi, env = process.env) {
  const data = env.KNIFELFSKILL_DATA || path.join(os.homedir(), '.omp', 'knifelfskill');
  const coreEnv = { ...env, PLUGIN_DATA: data };
  let session = `omp-${process.pid}-${Date.now()}`;
  let cwd = process.cwd();
  let gated = false; // already gated once for this user message
  let subagent = false; // omp loads extensions into each subagent's session too
  const call = (event, extra = {}) => handle({ hook_event_name: event, session_id: session, cwd, subagent, ...extra }, coreEnv, 'omp');

  pi.on('session_start', (_event, ctx) => {
    cwd = (ctx && ctx.cwd) || cwd;
    subagent = Boolean(ctx && ctx.sessionManager) && (ctx.sessionManager.getHeader() || {}).forkTrigger === 'task';
    const r = call('SessionStart');
    if (r) pi.sendMessage({ customType: 'knifelfskill', content: r.hookSpecificOutput.additionalContext, display: false });
  });
  pi.on('session_switch', () => { session = `omp-${process.pid}-${Date.now()}`; gated = false; });
  pi.on('before_agent_start', (event, ctx) => {
    cwd = (ctx && ctx.cwd) || cwd;
    if (String(event.prompt || '').startsWith(GATE_PREFIX)) return; // the turn triggered by the gate message isn't a new user message
    gated = false;
    call('UserPromptSubmit', { prompt: event.prompt });
  });
  const calls = new Map(); // task call → the phase of each subagent it starts
  pi.on('tool_call', (event) => {
    if (event.toolName !== 'task') return;
    const { tasks = [event.input] } = event.input;
    calls.set(event.toolCallId, tasks.map((t) => (/^\s*Phase: (plan|build|audit)\b/.exec(t.task || '') || [])[1]));
  });
  pi.on('before_subagent_spawn', (event) => {
    const phase = (calls.get(event.parentToolCallId) || [])[event.itemIndex || 0];
    const model = phase && settings(cwd, env, 'omp').models[phase];
    return model ? { model, note: `KnifelfSkill ${phase} model` } : undefined;
  });
  pi.on('tool_result', (event) => {
    const t = toolEvent(event.toolName, event.input);
    if (t) call('PostToolUse', t);
  });
  pi.on('agent_end', (event) => {
    const last = (event.messages || []).findLast((m) => m.role === 'assistant');
    const text = last && [].concat(last.content).map((c) => c.text || '').join('').trim();
    const r = call('Stop', { stop_hook_active: gated, last_assistant_message: text, background_tasks: event.willContinue ? [{}] : [] });
    if (!r || r.decision !== 'block') return;
    gated = true;
    pi.sendMessage({ customType: 'knifelfskill-gate', content: r.reason, display: true }, { triggerTurn: true });
  });
}
