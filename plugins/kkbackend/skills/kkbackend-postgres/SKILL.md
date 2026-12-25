---
name: kkbackend-postgres
description: "PostgreSQL best practices: indexes, queries, connections, RLS, schema, locking. Use for table design, SQL or slow queries; to change a live table, load kkbackend-api too."
---

# PostgreSQL best practices

Use with `kktdd`, `kkverify`: performance claims rest on `EXPLAIN ANALYZE`, not guesses; DB tests run on real Postgres. Check top-down by priority.

## 1. Queries and indexes (critical)

- **Index columns used in WHERE and JOIN**, else big tables full-scan.
- **Composite index for multi-column filters**: equality columns first, range columns last. Leftmost prefix: `(status, created_at)` serves status-only queries, not created_at-only.
- **Covering index**: when a query needs few columns, add them with `INCLUDE (...)` for index-only scans.
- **Partial index**: when queries always carry the same condition (e.g. `deleted_at is null`), create `... where deleted_at is null` — smaller, faster.
- **Right index type**: B-tree default; GIN for JSONB containment (`@>`); BRIN for large time-ordered append tables; hash only for equality-only.

## 2. Connection management (critical)

- **Always pool** (PgBouncer or platform pool); each connection costs 1–3MB. Pool size ≈ CPU cores × 2 + disks, e.g. ~10 for 4 cores.
- Transaction mode for most apps; session mode when prepared statements or temp tables are needed.
- **No named prepared statements in transaction mode** (next request may get another connection): use the driver's unnamed prepares (most ORM defaults), or disable prepares (Node `pg`: give queries no `name`; postgres.js: `prepare: false`; JDBC: `prepareThreshold=0`), or use session mode.
- **Don't blindly raise `max_connections`**; size by memory.
- **Idle timeouts**: `idle_in_transaction_session_timeout` (e.g. 30s) for idle-in-transaction, `idle_session_timeout` for fully idle; with a pool, configure on the pool.

## 3. Security and RLS (critical)

- **Least privilege**: app doesn't connect as superuser, no `grant all`; grant only needed tables and operations.
- **Enable RLS on multi-tenant data**, enforcing per-user visibility in the DB, not just app-side `where user_id = ?`.
- **Wrap functions in RLS policies in `select`**: `using ((select auth.uid()) = user_id)` evaluates once; otherwise per row, 100×+ slower on big tables.
- Complex permission checks: `security definer` functions in a private schema, `search_path = ''`, still verify caller identity inside, revoke execute from public.
- **Index every column used by RLS policies.**

## 4. Schema design (high)

- **Types**: IDs `bigint` not `int`; strings `text` (unless a length limit is truly needed); times `timestamptz` not `timestamp`; money `numeric` not float; `boolean`; enums as `text` + check constraint or enum type.
- **Primary keys**: single DB `bigint generated always as identity` (more standard than `serial`); exposed or distributed IDs: time-ordered UUIDv7 or ULID; **never random UUIDv4 as PK** (scattered inserts, index fragmentation).
- **Index FK columns manually**; Postgres doesn't, so JOINs and cascade deletes are slow otherwise.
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

- Slow queries: `EXPLAIN (ANALYZE, BUFFERS)` for the real plan.
- Enable `pg_stat_statements` to find the costliest and most frequent queries.
- Stale stats cause bad plans: `ANALYZE` after bulk changes; confirm autovacuum works.

## 8. Advanced (low)

- Text search: `tsvector` + GIN; `like '%word%'` can't use indexes.
- JSONB containment: GIN index; single-key lookups: expression index.

## Review format

Each finding: `file:line` or SQL snippet — category — at what data volume/concurrency it breaks — fixed SQL or migration — verify command (`EXPLAIN ANALYZE` before/after).

## Sources

Distilled from [supabase/agent-skills](https://github.com/supabase/agent-skills) `skills/supabase-postgres-best-practices` (Supabase, MIT); rewritten, keeping the original categories and priorities.
