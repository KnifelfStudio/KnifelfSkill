---
name: ks-backend-api
description: 后端接口与服务的设计规则：REST/GraphQL 接口设计与版本演进、错误处理分层与重试、认证授权、零停机数据库迁移（扩展-收缩）。设计新接口、审查 API 规范、改接口字段、处理错误和重试、实现登录鉴权、给线上表做结构变更时使用。提炼自 wshobson/agents 的 api-design-principles、error-handling-patterns、auth-implementation-patterns、database-migration。Use for API design, error handling, auth and zero-downtime migrations.
---

# 接口、错误、鉴权与迁移

规则按"出了错代价最大"排列。和七步阶梯一起用：接口和错误格式先沿用项目已有的约定，没有约定才按这里来。

## 1. 接口设计

**REST**

- 资源用复数名词（`/users`、`/users/{id}/orders`），动作交给 HTTP 方法；不要 `POST /createUser` 这种动词路径。
- 方法语义要对：GET 安全且幂等；PUT 整体替换、幂等；PATCH 部分更新；DELETE 幂等；POST 创建。**本该幂等的操作不要用 POST**，或者给 POST 加幂等键（`Idempotency-Key` 请求头，服务端按键去重）。
- 状态码表达真实结果：2xx 成功，4xx 调用方的错，5xx 服务端的错；不要所有情况都返回 200 再在包体里放错误码（项目已有约定除外）。
- **列表接口一律分页**，并给出每页上限；数据量大或会实时插入时用游标分页（见 `ks-backend-postgres`）。
- 接口结构不要照搬数据库表结构，对外字段是契约，表结构是实现。
- 用 OpenAPI 描述接口；对外接口要有限流。

**GraphQL**

- 先设计 schema 再写 resolver；用 DataLoader 批量加载避免 N+1；按查询复杂度和深度设限。
- mutation 返回结构化的错误字段；列表用游标分页；字段下线用 `@deprecated` 逐步淘汰。

**版本和兼容**

- 从第一天就想好怎么做不兼容变更（URL 版本 `/v1`、请求头版本二选一，全项目统一）。
- 兼容的变更：新增可选字段、新增接口。不兼容的变更：删字段、改字段类型或含义、新增必填参数、改错误码。不兼容变更要么升版本，要么先标记废弃、给客户端迁移时间再删。
- 改接口时 grep 所有调用方和客户端（含移动端旧版本），在报告里写明兼容性影响。

## 2. 错误处理

- **区分两类错误**：可预期的（参数非法、资源不存在、权限不足、限流）用明确的错误类型或 Result 返回，不刷错误日志；不可预期的（程序 bug、依赖崩溃）记录完整上下文后向上抛。
- **在能处理的那一层才捕获**。不要 `catch (Exception)` 一把抓；不要空的 catch；不要既记日志又重新抛出导致重复日志。
- **包装外部错误时保留原因链**（`raise ... from e`、`Caused by`），带上关键参数（订单号、金额），不带密码和令牌。
- **对外错误格式统一**：机器可读的错误码、给人看的说明、怎么解决；不暴露堆栈和内部细节。
- **资源一定释放**：`finally`、`with`、`use`、`defer`。
- **重试只对可重试的错误**（超时、503、连接重置），用指数退避加随机抖动并设上限；只重试幂等操作；连续失败用熔断保护下游。
- 所有外部调用都要有超时。
- 异步代码里的错误不能丢（未处理的 Promise 拒绝、没人 await 的协程）。

## 3. 认证与授权

- 认证（你是谁）和授权（你能做什么）分开实现。**每个接口都做资源级授权**：这条数据是不是这个用户的，不只是"已登录"。
- 密码用 bcrypt 或 argon2 哈希，绝不明文或可逆加密存储。
- 访问令牌短期有效（15 到 30 分钟），配合刷新令牌；令牌必须有过期时间。
- 浏览器端令牌放 `HttpOnly; Secure; SameSite` 的 Cookie，不放 localStorage；用 Cookie 会话时要防 CSRF。
- 登录、注册、找回密码接口限流；密码重置令牌一次性且有过期时间。
- 只在服务端做权限判断，客户端的检查只是体验。
- 记录安全事件（登录失败、权限拒绝），日志里不出现密码和令牌。
- 能用成熟的方案（OAuth2/OpenID Connect、框架自带的鉴权模块）就不要自己造。

## 4. 零停机迁移（扩展-收缩）

线上表的结构变更要保证"新旧两版代码同时运行时都不出错"，分几次发布：

1. **扩展**：只做向后兼容的变更，比如新增可空列或带默认值的列、新建表。
2. **双写和回填**：新代码同时写新旧两处；分批回填历史数据（每批小事务，避免长锁和复制延迟）。
3. **切读**：读改到新列，观察一段时间。
4. **收缩**：确认没有代码再用旧列后，再单独发布一次删除旧列。

- 改列名、改类型都按上面四步走，不要一条 `rename`/`alter type` 直接上线。
- 大表加索引用 `create index concurrently`；大表加约束先 `not valid` 再 `validate`。
- 每个迁移写好回滚（down），并在空库上从头跑一遍全部迁移验证。
- 想清楚发布顺序：先跑迁移还是先发代码，两种顺序下旧代码和新代码都不能坏。

## 来源

提炼自 [wshobson/agents](https://github.com/wshobson/agents) 的 `plugins/backend-development/skills/api-design-principles`、`plugins/developer-essentials/skills/error-handling-patterns`、`plugins/developer-essentials/skills/auth-implementation-patterns`、`plugins/framework-migration/skills/database-migration`（Seth Hobson，MIT），用中文重写并补充了扩展-收缩迁移的完整步骤。
