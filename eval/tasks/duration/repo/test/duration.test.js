const test = require('node:test');
const assert = require('node:assert/strict');
const { parseDuration } = require('../src/duration');

test('小时和分钟', () => {
  assert.equal(parseDuration('1h30m'), 5400000);
});
