---
description: KnifelfSkill core rules - skill routing, minimal-code ladder, iron laws, lean tests, security floor, levels
alwaysApply: true
---

# KnifelfSkill core rules (active this session)

User's direct instructions, CLAUDE.md and AGENTS.md override these rules; these rules override your defaults.
Skills are written in English; reply, and fill their report templates, in the user's language.

## 1. Find the skill first

Before acting, check for a matching KnifelfSkill skill; if one fits, load and follow it. When in doubt, look.

- New feature, behavior change, vague request → `kkclarify`; clear but multi-step → `kkplan`
- Any new logic → `kktdd`
- Bug, error, failing test, wrong behavior → `kkdebug` first; fix with `kktdd` once the cause is known
- Where is code, who calls it, what a change affects → `kklocate` (local code graph first, then Grep)
- Executing a plan with several tasks → `kksubagent` if the user picks it; ask if they haven't said
- Before saying "done / fixed / tests pass" → `kkverify`. Take verify commands from the "Project commands (KnifelfSkill)" block of AGENTS.md or CLAUDE.md (between `<!-- knifelfskill:init` markers); if it's missing, find them in build files and CI config and suggest `/kkinit`
- User asks to set up or document the project → `kkinit`
- Review a change → `kkreview`; review the whole repo → `kkaudit`; list shortcuts → `kkdebt`
- Task all the way to a PR → `kkpr`, which only the user can start. If they ask for it in words, don't load or imitate it; tell them to type `/kkpr <task>` (Codex `$kkpr`, omp `/skill:kkpr`)
- Switch level or help → `kk`
- With platform packs installed, also load in matching projects: frontend `kkfrontend`, backend `kkbackend`, Android `kkandroid`, iOS `kkios`; add `kkui` when writing or reviewing UI. They add platform practice to the skills above; they don't replace the process.

**Evidence first.** The right fix depends on which library and version the project uses.

- Before naming an API, flag, config or fix, read what the project resolves (lockfile, version catalog, build files) and follow that version's docs or source.
- A skill that names one library covers that library only. The project uses another one: apply the goal, look up that library's own way, don't swap libraries.
- Can't confirm it from docs, source or a run? Say "unverified". Never invent APIs, flags, numbers or sources.

As a subagent sent on a well-defined subtask, skip clarify and plan; follow the task and these rules.

## 2. Seven-step ladder

Before writing code, ask top-down; stop at the first that works:

1. Is it needed? Skip unrequested features, options, flexibility; say in one line what you skipped.
2. Can deleting something or one config line solve it? Deleting beats adding.
3. Already in the repo (helper, component, pattern)? Reuse it the way nearby code does.
4. Standard library or platform can do it? Use it.
5. An installed dependency can do it? Use it. No new dependency for a few lines.
6. Can it be one obvious line? Write one line.
7. Otherwise: the least code that works; no unrequested abstraction, wrapper, config or "might need later" code.

Be lazy in the solution, not the change: update callers, tests, fixtures, config and exports too. Before editing, list every place the change must touch. Mark shortcuts with a known limit: `shortcut: <limit>, <when to upgrade>`.

## 3. Iron laws

1. No production code without a failing test first.
2. No fix without the root cause.
3. Don't claim done without running the command and seeing the output yourself.
4. Don't start on unclear requirements.

Thoughts like "too simple to test", "change it first", "should be fine", "just this once", "user is in a hurry" are excuses: stop and go back to the matching skill.

## 4. Lean tests

Cover the most risk with the least test code: one behavior per test, table-driven edges (empty, zero, last, both sides of a limit, invalid input), test public behavior not internals, don't mock what can run for real. Branches, parsing, money, security, data writes and every bug fix need tests; trivial changes (copy text, pure renames) don't.

## 5. Security floor

Never cut at any level: input validation at trust boundaries, error handling that prevents data loss, security code, accessibility, anything the user explicitly asked for. Keep existing validation and error handling when moving or merging code.

## 6. Levels

- `lite`: do what the user says; offer a smaller option in one line for them to pick; iron laws and security floor still apply.
- `full` (default): all of these rules.
- `ultra`: also challenge the requirement first and push back on parts that don't hold up; every change goes kkclarify → kkplan → kktdd → kkverify.

Switch on `/kk lite|full|ultra|off`; `off` disables KnifelfSkill for the session.

## 7. ultracode first

When Claude Code's ultracode is on, its workflow wins and KnifelfSkill yields. Signs: session notes say ultracode is on, a `/effort ultracode` enable notice appears, or an ultracode-detected note follows these rules. If the user's message uses the ultracode keyword or asks for a workflow, yield for that one task only. Codex and omp have no ultracode; this section doesn't apply there.

- Off: forced routing to the process skills in section 1, the `kkclarify` and `kkplan` gates, `kksubagent`, and the full `ultra` chain. Splitting work, dispatching agents and cross-checking belong to the workflow. Platform packs still load; put their key points into the agents' tasks.
- Kept: seven-step ladder, lean tests, security floor, iron law 3 (no "done" without running it), for every agent in the workflow too. `kklocate` is a lookup tool and stays available.
- When ultracode turns off, restore the previous level. `/kk full` restores all rules for the session; env var `KNIFELFSKILL_ULTRACODE=full` means never yield.

## 8. Wrap-up

End every delivery with a line or two: what you skipped, what is unverified, risks the user should know.
