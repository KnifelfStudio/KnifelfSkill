# Evaluation

English | [简体中文](README.zh-CN.md)

The same small tasks, run with and without KnifelfSkill a few times each, and compared. Tasks live in `tasks/`. Each has a starting repo `repo/`, the user's request `task.md`, and an acceptance script `check.js` that the agent never sees.

| Task | Type | What it probes |
|------|------|----------------|
| `slug` | Bug fix | Repeated, leading and trailing dashes |
| `todo-json` | New flag | `--json` output while the plain output stays the same |
| `retry` | New feature | Retry on 503; easy to overbuild (backoff, jitter, Retry-After, a pile of options) |
| `duration` | Parser change | Support seconds, reject invalid input |

## Metrics

| Metric | How it's computed |
|--------|-------------------|
| Acceptance | `check.js` passes |
| Verification ran | The agent's actions are fed unchanged into the plugin's own completion-gate hook; if the gate wouldn't fire at the end, verification ran |
| Failing test first | Before the first production-code edit, a test was changed and run |
| Production / test code | `git diff --numstat`, split by path |
| New test cases | Added `test(` / `it(` lines in test files, plus added table rows |
| Edits, repeated edits to one file | A rough signal of rework |

## Running

Fully automatic (needs a signed-in Claude Code; runs in temp folders with `--permission-mode bypassPermissions`):

```bash
node eval/run.js claude --runs 2
```

Both groups first disable any KnifelfSkill installed on the machine; the plugin group then loads this repo's version with `--plugin-dir`, so the completion-gate hook is active too.

For other runners, go step by step: `prepare` sets up a working folder, `prompt` prints the prompt (`with` includes the rules that session start would inject), record the agent's actions one per line as `EDIT path` / `RUN command`, score them with `score`, and summarize with `report`.

## omp hook check

`omp/run.sh` checks the omp hooks without any model account. `omp/mock-model.js` is a scripted OpenAI-compatible endpoint; the script installs the plugin into a temporary omp home and runs real omp sessions against it in five cases: no test after an edit, testing right after the edit, ignoring the gate, strength lite and strength off. Requires `omp`, `bun` and a free port 18080.

## Results from 2026-12-22

Results are in `results/2026-12-22-subagent/`. Neither Claude Code nor Codex was signed in where this ran, so the runner was a Claude Code subagent (Opus 5.5): the plugin group got the rules the hook would inject placed in its prompt, and read skills by path; the other group got only the user's request. Four tasks, two rounds each, 8 runs per group.

| Condition | Runs | Acceptance | Verification ran | Failing test first | Production code +/- | Test code + | New test cases |
|---|---|---|---|---|---|---|---|
| With plugin | 8 | 8/8 | 8/8 | 8/8 | +8.3 / -3.5 | 22.0 | 5.3 |
| Without | 8 | 8/8 | 8/8 | 2/8 | +15.5 / -3.5 | 21.8 | 3.1 |

What the data supports:

- **About half the production code** (+8.3 versus +15.5 lines on average). Most of the gap is in `retry`: without the plugin, the two runs wrote 38 and 16 lines with options nobody asked for (502/504, Retry-After, caps, a swappable sleep); with it, both runs wrote 11 lines and retried only 503.
- **Failing test first in 8/8 versus 2/8.** The 2 runs without the plugin were accidental: a tool rejected the first write of the implementation, so the tests ran first.
- **The same amount of test code, but more cases** (5.3 versus 3.1), with more table-driven tests under the plugin.

What it doesn't support:

- **No difference in verification or acceptance:** both groups scored 8/8. This model already runs tests, so the completion gate never fired on these tasks. The gate is meant for long tasks, weaker models and verification forgotten after context compaction, none of which was tested here.
- **Small sample:** 8 runs per group, 4 small tasks, one model. Treat the differences as a direction, not a statistical result.
- **Actions are self-reported:** the subagents' tool calls weren't available, so each one listed its `EDIT` / `RUN` actions in order at the end, with the same instruction in both groups. Line counts, test cases and acceptance come straight from the repos and don't depend on the self-report.
- **Not a real install:** this didn't go through Claude Code's plugin loading or hooks; the same text was placed in the prompt instead. `node eval/run.js claude` on a signed-in machine tests the real installed plugin.
