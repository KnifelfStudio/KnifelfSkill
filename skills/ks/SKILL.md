---
name: ks
description: Switch KnifelfSkill level (lite, full, ultra, off) or show help. Use for /ks or questions about what KnifelfSkill does.
argument-hint: "[lite|full|ultra|off|help]"
---

# KnifelfSkill level and help

## Switch level

Argument is `lite`, `full`, `ultra` or `off`: work at that level for the rest of the session and confirm in one line, e.g. "Switched to ultra: I'll challenge the requirement first, then run the full process."

| Level | Behavior |
|------|------|
| `lite` | Do what the user says; offer a smaller option in one line. TDD and planning only for non-trivial logic. |
| `full` | Default. Full KnifelfSkill rules. |
| `ultra` | Challenge the requirement first, push back on weak parts; every change goes ks-clarify → ks-plan → ks-tdd → ks-verify. |
| `off` | KnifelfSkill disabled for the session; work your default way until the user switches again. |

Iron laws and security floor still apply in `lite`; only `off` drops them.

**ultracode:** when Claude Code's ultracode is on, KnifelfSkill yields per core rules section 7 (drops forced process-skill routing, clarify/plan gates, `ks-subagent` and the ultra chain; keeps seven-step ladder, lean tests, security floor, "no done without running it" and platform packs). `/ks full` under ultracode restores all rules for the session; env var `KNIFELFSKILL_ULTRACODE=full` means never yield.

An in-session switch resets after context compaction or a new session. To make a level stick, tell the user the two options (they choose; don't write files yourself):

- Env var `KNIFELFSKILL_LEVEL=lite` (all projects).
- A `.knifelfskill` file in the project root containing one word, e.g. `ultra` (this project only).

The env var beats the file. Claude Code, Codex and omp all read both.

## Help

Argument `help` or none: show this table and the current level.

| Skill | When |
|------|-----------|
| `ks-clarify` | New feature or vague request; clarify before coding |
| `ks-plan` | Clear multi-step task; split into small tasks |
| `ks-tdd` | Any new logic or bug fix |
| `ks-debug` | Error, failing test, wrong behavior |
| `ks-locate` | Where is code, who calls it, what a change affects |
| `ks-init` | Record build, test, lint commands and module layout |
| `ks-subagent` | Implement a plan with subagents plus independent review |
| `ks-verify` | Run commands before saying "done" |
| `ks-review` | Read-only review of a change |
| `ks-audit` | Read-only audit of the whole repo |
| `ks-debt` | List all `shortcut:` debt |
| `ks-pr` | Task to PR (only when named) |

Platform packs (installed separately):

| Skill | When |
|------|-----------|
| `ks-frontend` | Web frontend projects |
| `ks-backend` | Servers, APIs, databases |
| `ks-android` | Android projects |
| `ks-ios` | iOS and Apple platform projects |
| `ks-ui` | Writing or reviewing UI (Web, Android, iOS): remove AI look, set a style |

Say which packs are installed (check whether they're in your available skills).
