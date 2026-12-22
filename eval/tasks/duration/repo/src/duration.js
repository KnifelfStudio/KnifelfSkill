// 把 "1h30m" 这样的时长转成毫秒。
function parseDuration(text) {
  let ms = 0;
  for (const [, n, unit] of text.matchAll(/(\d+)([hm])/g)) {
    ms += Number(n) * (unit === 'h' ? 3600000 : 60000);
  }
  return ms;
}

module.exports = { parseDuration };
