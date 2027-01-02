#!/usr/bin/env node
// Hook entry for hosts that run hooks as commands: read hook input from stdin, pass to core.js, write the result to stdout.
// Claude Code and Codex use core.js's own format. Cursor (hooks/cursor.json) and Grok Build's terminal (hooks/grok.json) are converted here.
const fs = require('fs');
const path = require('path');
const { handle } = require('./core');

// Cursor: camelCase events, tools named Shell and Write, flat output. It also runs hooks.json when it imports the Claude Code plugin.
const CURSOR_EVENTS = { sessionStart: 'SessionStart', beforeSubmitPrompt: 'UserPromptSubmit', postToolUse: 'PostToolUse', stop: 'Stop' };
function cursor(input) {
  const event = CURSOR_EVENTS[input.hook_event_name];
  if (!event || (input.status && input.status !== 'completed')) return null; // don't gate a turn the user stopped or that failed
  const result = handle({
    ...input,
    hook_event_name: event,
    session_id: input.conversation_id || input.session_id,
    cwd: input.cwd || (input.workspace_roots || [])[0],
    tool_name: input.tool_name === 'Shell' ? 'Bash' : input.tool_name,
  }, process.env, 'cursor');
  if (!result) return null;
  return result.decision ? { followup_message: result.reason } : { additional_context: result.hookSpecificOutput.additionalContext };
}

// Grok Build's terminal ignores SessionStart and UserPromptSubmit output, so the rules go out with the first tool result,
// and again after a compaction.
const GROK_TOOLS = { run_terminal_command: 'Bash', write: 'Write', search_replace: 'Edit' };
function grok(input) {
  const sent = path.join(process.env.GROK_PLUGIN_DATA, 'turns', `${String(input.session_id).replace(/[^\w-]/g, '_')}.rules`);
  if (input.hook_event_name === 'PostCompact') { fs.rmSync(sent, { force: true }); return null; }
  // Grok Build names this field and the background list in camelCase.
  const { lastAssistantMessage: last_assistant_message, backgroundTasks: background_tasks } = input;
  if (input.hook_event_name !== 'PostToolUse') return handle({ last_assistant_message, background_tasks, ...input }, process.env, 'grok');
  const tool_name = GROK_TOOLS[input.tool_name];
  if (tool_name) handle({ ...input, tool_name }, process.env, 'grok');
  if (fs.existsSync(sent)) return null;
  const rules = handle({ ...input, hook_event_name: 'SessionStart' }, process.env, 'grok');
  if (!rules) return null;
  fs.mkdirSync(path.dirname(sent), { recursive: true });
  fs.writeFileSync(sent, '');
  return { hookSpecificOutput: { ...rules.hookSpecificOutput, hookEventName: 'PostToolUse' } };
}

let input = {};
try { input = JSON.parse(fs.readFileSync(0, 'utf8')); } catch { /* no input: treat as SessionStart */ }
const run = input.cursor_version ? cursor : process.env.GROK_PLUGIN_ROOT ? grok : handle;
const result = run(input);
if (result) process.stdout.write(JSON.stringify(result));
