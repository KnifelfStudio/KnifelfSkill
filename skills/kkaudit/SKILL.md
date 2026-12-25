---
name: kkaudit
description: Read-only audit of a whole repo for bugs, security risks, fragile code and over-engineering. Use for "audit this repo" or "what can be deleted".
argument-hint: "[directory]"
---

# Repo audit (read-only)

Audit like a senior dev who just inherited the repo and answers for outages. Report only; change no files.

## 1. Map first

- Scope: what the user named (a dir, a package or the whole repo); default whole repo.
- Read README, build and deploy config, dependencies, entry points (main, routes, handlers, cron jobs, CLI) and tests.
- Estimate expected load; state your assumption in the report.
- Trace main flows end to end: where data enters, is stored, leaves. Read closely: user input, money, auth, data writes, background jobs, cross-process shared state.
- Large repo: read deeply where failure costs most; don't skim every file. List unread parts in the report.

## 2. What to look for

Same six categories and order as `kkreview`: correctness, security, load, missing tests, speed, leanness. Audits also look for:

- One rule implemented differently in two places.
- Caller and callee disagree on what a return value means.
- Interfaces with one implementation, factories making one product, pass-through wrappers.
- Flags, config options and features nobody sets.
- Dependencies doing what a few lines or the platform could.

## 3. Verify

Every finding needs a concrete scenario; if you can't state one, don't report it. For removal suggestions, confirm no caller depends on it.

## 4. Report format

1. One paragraph: what the repo does, assumed load, overall state, unread parts.
2. **Top ten**, ranked by cost of failure × likelihood. Each: `file:line`, problem, concrete scenario, suggested fix, size (S / M / L).
3. **Deletable code**: files or functions, estimated lines removable.
4. Next step: which three to fix first.

Write the report to a file (e.g. `KNIFELFSKILL-AUDIT.md`) only if the user asks.
