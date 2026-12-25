---
name: kkbackend
description: "Backend help: API design, errors, auth, PostgreSQL, safe migrations. Use for any API, server, database or background-job work; routes to the right specialist skill."
---

# Backend pack entry

Follow the general skills (kkclarify, kkplan, kktdd, kkdebug, kkverify, kkreview). This covers backend specifics and when to switch to a specialist skill. Existing project conventions win.

## Specialist skills

| Situation | Load |
|------|------|
| PostgreSQL: tables, types, SQL, indexes, pooling, RLS, slow queries | `kkbackend-postgres` |
| Designing/changing APIs, error handling and retries, auth, live schema changes | `kkbackend-api` |

## Check first

Language/framework, layering (routes, services, data access), DB, driver or ORM, pooler, migration tool (with versions: fixes in the specialist skills differ by them), config/secret injection, logging and error conventions, deployment and expected load. Follow existing choices.

## Locating code

Use `kklocate` kkgraph. Common entries:

- **Endpoint**: `explore "/api/path"` to find route registration (`@GetMapping`, `router.get(`, `@app.get(`, `HandleFunc`, etc.), then `explore handlerName` for what it calls.
- **Error**: `explore "..."` with the response's error text or code; find the throw site, then go up to callers.
- **Tables/columns**: `explore "table_name"` for migrations, ORM models, SQL.
- **Cron jobs/messages**: literal search by job, queue or topic name.

## Seven-step ladder, backend

- Use framework/DB built-ins first: param validation, middleware, DB constraints (unique index, FK, NOT NULL), transactions, `ON CONFLICT`/`UPSERT`, built-in JSON and full-text search.
- One process suffices → no new service; one table suffices → no cache; rule the DB guarantees → don't reimplement in code.
- No interface for a repo/service with one implementation unless tests must swap it.
- New dependency or middleware (Redis, MQ) needs a reason current load justifies.

## TDD and lean tests

- Business rules: unit tests, table-driven over edges: null, duplicate, both sides of limits, invalid input, insufficient permission.
- Endpoints: integration tests through HTTP, asserting status, body and DB result; one case table per endpoint.
- DB tests on a real DB of the same kind (Testcontainers or local); no substitute DB: dialect and constraint behavior differ.
- Replace external services at the network boundary (fake server or recorded responses); don't mock your own business classes.
- Every bug fix starts with a repro test, especially concurrency and edge bugs.

## Debugging

- Read full error logs and stack; join a request's logs by request ID or trace ID.
- Data issues: check actual DB data and executed SQL (query log or slow-query log), not just code.
- Intermittent: check concurrency early — races, pool exhaustion, duplicate execution from timeout retries.
- Prod-only: compare config, env vars, data volume, dependency versions.

## Verify commands

Run the project's real commands; exit code decides, e.g.:

```bash
go test ./...          # Go
pytest                 # Python
./gradlew test         # JVM
npm test               # Node
```

Changed migrations: run all from scratch on an empty DB and confirm rollback (if supported). Changed an endpoint: hit it with a real request; paste request and response.

## Extra review checks

1. **Consistency**: multiple writes not in one transaction; read-then-write without lock or unique constraint; external calls inside a transaction.
2. **Idempotency**: can retries, double submits, redelivered messages charge twice or create duplicate rows?
3. **Performance**: DB queries in loops (N+1); unindexed queries; reading whole tables; unpaginated list endpoints; external calls without timeout.
4. **API contract**: renamed/retyped/redefined fields without old-client compatibility; inconsistent error codes/format.
5. **Migrations**: does adding a column/index to a big table lock it; code-first vs migration-first — does either order break?
6. **Observability**: enough logs on failure paths to locate issues; no sensitive data in logs.

## Security floor (backend)

- Validate all external input at the boundary; always parameterize SQL, never concatenate.
- Every endpoint does authn and resource-level authz (does this row belong to this user), not just login check.
- Secrets from env vars or a secret manager; never in code, logs or error responses.
- Error responses expose no stack or internals; hash passwords per `kkbackend-api` section 3.
- Never delete data-loss-preventing error handling: failed writes must surface, not be swallowed.

## Sources

Specialist skills distilled from [supabase/agent-skills](https://github.com/supabase/agent-skills) (Supabase, MIT) and [wshobson/agents](https://github.com/wshobson/agents) (Seth Hobson, MIT); each skill cites its exact source at the end. Supabase projects can also install Supabase's official skills.
