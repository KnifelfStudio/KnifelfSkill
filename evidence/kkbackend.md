# kkbackend 依据清单

查证日期：2026-12-25。结论的含义见 [README.md](README.md)。

## kkbackend

| 说法 | 结论 | 依据 |
|------|------|------|
| 数据库测试用同类真库 | 属实 | 方言和约束行为不同，见 PostgreSQL 各项实测 |
| "密码用 bcrypt 或 argon2" | 有误，已改 | 改为指向 kkbackend-api 里按 OWASP 顺序写的规则 |
| 分层、测试、审查清单、偶发问题先看并发 | 约定，不是事实 | 流程选择 |

## kkbackend-postgres

| 说法 | 结论 | 依据 |
|------|------|------|
| "事务模式下不能用具名预处理语句" | 有误，已改 | 实测 PgBouncer 1.22：max_prepared_statements=0 时 40/100 次报错，设为 100 时 0 次；SQL 级 PREPARE 仍报错。1.21 起支持、1.24 起默认开（PgBouncer 文档）。改成按连接池分 |
| "多数 ORM 默认用未命名语句" | 没依据，已删或改口 | 没有依据，已删 |
| 关掉预处理的写法只有三种 | 分库或版本，已补 | 按驱动补全：node-postgres、postgres.js、Drizzle、JDBC、psycopg、asyncpg、Prisma（各自文档或源码；Supabase 连接文档） |
| "like '%word%' 用不了索引" | 有误，已改 | 实测：装 pg_trgm 后走位图索引扫描 |
| "(status, created_at) 不能服务只按 created_at 的查询" | 有误，已改 | 实测会用，但要读完整个索引；18 起有跳跃扫描（发布说明） |
| "RLS 里不包 select 慢 100 倍以上" | 没依据，已删或改口 | 实测 100 万行：289 ms 对 41 ms，约 7 倍。数字已换成实测值 |
| 没提表的所有者会绕过 RLS | 有误，已改 | 实测能看到全部行；补上 FORCE ROW LEVEL SECURITY |
| "每个连接 1 到 3 MB" | 没依据，已删或改口 | 实测空闲进程 1.5 到 3.9 MB，随用量变，去掉数字 |
| 连接池大小 = 核数 × 2 + 磁盘数 | 约定，不是事实 | PostgreSQL wiki 的起点公式，已写明要压测 |
| UUIDv7 | 分库或版本，已补 | 18 起内置 uuidv7()，之前要靠库，已补 |
| 随机 UUIDv4 做主键插入分散 | 属实 | 实测 100 万行：3.0 s 对 1.09 s，索引 38 MB 对 21 MB；补上小表没关系 |
| 外键不会自动建索引；INCLUDE 可走仅索引扫描；JSONB @> 要 GIN；表达式索引可用 | 属实 | 实测 |
| 没有 add constraint if not exists；skip locked 可用 | 属实 | 实测 |
| 大 OFFSET 越翻越慢 | 属实 | 实测偏移 90 万：39.8 到 92 ms，键集分页 0.28 ms |
| idle_session_timeout、EXPLAIN 带 BUFFERS | 分库或版本，已补 | 前者 14 起；后者 18 起默认带。已写明 |
| "WHERE 和 JOIN 的列都要建索引" | 有误，已改 | 取大部分行时顺序扫描更合适（PostgreSQL 文档），已限定 |
| security definer 要固定 search_path；RLS 用到的列建索引 | 属实 | PostgreSQL 文档、Supabase 技能 |

## kkbackend-api

| 说法 | 结论 | 依据 |
|------|------|------|
| GET 安全且幂等，PUT、DELETE 幂等 | 属实 | RFC 9110 第 9.2 节 |
| Idempotency-Key 当成标准写 | 分库或版本，已补 | 仍是 IETF 草案（-09，2026-11-21），已写明 |
| "密码用 bcrypt 或 argon2" | 有误，已改 | OWASP：先 Argon2id，再 scrypt，bcrypt 只留给旧系统（72 字节上限），FIPS 用 PBKDF2 |
| 访问令牌 15 到 30 分钟 | 约定，不是事实 | 常见取值，来自 wshobson/agents，已写明 |
| 会话令牌不放 localStorage | 属实 | OWASP HTML5 安全备忘单 |
| "每个外部调用设超时" | 分库或版本，已补 | requests 默认不超时，httpx 默认 5 秒（各自文档），已写明要看所用客户端 |
| 不停机改表只写了 PostgreSQL 的语法 | 分库或版本，已补 | 已限定 PostgreSQL；其他数据库查那一版的在线 DDL 文档 |
| create index concurrently 没说不能在事务里 | 分库或版本，已补 | 实测报错；按迁移工具列出写法：Rails、Django、Alembic、Knex、Flyway、golang-migrate、Drizzle（各自文档或源码）。Prisma 没查到依据，归到"查它的文档" |
| 常量默认值加列很快，易变默认值和改类型要重写表；NOT VALID 后再 VALIDATE | 属实 | 实测 0.9 ms、4.1 s、3.8 s、0.8 ms + 22 ms |
| "每个迁移都要能回滚" | 有误，已改 | 有的工具没有回滚，改成没有时写清向前修复的办法 |
| REST 命名、分页、版本、错误格式、扩张收缩四步 | 约定，不是事实 | 业界做法，来自 wshobson/agents |
