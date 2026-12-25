---
name: kkdebug
description: "Systematic debugging: find the root cause before fixing. Use first for any bug, error, crash, build failure, wrong behavior or unexpected test failure; kktdd follows once the cause is known."
---

# Systematic debugging

## Iron law

**No fix without the root cause.** Guess-fixes that work leave you not knowing why, and breed new bugs.

The more urgent, the more you follow the process; it's faster than flailing.

## Step 1: root cause

1. **Read the full error**: stack, line numbers, error codes; the answer is often there.
2. **Reproduce reliably**: write down the steps. Can't reproduce? Gather more data; don't guess.
3. **Check recent changes**: `git diff`, recent commits, new dependencies and config.
4. **Multi-component systems: find the broken layer**: log at each component's inputs/outputs, run once, see where data goes bad.
5. **Trace the data upstream**: where does the bad value come from, who passed it? Follow to the source and fix there, not at the symptom.

## Step 2: find a working counterpart

Find similar working code in the repo and list every difference, however small. Read the docs of libraries involved fully; don't skim.

## Step 3: test one hypothesis at a time

Write "I think the root cause is X because Y". Make the smallest change to test it, one variable at a time. Wrong? Pick a new hypothesis; don't stack changes. Say so when you don't understand.

## Step 4: fix

1. Write a failing test that reproduces the bug, via `kktdd`.
2. Fix the root cause once. If the function is shared, fix it in the shared code and grep all callers to confirm none broke.
3. Run all tests; confirm with `kkverify`.

**Three failed attempts**: stop. It's usually a design problem, not a bug. Tell the user the three attempts and conclusions; decide together whether to restructure.

## Excuses

| Excuse | Reality |
|------|------|
| "It's obvious, just fix it" | Obvious problems have root causes too; spend two minutes confirming. |
| "Try a change, investigate if it fails" | The first random change muddies the clues. |
| "Change several things, it's faster" | If it works you won't know which one did it. |
| "One more try" (after three) | Three failures mean the direction is wrong; rethink the structure. |
| "Reproducing is a pain, fix first" | Without a repro you can't prove it's fixed. |
