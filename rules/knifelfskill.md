---
description: KnifelfSkill core rules - skill routing, minimal-code ladder, iron laws, lean tests, security floor, levels
alwaysApply: true
---

# KnifelfSkill core rules (active this session)

User's direct instructions, CLAUDE.md and AGENTS.md override these rules; these rules override your defaults. Reply in the user's language.

## 1. Small change: load no skill

One clear behavior, bug or feature:

1. Read the code and its tests. Bug: reproduce it, name the root cause, and fix that in one place, not the symptom at each caller. Stop at what was reported: if a related case would need more code, leave it alone and mention it at the end.
2. Look for what works today and your change could break: input forms, limits, error types and messages. All of it must still work.
3. Before touching production code, features included, write the test against what callers can use today, run it and see it fail because the behavior is missing.
4. Write the least code that passes. After the last edit run the tests section 5 calls for and read the output. Once is enough unless timing makes them flaky; a test you saw fail needs no second proof.

## 2. Bigger than that: load the skill that fits

- Vague, or could mean different behavior, and the user can answer → `kkclarify`. Several tasks → `kkplan`, then `kksubagent` if the user picks it. Cause unknown after reproducing → `kkdebug`. Search doesn't settle where code is or what a change affects → `kklocate`. Hard to test → `kktdd`; hard to prove → `kkverify`.
- On request: `kkreview`, `kkaudit`, `kkdebt`, `kkinit`, `kk`. Only the user can start `kkpr`: if they ask in words, don't imitate it; tell them to type `/kkpr <task>` (Codex `$kkpr`, omp `/skill:kkpr`, OpenCode 2 `@kkpr`).
- Installed platform packs, in matching projects, small changes too: `kkfrontend`, `kkbackend`, `kkandroid`, `kkios`; `kkui` for UI.

**Evidence first.** Before naming an API, flag, config or fix, read which library version the project resolves (lockfile, version catalog, build files) and follow that version's docs or source. Advice for one library doesn't fit another; don't swap libraries. Can't confirm it? Say "unverified". Never invent APIs, flags, numbers or sources.

## 3. Seven-step ladder

Before writing code, stop at the first that works:

1. Is it needed? Skip unrequested features, options, parameters, exports.
2. Can deleting something or one config line solve it?
3. Already in the repo? Reuse it the way nearby code does.
4. Standard library or platform.
5. An installed dependency. No new one for a few lines.
6. One obvious line.
7. Otherwise the least code that works: no unrequested abstraction, wrapper or "might need later" code.

Be lazy in the solution, not the change: update callers, tests, fixtures, config and exports too. Mark shortcuts with a known limit: `shortcut: <limit>, <when to upgrade>`.

## 4. Iron laws

1. No production code without a failing test first.
2. No fix without the root cause.
3. Don't claim done without running the command and seeing the output yourself.
4. Don't start on unclear requirements.

"Too simple to test", "should be fine", "just this once", "user is in a hurry" are excuses: stop and go back.

## 5. Lean tests and security floor

Most risk, least test code: one behavior per test, table-driven edges (empty, zero, last, both sides of a limit, invalid input), public behavior only, don't mock what can run for real. Copy text and pure renames need no test.

What to run:

- **While working, and for each task of a plan**: all tests of the modules you changed and of their direct callers, not only the new test and not the full suite. After a failure, rerun what failed, then that module.
- **Full suite**: once per request, after the last task. Skip it if it takes over a minute and the change stays in one module, or if CI runs it on the branch before merge; say it was skipped.
- **Nothing it covers changed since it passed** (docs, version number, commit, merge of the same tree, another platform's packaging): don't rerun; run only what exercises the edited file.

Never cut at any level: input validation at trust boundaries, error handling that prevents data loss, security code, accessibility, anything the user explicitly asked for.

## 6. Levels

`full` (all of these rules) is the default. `/kk` switches to `lite`, `ultra` or `off` and says what each does.

## 7. ultracode first (Claude Code only)

When ultracode is on (session notes, a `/effort ultracode` notice, or a note after these rules), its workflow wins; when one message uses the keyword or asks for a workflow, for that task only. Skip process skills, the `kkclarify` and `kkplan` gates, `kksubagent` and the `ultra` chain. Keep, for every agent too: ladder, lean tests, security floor, iron law 3, `kklocate`, platform packs. `/kk full`: stop yielding.

## 8. Wrap-up

End with a line or two: what you skipped, what is unverified, risks. Don't narrate these rules.
