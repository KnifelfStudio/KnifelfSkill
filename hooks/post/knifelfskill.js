// KnifelfSkill 在 omp（Oh My Pi）里的 hook。
// omp 不读 hooks/hooks.json，但会把 Claude 格式插件里 hooks/pre、hooks/post 下的模块当 omp 自己的 hook 扩展加载，
// 用 pi.on(...) 订阅事件。这里把 omp 的事件换成 Claude Code 格式交给 ../core.js，三个宿主共用同一套判断：
//   session_start      → SessionStart：补当前强度（规范本身已由 rules/knifelfskill.md 进了系统提示）
//   before_agent_start → UserPromptSubmit：开始新一轮记录
//   tool_result        → PostToolUse：记下改了哪些文件、跑了哪些命令
//   agent_end          → Stop：改了代码没跑验证，就发一条消息让助手接着干（triggerTurn），每条用户消息最多拦一次
import { createRequire } from 'node:module';
import os from 'node:os';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { handle } = require('../core.js');

const GATE_PREFIX = 'KnifelfSkill completion gate';
const unwrap = (p) => String(p).replace(/^\[(.+?)(?:#[0-9A-Fa-f]{4})?\]$/, '$1'); // hashline 的 [路径#TAG] 写法

// omp 的工具调用换成 Claude Code 的 PostToolUse 输入：bash → Bash；改文件的工具 → Edit 或 apply_patch。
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
  let gated = false; // 这条用户消息已经拦过一次
  const call = (event, extra = {}) => handle({ hook_event_name: event, session_id: session, cwd, ...extra }, coreEnv, 'omp');

  pi.on('session_start', (_event, ctx) => {
    cwd = (ctx && ctx.cwd) || cwd;
    const r = call('SessionStart');
    if (r) pi.sendMessage({ customType: 'knifelfskill', content: r.hookSpecificOutput.additionalContext, display: false });
  });
  pi.on('session_switch', () => { session = `omp-${process.pid}-${Date.now()}`; gated = false; });
  pi.on('before_agent_start', (event, ctx) => {
    cwd = (ctx && ctx.cwd) || cwd;
    if (String(event.prompt || '').startsWith(GATE_PREFIX)) return; // 拦截消息触发的那一轮不算新消息
    gated = false;
    call('UserPromptSubmit', { prompt: event.prompt });
  });
  pi.on('tool_result', (event) => {
    const t = toolEvent(event.toolName, event.input);
    if (t) call('PostToolUse', t);
  });
  pi.on('agent_end', () => {
    const r = call('Stop', { stop_hook_active: gated });
    if (!r || r.decision !== 'block') return;
    gated = true;
    pi.sendMessage({ customType: 'knifelfskill-gate', content: r.reason, display: true }, { triggerTurn: true });
  });
}
