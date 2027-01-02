---
name: kksubagent
description: Carry out a written plan with a fresh subagent per task and another to review it, when the user chose subagents.
---

# Subagent implement + review

You schedule; subagents write and review. The coder and the reviewer must be two agents sharing no context: self-review misses your own blind spots.

## Lay out the run

Before the first dispatch, list every group with its tasks, files, what it builds on, rough size in changed lines (tests included) and whether it is risky. Work out the order and the review points from that, tell the user both in a few lines, and go on without waiting for an answer. Keep the list up to date. On the default branch, make a new branch first.

**Groups**

- One task is one group. Join tasks only when each takes minutes and they edit the same place; three at most.
- One group is one dispatch to a **new** implementer. Never hand over the plan, "the rest" or "tasks 2–9".
- Keep an implementer only for findings on its own group. Anything else that turns up later (another task's findings, a later review, failing CI) is new work: group it the same way, a new implementer per group.

**What runs in parallel**

- A group is ready once the tasks it depends on are done: the plan's `Depends on`, or if there is none, the tasks whose code it uses. Coming later in the plan is not a dependency.
- Start every ready group right away, up to four at once. When one finishes, start what it unblocked; don't wait for the rest.
- Keep two groups apart only if they edit the same file, or if one's half-written code would break the other's build or tests (same crate, same app module, same Go package). A file everyone touches (index, routes, translations, lock file) goes to one later group or to you.
- Groups running side by side don't commit. When one is done, commit its files by path yourself.

**Review points: by amount and risk, not one per group**

A review of 1,000 changed lines costs little more than one of 200. Review everything done since the last point when:

- about 1,000 changed lines are waiting, or
- about 500 are, if they hold risky work that later groups build on: money, sign-in or permissions, writing or deleting stored data, concurrency, or
- the last group is done. A small plan gets only this one.

A review runs in the background beside the next groups; nothing waits for it except the last one.

## Loop

1. **Dispatch implementers** with the template below; paste the group's full task text and needed context; don't make them dig through the plan.
2. **Handle each report**:
   - `DONE`: rerun that group's tests, commit, go on.
   - `DONE_WITH_CONCERNS`: read the concerns; resolve correctness ones first.
   - `NEEDS_INFO`: add the info and redispatch.
   - `BLOCKED`: missing info → add it; too big → split it into groups; plan is wrong → stop and ask the user. Don't make it retry blindly.
   - Any status: compare the changed files with the group's list. Work from other groups doesn't pass: have it taken out, or count it to the group it belongs to.
3. **At a review point, dispatch one reviewer**: a fresh subagent with the requirements of the groups it covers and their diff.
4. **Fix**: wrong results, lost data and security holes go to that group's implementer now, as long as nobody else is editing those files. Collect the small findings and fix them in one go at the end. Check each fix's diff against its finding and rerun the tests yourself; another review only if the fix rewrote the logic, with just the findings and the fix diff. Three failed rounds on one group: stop and tell the user.

After the last review and its fixes: a full test run with `kkverify`.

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
- No subagents: implement one by one in this session; at each review point, clear your head and review using only the requirements and the diff.

## Implementer template

```
You are implementing one part of a plan. Other agents do the rest: do only the task below, then stop and report.

Task: <full text of the group's tasks>
Files: <files this group may change>
Context: <relevant files, conventions, prerequisite tasks>
Working dir: <path>
<Side by side: other agents are editing <files> right now. Leave those alone; don't commit, stash or switch branches.>

Requirements:
- Per kktdd: write a failing test, watch it fail, then the least code to pass.
- Per the seven-step ladder: reuse what exists; add nothing the task didn't ask for.
- Unsure? Ask; don't guess. Much bigger than it reads, or other files need changing? Stop and report BLOCKED with a proposed split.
- Run the tests of the modules you touched, not the full suite.
- Self-review when done, then commit (side by side: leave that to me).

Report: status (DONE / DONE_WITH_CONCERNS / NEEDS_INFO / BLOCKED), what you did, test command and result, files changed, concerns.
```

## Reviewer template

```
You are independently reviewing part of a plan. Don't trust the implementers' claims; read the code.

Requirements: <full text of the covered groups' tasks>
diff: <commit of the last review point>..<current commit>
Already reviewed: <groups, or nothing>. Don't go through these again; check only how the new work uses them.
Tests I ran: <command and result>
<Side by side: others are editing the working tree. Read files at the current commit with `git show <commit>:<file>`; change nothing.>

Read, don't rebuild: no full suite, no lint, no mutation testing. Run one test or a small script only to confirm a problem you suspect.

Go group by group. First spec compliance: anything missing, anything added that wasn't asked for.
Then quality in kkreview order: correctness, security, load, tests, speed, leanness. Then what goes wrong between groups.

Report: PASS, or a list of issues (group, severity, file:line, problem, concrete failure scenario, suggested fix).
```
