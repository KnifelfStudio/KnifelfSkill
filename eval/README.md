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

## omp and OpenCode checks

`omp/run.sh` checks the omp hooks without any model account. `mock-model.js` is a scripted OpenAI-compatible endpoint; the script installs the plugin into a temporary omp home and runs real omp sessions against it in five cases: no test after an edit, testing right after the edit, ignoring the gate, strength lite and strength off. Requires `omp`, `bun` and a free port 18080.

`node opencode/run.js <opencode binary>` does the same in OpenCode 1 or 2, plus a case where a subagent makes the edit. It also counts the core rules and the skills in the first request. Requires free ports 18090 to 18101.

`node phases/run.js <claude|codex|omp|grok|opencode|opencode2> <host binary>` checks phase models and subagent windows in one host: it sets a model for `build`, runs one built-in subagent and one in a tmux window, and prints which model each asked for and whether its report came back. `phases/mock-model.js` is its fake model and also speaks the Anthropic and OpenAI Responses formats. Requires `tmux` and free port 18200, or another one as the third argument.

## Results from 2026-12-26 (0.14.0)

Same method as below (subagents, now Opus 5.6; nobody was signed in), but test runs and commands were logged by the machine instead of self-reported. Raw data isn't in this repo because some tasks come from other projects.

**Four new tasks, written before the final version was fixed and not run until then.** Three runs per task and group. They cover a shared parsing bug, a duplicate log line, a stuck job queue and a multi-file feature.

| Condition | Runs | Acceptance | Failing test first | Production code + | Test code + | Context tokens (net) | Seconds |
|---|---|---|---|---|---|---|---|
| 0.14.0 | 12 | 12/12 | 12/12 | 7.8 | 20.2 | 12.2k | 37.9 |
| 0.13.0 | 12 | 12/12 | 12/12 | 8.6 | 23.6 | 15.8k | 40.7 |
| No plugin | 12 | 12/12 | 3/12 | 11.2 | 25.8 | 9.2k | 34.4 |

**Ten earlier tasks, also used to tune the rules**, so read them as a check for regressions. Averages are per task.

| Condition | Runs | Acceptance | Failing test first | Production code + | Test code + | Context tokens (net) | Seconds |
|---|---|---|---|---|---|---|---|
| 0.14.0 | 21 | 21/21 | 21/21 | 13.7 | 29.2 | 18.1k | 55.2 |
| 0.13.0 | 30 | 30/30 | 28/30 | 14.1 | 33.8 | 23.6k | 67.7 |
| No plugin | 30 | 30/30 | 2/30 | 16.6 | 42.1 | 16.6k | 50.1 |

What changed in 0.14.0 because of these numbers:

- **Skills were loaded for every small change** (3 to 4 files each time). The core rules now carry the four steps themselves; no run on 0.14.0 loaded a skill.
- **Three runs on 0.13.0 broke something that used to work**, such as rejecting `1h 30m`. A step now asks what works today. None of the 0.14.0 runs repeated those three.
- **Rules that said "fix every affected input" made one fix grow to 45 lines.** The rule now stops at what was reported and mentions the rest.
- **Large features skipped the failing test** in 2 of 3 runs. The step now says features are included.

Limits: small samples, one model, no real install, no hooks. Vague requests, long multi-step tasks and the platform packs weren't measured, so nothing here shows whether the skills load when they should. The no-plugin and 0.13.0 runs on the ten tasks are from a few hours earlier; a five-task rerun gave similar numbers.

## Results from 2026-12-22

> Older run on version 0.7.0. The gap in production code did not hold up: the same four tasks showed 6.9 versus 7.7 lines on 2026-12-26 with 0.13.0. Use the results above.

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
