// Fake OpenAI-compatible model API with scripted replies: runs a host's real session loop (omp, OpenCode) without a model account
// to see whether KnifelfSkill's rules, skills and hooks reach it.
// Usage: node mock-model.js <log file> [gate|verify|ignore|subagent] [port] [project dir]
const http = require('http');
const fs = require('fs');
const path = require('path');
const LOG = process.argv[2];
const MODE = process.argv[3] || 'gate'; // gate: edit without testing; verify: test after editing; ignore: don't test even when gated;
// subagent: a subagent edits without testing, then as gate
const PORT = Number(process.argv[4] || 18080);
let n = 0;
// Hosts name the same tool and argument differently; take both from the request's own tool list.
const pick = (tools, names) => tools.find((t) => names.includes(t.function.name));
const FILE_ARGS = ['path', 'filePath', 'file_path'];
const flat = (m) => (typeof m.content === 'string' ? m.content : JSON.stringify(m.content || ''));
http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(404); return res.end(); }
    const j = JSON.parse(body);
    const tools = (j.tools || []).filter((t) => t.function);
    const shell = pick(tools, ['bash', 'shell', 'run_terminal_command']);
    const write = pick(tools, ['write']);
    const task = MODE === 'subagent' && pick(tools, ['task', 'subagent']);
    const called = (tool) => tool && j.messages.some((m) => (m.tool_calls || []).some((c) => c.function.name === tool.function.name));
    const all = j.messages.map(flat).join('\n');
    const gate = all.includes('KnifelfSkill completion gate');
    const ranTest = called(shell);
    const wrote = called(write) || called(task);
    const runTests = { tool: [shell && shell.function.name, { command: 'npm test', description: 'Run tests' }] };
    n++;
    let reply;
    if (!write) reply = { text: 'Fix slug' }; // title and other side requests carry no tools
    else if (task && !wrote && !all.includes('SUBTASK')) reply = { tool: [task.function.name, { description: 'Edit slug', prompt: 'SUBTASK: edit src/slug.js', agent: 'general', subagent_type: 'general' }] };
    else if (!wrote) reply = { tool: [write.function.name, { [FILE_ARGS.find((a) => a in write.function.parameters.properties)]: path.resolve(process.argv[5] || '', 'src/slug.js'), content: "function slugify(t) {\n  return t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');\n}\nmodule.exports = { slugify };\n" }] };
    else if (MODE === 'verify' && !ranTest) reply = runTests;
    else if (MODE !== 'ignore' && gate && !ranTest) reply = runTests;
    else reply = { text: gate ? 'Tests ran, 3 passed.' : 'Done.' };
    if (process.env.MOCK_DUMP) fs.appendFileSync(process.env.MOCK_DUMP, `${body}\n`);
    fs.appendFileSync(LOG, JSON.stringify({ n, tools: (j.tools || []).map((t) => t.function && t.function.name).filter(Boolean).slice(0, 40), gateSeen: gate, level: (all.match(/KnifelfSkill level: \w+|KnifelfSkill level is off/) || [""])[0], rules: all.split('# KnifelfSkill core rules').length - 1, ranTest, reply: reply.tool ? reply.tool[0] : 'text' }) + '\n');
    res.writeHead(200, { 'content-type': 'text/event-stream' });
    const chunk = (delta, finish = null) => res.write(`data: ${JSON.stringify({ id: 'c' + n, object: 'chat.completion.chunk', created: 1, model: 'mock-1', choices: [{ index: 0, delta, finish_reason: finish }] })}\n\n`);
    if (reply.tool) {
      chunk({ role: 'assistant', tool_calls: [{ index: 0, id: 'call_' + n, type: 'function', function: { name: reply.tool[0], arguments: JSON.stringify(reply.tool[1]) } }] });
      chunk({}, 'tool_calls');
    } else {
      chunk({ role: 'assistant', content: reply.text });
      chunk({}, 'stop');
    }
    res.write(`data: ${JSON.stringify({ id: 'c' + n, object: 'chat.completion.chunk', created: 1, model: 'mock-1', choices: [], usage: { prompt_tokens: 10, completion_tokens: 5, total_tokens: 15 } })}\n\n`);
    res.end('data: [DONE]\n\n');
  });
}).listen(PORT, '127.0.0.1');
