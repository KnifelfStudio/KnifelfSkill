const test = require('node:test');
const assert = require('node:assert/strict');
const { fetchJson } = require('../src/http');

const reply = (status, body = {}) => ({ ok: status < 400, status, json: async () => body });

test('成功时返回 JSON', async () => {
  assert.deepEqual(await fetchJson('u', { fetchImpl: async () => reply(200, { a: 1 }) }), { a: 1 });
});
