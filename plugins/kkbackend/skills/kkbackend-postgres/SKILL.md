---
name: kkbackend-postgres
description: "PostgreSQL best practices: indexes, queries, connections, RLS, schema, locking. Use for table design, SQL or slow queries; to change a live table, load kkbackend-api too."
---

# PostgreSQL best practices

Use with `kktdd`, `kkverify`: performance claims rest on `EXPLAIN ANALYZE`, not guesses; DB tests run on real Postgres. Check top-down by priority.

First find out what is really in use: server version (`select version()`), managed platform, pooler and its mode, driver or ORM and its version. Several answers below change with them.

## 1. Queries and indexes (critical)

- **Index columns used in WHERE and JOIN** when the query returns a small part of a big table; when it returns most rows, a sequential scan is right.
- **Composite index for multi-column filters**: equality columns first, range columns last. Leftmost prefix: `(status, created_at)` serves status-only queries well, created_at-only badly: it reads the whole index. PostgreSQL 18+ can skip-scan when the first column has few distinct values; confirm in the plan.
- **Covering index**: when a query needs few columns, add them with `INCLUDE (...)` for index-only scans.
- **Partial index**: when queries always carry the same condition (e.g. `deleted_at is null`), create `... where deleted_at is null` — smaller, faster.
- **Right index type**: B-tree default; GIN for JSONB containment (`@>`); BRIN for large time-ordered append tables; hash only for equality-only.

## 2. Connection management (critical)

- **Always pool** (driver pool, PgBouncer or platform pool); every connection is a server process with its own memory. Starting point for pool size: CPU cores × 2 + disks, ~10 for 4 cores; then load-test.
- Transaction mode for most apps; session mode when the app needs session state: SQL-level `PREPARE`, temp tables that outlive a transaction, `LISTEN`, session advisory locks, `SET`.
- **Prepared statements in transaction mode depend on the pooler, then on the driver.** SQL-level `PREPARE` never works there. Protocol-level named ones (what drivers use):

  | Pooler | Named prepared statements |
  |------|------|
  | PgBouncer 1.21+ with `max_prepared_statements` > 0 (default since 1.24) | work, leave the driver alone |
  | PgBouncer < 1.21, or that setting at 0 | fail: turn them off in the driver |
  | Supabase shared pooler, transaction mode | not supported: turn them off |
  | Another pooler | its docs for that version |

  Turning them off: node-postgres: give queries no `name` (unnamed is the default); postgres.js and Drizzle on it: `prepare: false`; JDBC: `prepareThreshold=0`; psycopg 3: `prepare_threshold=None`; asyncpg: `statement_cache_size=0`; Prisma: `pgbouncer=true` in the URL, not needed with PgBouncer 1.21+. Any other driver or ORM: its docs; don't assume a default.
- **Don't blindly raise `max_connections`**; size by memory.
- **Idle timeouts**: `idle_in_transaction_session_timeout` (e.g. 30s) for idle-in-transaction, `idle_session_timeout` (PostgreSQL 14+) for fully idle; with a pool, configure on the pool.

## 3. Security and RLS (critical)

- **Least privilege**: app doesn't connect as superuser, no `grant all`; grant only needed tables and operations.
- **Enable RLS on multi-tenant data**, enforcing per-user visibility in the DB, not just app-side `where user_id = ?`.
- **Wrap functions in RLS policies in `select`**: `using ((select auth.uid()) = user_id)` evaluates once; written bare it can run per row (7× slower in a 1M-row test, more for heavier functions). Only when the result doesn't depend on the row.
- **Table owners, superusers and `BYPASSRLS` roles skip RLS.** Connect as another role, or `alter table ... force row level security` for the owner; test policies as the app's role.
- Complex permission checks: `security definer` functions in a private schema, `search_path = ''`, still verify caller identity inside, revoke execute from public.
- **Index every column used by RLS policies.**

## 4. Schema design (high)

- **Types**: IDs `bigint` not `int`; strings `text` (unless a length limit is truly needed); times `timestamptz` not `timestamp`; money `numeric` not float; `boolean`; enums as `text` + check constraint or enum type.
- **Primary keys**: single DB `bigint generated always as identity` (more standard than `serial`); exposed or distributed IDs: time-ordered UUIDv7 (`uuidv7()` built in from PostgreSQL 18, a library or app code before) or ULID; **avoid random UUIDv4 as the PK of a big table**: inserts scatter over the index (1M rows: 2.8× the insert time and 1.8× the index size of `bigint`). Fine for small tables.
- **Index FK columns manually**; Postgres doesn't, so JOINs and cascade deletes scan the table otherwise.
- **All-lowercase identifiers**; no quoted mixed case (`"userId"`) — needs quotes everywhere and breaks ORMs/tools.
- **Constraints in migrations**: no `add constraint if not exists`; write idempotently by checking `pg_constraint` first.
- **Changing a live table** (rename, type change, big-table index or constraint): follow `kkbackend-api` section 4, expand-contract.
- Partition very large tables (time-growing events, logs).

## 5. Concurrency and locking (medium-high)

- **Short transactions**: validation and external calls (payments, HTTP) outside; only real updates inside; `statement_timeout` against runaway queries.
- **Fixed lock order against deadlocks**: when transactions lock multiple rows, lock in the same order (e.g. id ascending).
- **Queue consumers use `for update skip locked`** so workers don't wait on each other.
- App-level mutex: advisory locks, not a table with inserted rows.

## 6. Data access patterns (medium)

- **Kill N+1**: replace per-row queries in loops with one query using arrays (`= any($1)`) or JOIN.
- **Batch inserts**: multiple rows in one `insert ... values (...), (...)`; `COPY` for bulk.
- **Upsert with `insert ... on conflict do update`**, not select-then-insert (races).
- **Keyset pagination**: `where id > $last order by id limit 20`; with multi-column sort the cursor includes all sort columns `where (created_at, id) > ($1, $2)`; no deep `OFFSET` (slower the further you go).

## 7. Monitoring and diagnosis (medium-low)

- Slow queries: `EXPLAIN (ANALYZE, BUFFERS)` for the real plan (18+ includes BUFFERS by itself). ANALYZE executes the statement: wrap writes in a transaction and roll back.
- Enable `pg_stat_statements` to find the costliest and most frequent queries.
- Stale stats cause bad plans: `ANALYZE` after bulk changes; confirm autovacuum works.

## 8. Advanced (low)

- Text search: `tsvector` + GIN for words; `like '%word%'` can't use a B-tree, but a GIN or GiST index from the `pg_trgm` extension serves it.
- JSONB containment: GIN index; single-key lookups: expression index.

## Review format

Each finding: `file:line` or SQL snippet — category — at what data volume/concurrency it breaks — fixed SQL or migration — verify command (`EXPLAIN ANALYZE` before/after).

## Sources

Distilled from [supabase/agent-skills](https://github.com/supabase/agent-skills) `skills/supabase-postgres-best-practices` (Supabase, MIT); rewritten, keeping the original categories and priorities. Corrected against the PostgreSQL and PgBouncer docs and local tests on PostgreSQL 16.
