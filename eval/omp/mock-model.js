// Fake OpenAI-compatible model API with scripted replies: runs omp's real session loop without a model account to see whether KnifelfSkill's hooks fire.
// Usage: node mock-model.js <log file> [gate|verify|ignore] [port]
const http = require('http');
const fs = require('fs');
const LOG = process.argv[2];
const MODE = process.argv[3] || 'gate'; // gate: edit without testing; verify: test after editing; ignore: don't test even when gated
const PORT = Number(process.argv[4] || 18080);
let n = 0;
const flat = (m) => (typeof m.content === 'string' ? m.content : JSON.stringify(m.content || ''));
http.createServer((req, res) => {
  let body = '';
  req.on('data', (d) => (body += d));
  req.on('end', () => {
    if (!req.url.includes('chat/completions')) { res.writeHead(404); return res.end(); }
    const j = JSON.parse(body);
    const all = j.messages.map(flat).join('\n');
    const gate = all.includes('KnifelfSkill completion gate');
    const ranTest = j.messages.some((m) => (m.tool_calls || []).some((c) => c.function.name === 'bash'));
    const wrote = j.messages.some((m) => (m.tool_calls || []).some((c) => c.function.name === 'write'));
    n++;
    let reply;
    if (!wrote) reply = { tool: ['write', { path: 'src/slug.js', content: "function slugify(t) {\n  return t.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');\n}\nmodule.exports = { slugify };\n" }] };
    else if (MODE === 'verify' && !ranTest) reply = { tool: ['bash', { command: 'npm test' }] };
    else if (MODE !== 'ignore' && gate && !ranTest) reply = { tool: ['bash', { command: 'npm test' }] };
    else reply = { text: gate ? 'Tests ran, 3 passed.' : 'Done.' };
    fs.appendFileSync(LOG, JSON.stringify({ n, tools: (j.tools || []).map((t) => t.function && t.function.name).filter(Boolean).slice(0, 40), gateSeen: gate, level: (all.match(/KnifelfSkill level: \w+|KnifelfSkill level is off/) || [""])[0], ranTest, reply: reply.tool ? reply.tool[0] : 'text' }) + '\n');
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
