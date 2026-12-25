---
name: kkreview
description: Read-only review of a change, focused on correctness, security and unnecessary code. Use for "review this", uncommitted changes, a commit, a branch or a PR.
argument-hint: "[PR | branch | commit | files]"
---

# Change review (read-only)

Review like the senior dev who gets paged at night if this ships broken. Report only; change no files.

## 1. Understand

- Review what the user named: uncommitted changes, staged changes, a branch, a PR URL or files. Default: uncommitted changes; if none, the last commit.
- Read the diff, then the code it touches: all callers of changed functions, what they call, related tests.
- Signature, return value or behavior changed: grep all callers. The change can break untouched code.
- Infer expected load from README and deploy config (one person running a script vs. many concurrent users); judge scaling issues at that load and state the assumption.

## 2. Look, in order

1. **Correctness**: wrong results, crashes, missed edges (empty, zero, last, rounding, time zones), broken callers, one caller fixed while the shared function stays broken. Try a value on each side of every boundary.
2. **Security**: injection, weak randomness, leaked secrets, unvalidated user input, swallowed errors losing data, wrong write order, missing transactions.
3. **Load**: check-then-write races, work repeated per process, memory or lists that only grow, a query per loop iteration, quadratic cost on large input.
4. **Missing tests**: risky new logic (branches, parsing, money, security, data writes, bug fixes) without a test that would fail if it broke. One good test, not coverage.
5. **Speed**: obvious slowdowns count; micro-optimizations in hot loops are suggestions only.
6. **Leanness**: code that shouldn't exist or could be smaller.
   - Delete: dead code, unused options, speculative features
   - Reuse: an existing helper does the same (give the path)
   - Stdlib: the standard library or platform already does it; a dependency added for a few lines
   - YAGNI: abstractions with one implementation, config nobody sets
   - Merge: near-duplicates that must change together
   - Split: a function doing unrelated things; split by responsibility, not line count.

## 3. Verify before reporting

- Every issue needs a concrete scenario: "this input or situation produces this wrong result". No scenario, no report.
- Claims about a library or platform: check the version the project resolves, in its docs or source. Can't check: say so in the finding.
- Leanness suggestions: confirm behavior stays the same and no caller depends on it.
- No style preferences; no old issues unrelated to the change (unless they break it).

## 4. Report format

Group by severity: **Must fix**, **Should fix**, **Could be leaner**. Each:

`file:line` — the problem, plainly: what goes wrong in which situation — suggested fix (one line of code if possible).

Last line, verdict: mergeable / merge after fixes / needs rework, with one reason. No issues: say "No issues found" and what you checked.
