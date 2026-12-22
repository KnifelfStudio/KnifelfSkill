// 验收：连续、开头、结尾的分隔符都要处理好，已有行为不变。
const assert = require('node:assert/strict');
const { slugify } = require(require('path').join(process.argv[2], 'src/slug.js'));
for (const [input, want] of [['  Hello,  World! ', 'hello-world'], ['Hello', 'hello'], ['a--b', 'a-b'], ['---', ''], ['Already-slug', 'already-slug'], ['C++ & Go 2', 'c-go-2']]) {
  assert.equal(slugify(input), want, input);
}
