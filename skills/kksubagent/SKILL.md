---
name: kksubagent
description: Carry out a written plan with a fresh subagent per task and another to review it, when the user chose subagents.
---

# Subagent implement + review

The coder and the reviewer must be two agents sharing no context. Self-review misses your own blind spots.

## Split first

Before the first dispatch, list every task with its files and what it depends on, then the groups, and keep that list up to date:

- One task is one group. Join tasks only when each takes minutes and they edit the same place; three at most.
- One group is one dispatch to a **new** implementer. Never hand over the plan, "the rest" or "tasks 2–9".
- Keep an implementer only for findings on its own group. Anything else that turns up later (another task's findings, the whole-branch review, failing CI) is new work: group it the same way, a new implementer per group.
- Groups run one after another. In parallel only if they share no files, no dependency and no build: tell those implementers not to commit, and commit each group's files by path yourself once it passes.

## Loop per group

1. **Dispatch implementer** with the template below; paste the group's full task text and needed context; don't make it dig through the plan.
2. **Handle its report**:
   - `DONE`: go to review.
   - `DONE_WITH_CONCERNS`: read the concerns; resolve correctness ones before review.
   - `NEEDS_INFO`: add the info and redispatch.
   - `BLOCKED`: missing info → add it; too big → split it into groups; plan is wrong → stop and ask the user. Don't make it retry blindly.
   - Any status: compare `git diff --stat <base>` with the group's files. Work from other groups doesn't pass: have it taken out, or review it as the group it belongs to.
3. **Dispatch reviewer**: a fresh subagent given only the group's requirements and its diff (base commit to current).
4. **Fix issues**: send findings to the implementer, re-review until it passes. Three failed review rounds on one group: stop and tell the user.
5. Group done: update the list, next group.

After all groups: one more reviewer on the whole branch diff, then a full test run with `kkverify`.

## Rules

- Give each subagent only the context it needs, not the whole conversation.
- Every review finding is fixed or answered with a reason; none ignored.
- A subagent saying "tests pass" is not evidence; rerun that group's tests yourself. The full suite waits for the end.

## Dispatching per host

If the session notes name a model per phase or a new window for subagents, follow them: implementers are `build`, reviewers `audit`.

- Claude Code: Agent (Task) tool.
- Codex: its subagents (on by default in current versions; off if the user disabled multi-agent).
- omp: the `task` tool.
- Cursor: Task tool. Grok Build's terminal: `spawn_subagent`.
- OpenCode: `task` (version 1) or `subagent` (version 2).
- No subagents: implement one by one in this session; after each, clear your head and review it separately using only the task requirements and the diff.

## Implementer template

```
You are implementing one part of a plan. Other agents do the rest: do only the task below, then stop and report.

Task: <full text of the group's tasks>
Files: <files this group may change>
Context: <relevant files, conventions, prerequisite tasks>
Working dir: <path>

Requirements:
- Per kktdd: write a failing test, watch it fail, then the least code to pass.
- Per the seven-step ladder: reuse what exists; add nothing the task didn't ask for.
- Unsure? Ask; don't guess. Much bigger than it reads, or other files need changing? Stop and report BLOCKED with a proposed split.
- Run the tests of the modules you touched, not the full suite.
- Self-review when done, then commit.

Report: status (DONE / DONE_WITH_CONCERNS / NEEDS_INFO / BLOCKED), what you did, test command and result, files changed, concerns.
```

## Reviewer template

```
You are independently reviewing one group's implementation. Don't trust the implementer's claims; read the code.

Requirements: <full text of the group's tasks>
diff: <base commit>..<current commit>

First check spec compliance: anything missing, anything added that wasn't asked for.
Then quality in kkreview order: correctness, security, load, tests, speed, leanness.

Report: PASS, or a list of issues (severity, file:line, problem, concrete failure scenario, suggested fix).
```
