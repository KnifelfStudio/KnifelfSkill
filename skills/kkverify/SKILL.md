---
name: kkverify
description: Find and run the command that proves a claim, when it is unclear which one does, and before committing or opening a PR.
---

# Verify before done

## Iron law

**Don't claim done without running the command and seeing the output yourself.** No verify command run since the last edit it covers → you can't say it passes.

## Gate

Before saying "done", "passing", "fixed":

1. **Find the command**: what proves the claim? Use the test, build, lint commands in the "Project commands (KnifelfSkill)" block of AGENTS.md or CLAUDE.md (between `<!-- knifelfskill:init` markers); if absent, find them in build files and CI config. Suggest `/kkinit` only if they were hard to find.
2. **Run it on the current code**, at the scope core rules section 5 gives: the modules changed and their callers, or the full suite once at the end. A result stays good until something it covers changes; then it is a previous result.
3. **Read the output**: exit code, failure count, warnings.
4. **Compare**: does the output prove the claim?
   - No: state the actual status with evidence.
   - Yes: state the conclusion with evidence (command and key output).

## Completion gate

If you edited code in a turn and try to end without running tests or a build, the KnifelfSkill hook blocks once and sends you back to this gate. When blocked, follow the gate; if you truly can't run it (missing environment, needs a real device, user said not to), state in the reply that it's unverified and why; don't claim done.

## Evidence per claim

| Claim | Needs | Not enough |
|------|------|------|
| Tests pass | Test command output, 0 failures; say which tests ran | A run from before the last edit, "should pass" |
| Build succeeds | Build command exit code 0 | Lint passing, logs look fine |
| Bug fixed | Test reproducing the original symptom now passes | Code changed, feels fixed |
| Regression test works | Seen red before the fix, or red with the fix reverted | Test passed on first write |
| Requirement done | Each requirement checked off | Tests pass |
| Subagent done | You read the diff and ran the tests | Subagent says done |

## Red flags

Stop and verify when:

- You use "should", "probably", "looks like", "likely fine".
- You want to say "done" before verifying.
- You're about to commit, push or open a PR with no test run since the last code edit.
- You're tired and want to wrap up.

## Excuses

| Excuse | Reality |
|------|------|
| "It'll pass now" | Run it. |
| "I'm confident" | Confidence isn't evidence. |
| "Skip it just this once" | No exceptions. |
| "Lint passed" | Lint isn't a compile, let alone a test. |
| "Tiny change" | Tiny changes break too; run that module's tests. |
