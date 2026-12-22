const test = require('node:test');
const assert = require('node:assert/strict');
const { formatList } = require('../src/cli');

test('列表显示完成状态', () => {
  assert.equal(formatList([{ title: 'a', done: true }, { title: 'b', done: false }]), '[x] a\n[ ] b');
});
