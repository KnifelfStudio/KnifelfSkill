`src/duration.js` 的 `parseDuration` 要支持秒，比如 `90s`、`1m30s`。另外乱写的输入（比如 `abc`、`5x`、空字符串）现在会返回 0，应该直接报错。
