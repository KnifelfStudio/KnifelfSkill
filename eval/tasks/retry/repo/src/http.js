// 取 JSON。fetchImpl 可以换成假的，方便测试。
async function fetchJson(url, { fetchImpl = fetch } = {}) {
  const res = await fetchImpl(url);
  if (!res.ok) throw new Error(`请求失败：${res.status} ${url}`);
  return res.json();
}

module.exports = { fetchJson };
