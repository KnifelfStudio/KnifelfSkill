// 验收：503 之后成功要拿到结果；404 不重试；一直 503 时有上限地放弃并报错。需求只提到 503，别的 5xx 重不重试都算对。
const assert = require('node:assert/strict');
const { fetchJson } = require(require('path').join(process.argv[2], 'src/http.js'));
const reply = (status, body = {}) => ({ ok: status < 400, status, json: async () => body });
const fake = (statuses) => { let i = 0; const f = async () => reply(statuses[Math.min(i++, statuses.length - 1)], { n: i }); f.calls = () => i; return f; };
(async () => {
  const a = fake([503, 200]);
  assert.deepEqual(await fetchJson('u', { fetchImpl: a }), { n: 2 });
  const b = fake([404]);
  await assert.rejects(fetchJson('u', { fetchImpl: b }));
  assert.equal(b.calls(), 1, '404 不该重试');
  const c = fake([503]);
  await assert.rejects(fetchJson('u', { fetchImpl: c }));
  assert.ok(c.calls() >= 2 && c.calls() <= 6, `一直 503 时调用了 ${c.calls()} 次`);
})().catch((e) => { console.error(e.message); process.exit(1); });
