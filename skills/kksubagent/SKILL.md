---
name: kksubagent
description: Carry out a written plan with a fresh subagent per task and another to review it, when the user chose subagents.
---

# Subagent implement + review

The coder and the reviewer must be two agents sharing no context. Self-review misses your own blind spots.

## Loop per task

1. **Dispatch implementer** with the template below; paste the full task text and needed context; don't make it dig through the plan.
2. **Handle its report**:
   - `DONE`: go to review.
   - `DONE_WITH_CONCERNS`: read the concerns; resolve correctness ones before review.
   - `NEEDS_INFO`: add the info and redispatch.
   - `BLOCKED`: missing info → add it; too big → split; plan is wrong → stop and ask the user. Don't make it retry blindly.
3. **Dispatch reviewer**: a fresh subagent given only the task requirements and this task's diff (base commit to current).
4. **Fix issues**: send findings to the implementer, re-review until it passes. Three failed review rounds on one task: stop and tell the user.
5. Task done: update progress, next task.

After all tasks: one more reviewer on the whole branch diff, then a full test run with `kkverify`.

## Rules

- Implementers never edit the same files in parallel.
- Give each subagent only the context it needs, not the whole conversation.
- Every review finding is fixed or answered with a reason; none ignored.
- A subagent saying "tests pass" is not evidence; rerun that task's tests yourself. The full suite waits for the end.

## Dispatching per host

- Claude Code: Agent (Task) tool.
- Codex: its subagents (on by default in current versions; off if the user disabled multi-agent).
- omp: the `task` tool.
- Cursor: Task tool. Grok Build's terminal: `spawn_subagent`.
- OpenCode: `task` (version 1) or `subagent` (version 2).
- No subagents: implement one by one in this session; after each, clear your head and review it separately using only the task requirements and the diff.

## Implementer template

```
You are implementing one task from a plan.

Task: <full task text>
Context: <relevant files, conventions, prerequisite tasks>
Working dir: <path>

Requirements:
- Per kktdd: write a failing test, watch it fail, then the least code to pass.
- Per the seven-step ladder: reuse what exists; add nothing the task didn't ask for.
- Unsure? Ask; don't guess.
- Run the tests of the modules you touched, not the full suite.
- Self-review when done, then commit.

Report: status (DONE / DONE_WITH_CONCERNS / NEEDS_INFO / BLOCKED), what you did, test command and result, files changed, concerns.
```

## Reviewer template

```
You are independently reviewing one task's implementation. Don't trust the implementer's claims; read the code.

Requirements: <full task text>
diff: <base commit>..<current commit>

First check spec compliance: anything missing, anything added that wasn't asked for.
Then quality in kkreview order: correctness, security, load, tests, speed, leanness.

Report: PASS, or a list of issues (severity, file:line, problem, concrete failure scenario, suggested fix).
```
