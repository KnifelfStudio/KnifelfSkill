`src/http.js` 里的 `fetchJson` 偶尔碰上服务器返回 503 就直接失败了，给它加上重试。
