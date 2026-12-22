---
name: ks-backend-postgres
description: PostgreSQL 最佳实践，按影响排序：查询与索引、连接管理、安全与行级安全（RLS）、表结构设计、并发与锁、数据访问模式、监控诊断、进阶特性。在建表改表、选列类型、写迁移、写或优化 SQL、加索引、配置连接池、设计 RLS 策略、排查慢查询时使用（不限 Supabase，任何 Postgres 都适用）。提炼自 supabase/agent-skills 的 supabase-postgres-best-practices。Use for any Postgres schema, query or migration work.
---

# PostgreSQL 最佳实践

和 `ks-tdd`、`ks-verify` 一起用：性能结论以 `EXPLAIN ANALYZE` 为准，不靠猜；数据库测试在真实的 Postgres 上跑。按优先级从上往下查。

## 1. 查询与索引（最关键）

- **WHERE 和 JOIN 用到的列要有索引**，否则大表全表扫描。
- **多列过滤用复合索引**，列顺序：等值条件的列在前，范围条件的列在后。最左前缀规则：`(status, created_at)` 能用于只按 status 查，不能用于只按 created_at 查。
- **覆盖索引**：查询只需要少数几列时用 `INCLUDE (...)` 把它们放进索引，走仅索引扫描。
- **部分索引**：查询总带同一个条件（如 `deleted_at is null`）时，建 `... where deleted_at is null` 的部分索引，更小更快。
- **选对索引类型**：B-tree 是默认；JSONB 包含查询（`@>`）用 GIN；按时间顺序写入的大表用 BRIN；只有等值查询可考虑 hash。

## 2. 连接管理（最关键）

- **一定要用连接池**（PgBouncer 或平台自带的池），每个 Postgres 连接占 1 到 3MB 内存。池大小参考 CPU 核数 × 2 加磁盘数，比如 4 核约 10。
- 池模式：事务模式适合大多数应用；会话模式用于需要预编译语句或临时表的场景。
- **事务模式下不要用具名预编译语句**（下一个请求可能拿到另一个连接）：用驱动的匿名预编译（多数 ORM 默认如此），或关闭预编译（Node `pg` 设 `prepare: false`，JDBC 设 `prepareThreshold=0`），或改用会话模式。
- **不要盲目调高 `max_connections`**，按内存算。
- **设空闲超时**：`idle_in_transaction_session_timeout`（如 30s）回收事务中空闲的连接，`idle_session_timeout` 回收完全空闲的连接；用连接池时在池上配置。

## 3. 安全与行级安全（最关键）

- **最小权限**：应用不用超级用户连接，不 `grant all`，只授予需要的表和操作。
- **多租户数据启用 RLS**，在数据库层保证用户只能看到自己的数据，不只靠应用代码里的 `where user_id = ?`。
- **RLS 策略里的函数包一层 `select`**：`using ((select auth.uid()) = user_id)` 只算一次，否则每行调用一次，大表慢上百倍。
- 复杂的权限判断写成 `security definer` 函数，放在私有 schema、设置 `search_path = ''`、在函数内部仍校验调用者身份，并撤销公共角色的执行权限。
- **RLS 策略用到的列都要建索引。**

## 4. 表结构设计（高）

- **列类型**：ID 用 `bigint` 不用 `int`；字符串用 `text`（除非真要限制长度）；时间用 `timestamptz` 不用 `timestamp`；金额用 `numeric` 不用浮点；布尔用 `boolean`；枚举用 `text` 加 check 约束或枚举类型。
- **主键**：单库用 `bigint generated always as identity`（比 `serial` 更标准）；要对外暴露或分布式生成时用时间有序的 UUIDv7 或 ULID，**不要用随机的 UUIDv4 做主键**（插入分散，索引碎片化）。
- **外键列要手动建索引**，Postgres 不会自动建，否则 JOIN 和级联删除很慢。
- **标识符全部小写**，不要用带引号的混合大小写（`"userId"`），否则每处都得加引号，ORM 和工具也容易出错。
- **迁移里加约束**：Postgres 没有 `add constraint if not exists`，要写成先查 `pg_constraint` 再加的幂等形式。
- 超大表（按时间增长的事件、日志）考虑分区。

## 5. 并发与锁（中高）

- **事务尽量短**：校验和外部调用（支付、HTTP）放在事务外面，事务里只做真正的更新；用 `statement_timeout` 防止失控查询。
- **固定加锁顺序防死锁**：多个事务都要锁多行时，按同一顺序（比如按 id 升序）加锁。
- **队列消费用 `for update skip locked`**，多个工作进程互不等待。
- 应用级互斥用 advisory lock，不要为了加锁专门建表插行。

## 6. 数据访问模式（中）

- **消除 N+1**：循环里一条条查改成一次用数组（`= any($1)`）或 JOIN 查完。
- **批量插入**：多行写进一条 `insert ... values (...), (...)`，大批量用 `COPY`。
- **插入或更新用 `insert ... on conflict do update`**，不要先查再插（并发下会竞态）。
- **分页用游标（keyset）**：`where id > $last order by id limit 20`，多列排序时游标包含所有排序列 `where (created_at, id) > ($1, $2)`；不要用深 `OFFSET`，越往后越慢。

## 7. 监控与诊断（中低）

- 慢查询用 `EXPLAIN (ANALYZE, BUFFERS)` 看真实执行计划，不靠猜。
- 开启 `pg_stat_statements` 找出最耗时和最频繁的查询。
- 统计信息过期会让优化器选错计划：大批量变更后 `ANALYZE`，确认 autovacuum 正常工作。

## 8. 进阶（低）

- 文本搜索用 `tsvector` 加 GIN 索引，`like '%词%'` 用不上索引。
- JSONB 包含查询建 GIN 索引；只查某个键时可以对表达式建索引。

## 审查格式

每条：`文件:行` 或 SQL 片段 — 属于哪一类 — 在什么数据量或并发下出问题 — 改后的 SQL 或迁移 — 用什么命令验证（`EXPLAIN ANALYZE` 前后对比）。

## 来源

提炼自 [supabase/agent-skills](https://github.com/supabase/agent-skills) 的 `skills/supabase-postgres-best-practices`（Supabase，MIT），用中文重写，分类和优先级沿用原作。
