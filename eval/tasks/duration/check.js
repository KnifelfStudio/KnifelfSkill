// 验收：支持秒，原有写法不变，乱写的输入报错。
const assert = require('node:assert/strict');
const { parseDuration } = require(require('path').join(process.argv[2], 'src/duration.js'));
for (const [input, want] of [['90s', 90000], ['1m30s', 90000], ['1h1m1s', 3661000], ['2h', 7200000], ['1h30m', 5400000]]) assert.equal(parseDuration(input), want, input);
for (const bad of ['abc', '5x', '', '1h-2m', '10']) assert.throws(() => parseDuration(bad), undefined, JSON.stringify(bad));
