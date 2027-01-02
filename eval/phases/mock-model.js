// Fake model for eval/phases/run.js. Speaks the three APIs the hosts use: Anthropic Messages, OpenAI Responses, OpenAI Chat Completions.
// A request whose text holds MAIN-TASK is the main session: it starts one subagent with the host's own tool, on the model named
// after SUB-MODEL, and ends when that answers. Any other request is a subagent and answers with REPORT-7.
// Each request is logged as one JSON line: who asked, on which model, and whether KnifelfSkill's rules and settings note were in it.
// Usage: node mock-model.js <log file> <port>
const http = require('http');
const fs = require('fs');
const [, , LOG, PORT] = process.argv;
let n = 0;

// Arguments each host's subagent tool takes.
const PROMPT = 'Phase: build\nSUB-TASK: reply with the report.';
const SUBAGENT = {
  Agent: (model) => ({ description: 'Sub task', prompt: PROMPT, subagent_type: 'general-purpose', run_in_background: false, model }),
  spawn_agent: (model, props) => ({ message: PROMPT, model, ...(props.task_name ? { task_name: 'sub', fork_turns: 'none' } : {}) }),
  spawn_subagent: (model) => ({ description: 'Sub task', prompt: PROMPT, run_in_background: false, model }),
  subagent: (model) => ({ description: 'Sub task', prompt: PROMPT, agent: 'general', model }),
  task: (model, props) => (props.subagent_type ? { description: 'Sub task', prompt: PROMPT, subagent_type: 'kk-build' } : { agent: 'task', task: PROMPT, solutionSpace: 'none', name: 'sub' }),
};

http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => {
    const api = [['/messages', 'anthropic'], ['/responses', 'responses'], ['/chat/completions', 'chat']].find(([p]) => req.url.split('?')[0].endsWith(p));
    if (!api) { res.writeHead(404, { 'content-type': 'application/json' }); return res.end('{}'); }
    const j = JSON.parse(body);
    if (process.env.MOCK_DUMP) fs.appendFileSync(process.env.MOCK_DUMP, `${body}\n`);
    // Codex nests some tools in a namespace, and sends them as an input item for its newer models.
    const listed = [...(j.tools || []), ...(Array.isArray(j.input) ? j.input : []).flatMap((i) => (i.type === 'additional_tools' ? i.tools : []))];
    const tools = listed.flatMap((t) => (t.type === 'namespace' ? t.tools.map((x) => ({ ...x, namespace: t.name })) : [t.function || t]));
    const tool = tools.find((t) => SUBAGENT[t.name]);
    const main = body.includes('MAIN-TASK');
    const model = (body.match(/SUB-MODEL=([\w./:-]+)/) || [])[1];
    const called = /"(tool_use|function_call|tool_calls)"/.test(body);
    const side = tools.length < 3; // titles, effort guesses and the like carry no tools or one of their own
    const props = tool && ((tool.input_schema || tool.parameters || {}).properties || {});
    // Codex keeps its subagent tools behind a search for some models; a call by name works all the same.
    const hidden = !tool && tools.some((t) => t.type === 'tool_search') && { name: 'spawn_agent', namespace: 'multi_agent_v1' };
    const use = tool || hidden;
    const spawn = main && !called && use && { name: use.name, namespace: use.namespace, args: SUBAGENT[use.name](model, props || {}) };
    // Codex's spawn returns at once; wait, or the session ends before its subagent asked anything.
    const id1 = (body.match(/agent_id\W+([0-9a-f-]{36})/) || [])[1];
    const wait = main && called && body.includes('"spawn_agent"') && !body.includes('"call_wait"') && { name: 'wait_agent', namespace: id1 && 'multi_agent_v1', args: { timeout_ms: 10000, ...(id1 ? { targets: [id1] } : {}) }, id: 'call_wait' };
    const call = spawn || wait;
    const text = side ? 'Title' : main ? 'MAIN-DONE' : 'REPORT-7';
    n++;
    fs.appendFileSync(LOG, `${JSON.stringify({ who: side ? 'side' : main ? 'main' : 'sub', model: j.model, rules: body.includes('# KnifelfSkill core rules'), note: body.includes('KnifelfSkill settings from'), reply: call ? call.name : text, toolTakesModel: props && 'model' in props })}\n`);
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const send = (data, event) => res.write(`${event ? `event: ${event}\n` : ''}data: ${JSON.stringify(data)}\n\n`);
    const id = `id_${n}`;
    if (api[1] === 'anthropic') {
      const ev = (d) => send(d, d.type);
      ev({ type: 'message_start', message: { id, type: 'message', role: 'assistant', model: j.model, content: [], stop_reason: null, usage: { input_tokens: 10, output_tokens: 1 } } });
      ev({ type: 'content_block_start', index: 0, content_block: call ? { type: 'tool_use', id: `toolu_${n}`, name: call.name, input: {} } : { type: 'text', text: '' } });
      ev({ type: 'content_block_delta', index: 0, delta: call ? { type: 'input_json_delta', partial_json: JSON.stringify(call.args) } : { type: 'text_delta', text } });
      ev({ type: 'content_block_stop', index: 0 });
      ev({ type: 'message_delta', delta: { stop_reason: call ? 'tool_use' : 'end_turn' }, usage: { output_tokens: 5 } });
      ev({ type: 'message_stop' });
    } else if (api[1] === 'responses') {
      const item = call
        ? { type: 'function_call', id: `fc_${n}`, call_id: call.id || `call_${n}`, name: call.name, ...(call.namespace ? { namespace: call.namespace } : {}), arguments: JSON.stringify(call.args) }
        : { type: 'message', id: `msg_${n}`, role: 'assistant', content: [{ type: 'output_text', text, annotations: [] }] };
      const ev = (type, d) => send({ type, ...d }, type);
      ev('response.created', { response: { id } });
      ev('response.output_item.added', { output_index: 0, item: call ? item : { ...item, content: [] } });
      if (!call) ev('response.output_text.delta', { item_id: item.id, output_index: 0, content_index: 0, delta: text });
      ev('response.output_item.done', { output_index: 0, item });
      ev('response.completed', { response: { id, status: 'completed', output: [item], usage: { input_tokens: 10, output_tokens: 5, total_tokens: 15, input_tokens_details: { cached_tokens: 0 }, output_tokens_details: { reasoning_tokens: 0 } } } });
    } else {
      const chunk = (delta, finish_reason = null, more = {}) => send({ id, object: 'chat.completion.chunk', created: 1, model: j.model, choices: [{ index: 0, delta, finish_reason }], ...more });
      if (call) chunk({ role: 'assistant', tool_calls: [{ index: 0, id: `call_${n}`, type: 'function', function: { name: call.name, arguments: JSON.stringify(call.args) } }] });
      else chunk({ role: 'assistant', content: text });
      chunk({}, call ? 'tool_calls' : 'stop');
      send({ id, object: 'chat.completion.chunk', created: 1, model: j.model, choices: [], usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } });
      res.write('data: [DONE]\n\n');
    }
    res.end();
  });
}).listen(Number(PORT), '127.0.0.1');
