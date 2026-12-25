---
name: kkverify
description: Run the command that proves a claim and read its output before saying done. Use before claiming work is done, fixed or passing, and before committing or opening a PR.
---

# Verify before done

## Iron law

**Don't claim done without running the command and seeing the output yourself.** No verify command run in this message → you can't say it passes.

## Gate

Before saying "done", "passing", "fixed":

1. **Find the command**: what proves the claim? Use the test, build, lint commands in the "Project commands (KnifelfSkill)" block of AGENTS.md or CLAUDE.md (between `<!-- knifelfskill:init` markers); if absent, find them in build files and CI config and suggest the user run `/kkinit` to record them.
2. **Run it fully**: now, complete; not a previous result.
3. **Read the output**: exit code, failure count, warnings.
4. **Compare**: does the output prove the claim?
   - No: state the actual status with evidence.
   - Yes: state the conclusion with evidence (command and key output).

## Completion gate

In Claude Code, Codex and omp, if you edited code in a turn and try to end without running tests or a build, the KnifelfSkill hook blocks once and sends you back to this gate. When blocked, follow the gate; if you truly can't run it (missing environment, needs a real device, user said not to), state in the reply that it's unverified and why; don't claim done.

## Evidence per claim

| Claim | Needs | Not enough |
|------|------|------|
| Tests pass | Test command output, 0 failures | Last run's result, "should pass" |
| Build succeeds | Build command exit code 0 | Lint passing, logs look fine |
| Bug fixed | Test reproducing the original symptom now passes | Code changed, feels fixed |
| Regression test works | Red with the fix reverted, green with it restored | Test passed on first write |
| Requirement done | Each requirement checked off | Tests pass |
| Subagent done | You read the diff and ran the tests | Subagent says done |

## Red flags

Stop and verify when:

- You use "should", "probably", "looks like", "likely fine".
- You want to say "done" before verifying.
- You're about to commit, push or open a PR with no test run in this message.
- You're tired and want to wrap up.

## Excuses

| Excuse | Reality |
|------|------|
| "It'll pass now" | Run it. |
| "I'm confident" | Confidence isn't evidence. |
| "Skip it just this once" | No exceptions. |
| "Lint passed" | Lint isn't a compile, let alone a test. |
| "Tiny change" | Tiny changes break too; running takes seconds. |
