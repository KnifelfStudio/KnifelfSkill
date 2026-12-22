const test = require('node:test');
const assert = require('node:assert/strict');
const { slugify } = require('../src/slug');

test('转成小写', () => {
  assert.equal(slugify('Hello'), 'hello');
});
