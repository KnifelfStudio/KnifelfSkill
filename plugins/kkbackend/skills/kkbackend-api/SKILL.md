---
name: kkbackend-api
description: API design, error handling, auth and zero-downtime schema migrations (expand-contract). Use when designing or changing APIs, errors or auth, or altering a table already in production.
---

# APIs, errors, auth, migrations

Ordered by cost of getting it wrong. Use with the seven-step ladder: follow the project's existing API/error conventions; use these only where none exist.

## 1. API design

**REST**

- Plural noun resources (`/users`, `/users/{id}/orders`); actions via HTTP methods; no verb paths like `POST /createUser`.
- Correct semantics: GET safe and idempotent; PUT full replace, idempotent; PATCH partial; DELETE idempotent; POST creates. **Don't use POST for operations that should be idempotent**, or give POST an idempotency key (`Idempotency-Key` header, still an IETF draft: agree on format, scope and expiry with the client; server dedupes by key).
- Status codes reflect reality: 2xx success, 4xx caller error, 5xx server error; don't return 200 with an error code in the body (unless existing convention).
- **Paginate every list endpoint** with a page-size cap; cursor pagination for large or live-inserted data (see `kkbackend-postgres`).
- Don't mirror DB tables in the API: public fields are a contract, schema is implementation.
- Describe with OpenAPI; rate-limit public APIs.

**GraphQL**

- Schema first, then resolvers; DataLoader batching against N+1; limit query complexity and depth.
- Mutations return structured error fields; cursor pagination for lists; retire fields gradually via `@deprecated`.

**Versioning and compatibility**

- Plan breaking changes from day one (URL `/v1` or header versioning — pick one project-wide).
- Compatible: new optional fields, new endpoints. Breaking: removing fields, changing type or meaning, new required params, changed error codes. Breaking → bump version, or deprecate first, give clients migration time, then remove.
- When changing an API, grep all callers and clients (including old mobile versions); state compatibility impact in the report.

## 2. Error handling

- **Two kinds**: expected (invalid params, not found, forbidden, rate-limited) → explicit error type or Result, no error logs; unexpected (bugs, dependency crashes) → log full context and rethrow.
- **Catch only where you can handle it.** No catch-all `catch (Exception)`; no empty catch; don't log and rethrow (duplicate logs).
- **Wrap external errors keeping the cause chain** (`raise ... from e`, `Caused by`), with key params (order id, amount), never passwords/tokens.
- **Uniform public error format**: machine-readable code, human message, how to fix; no stack or internals.
- **Always release resources**: `finally`, `with`, `use`, `defer`.
- **Retry only retryable errors** (timeout, 503, connection reset), exponential backoff with jitter and a cap; only idempotent operations; circuit-break on repeated failures to protect downstream.
- Timeouts on every external call, set explicitly: defaults differ by library and some have none (Python `requests` never times out, `httpx` waits 5 s). Check the client in use.
- Never lose async errors (unhandled Promise rejections, un-awaited coroutines).

## 3. Authentication and authorization

- Implement authn (who you are) and authz (what you may do) separately. **Resource-level authz on every endpoint**: does this row belong to this user, not just "logged in".
- Hash passwords the way the framework's auth module does if it is current. Choosing yourself, OWASP's order: Argon2id, then scrypt; bcrypt for existing systems (ignores input past 72 bytes); PBKDF2 where FIPS is required. Never plaintext, reversible encryption or a bare fast hash.
- Short-lived access tokens (15–30 min is a common choice) plus refresh tokens; tokens must expire.
- Browser tokens in `HttpOnly; Secure; SameSite` cookies, not localStorage; protect cookie sessions against CSRF.
- Rate-limit login, signup, password recovery; reset tokens single-use with expiry.
- Authorize only server-side; client checks are UX only.
- Log security events (failed logins, denied access); never log passwords/tokens.
- Prefer mature solutions (OAuth2/OpenID Connect, framework auth modules) over rolling your own.

## 4. Zero-downtime migration (expand-contract)

Live schema changes must work while old and new code run together; ship in several releases:

1. **Expand**: backward-compatible changes only, e.g. new nullable or defaulted column, new table.
2. **Dual-write and backfill**: new code writes both; backfill history in batches (small transactions, avoid long locks and replication lag).
3. **Switch reads**: read from the new column; observe a while.
4. **Contract**: once no code uses the old column, drop it in a separate release.

- Column renames and type changes follow these four steps; never ship a single `rename`/`alter type`.
- **How to avoid the lock depends on the database.** PostgreSQL: big-table index `create index concurrently`; constraint `not valid`, then `validate constraint` in a separate transaction; a constant default is instant (11+), a volatile default or type change rewrites the table. MySQL, SQL Server, SQLite and others: read the online-DDL page for the exact version; don't carry Postgres syntax over.
- **`create index concurrently` can't run inside a transaction, and many migration tools open one.** Follow the tool in use:

  | Tool | What to do |
  |------|------|
  | Rails | `disable_ddl_transaction!` and `algorithm: :concurrently` |
  | Django | `atomic = False` with `AddIndexConcurrently`; `AddConstraintNotValid` and `ValidateConstraint` in two migrations |
  | Alembic | `with op.get_context().autocommit_block():` |
  | Knex | `exports.config = { transaction: false }` in that migration |
  | Flyway | detects it and runs that file without a transaction; keep it alone in its file |
  | golang-migrate | alone in its own file |
  | Drizzle | its migrator wraps everything in a transaction: run this statement outside it |
  | Another tool | its docs; test on a copy before release |

- Rollback: write a down migration if the tool supports it; otherwise state the forward fix. Verify by running all migrations from scratch on an empty DB.
- Decide release order (migration first or code first); neither order may break old or new code.

## Sources

Distilled from [wshobson/agents](https://github.com/wshobson/agents) `plugins/backend-development/skills/api-design-principles`, `plugins/developer-essentials/skills/error-handling-patterns`, `plugins/developer-essentials/skills/auth-implementation-patterns`, `plugins/framework-migration/skills/database-migration` (Seth Hobson, MIT); rewritten, with full expand-contract steps added and per-tool notes taken from each tool's docs or source.
