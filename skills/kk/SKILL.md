---
name: kk
description: Switch KnifelfSkill level (lite, full, ultra, off) or show its help.
argument-hint: "[lite|full|ultra|off|help]"
---

# KnifelfSkill level and help

## Switch level

Argument is `lite`, `full`, `ultra` or `off`: work at that level for the rest of the session and confirm in one line, e.g. "Switched to ultra: I'll challenge the requirement first, then run the full process."

| Level | Behavior |
|------|------|
| `lite` | Do what the user says; offer a smaller option in one line. TDD and planning only for non-trivial logic. |
| `full` | Default. Full KnifelfSkill rules. |
| `ultra` | Challenge the requirement first, push back on weak parts; every change goes kkclarify → kkplan → kktdd → kkverify. |
| `off` | KnifelfSkill disabled for the session; work your default way until the user switches again. |

Iron laws and security floor still apply in `lite`; only `off` drops them.

**ultracode:** when Claude Code's ultracode is on, KnifelfSkill yields per core rules section 7 (drops forced process-skill routing, clarify/plan gates, `kksubagent` and the ultra chain; keeps seven-step ladder, lean tests, security floor, "no done without running it" and platform packs). `/kk full` under ultracode restores all rules for the session; env var `KNIFELFSKILL_ULTRACODE=full` means never yield.

An in-session switch resets after context compaction or a new session. To make a level stick, tell the user the two options (they choose; don't write files yourself):

- Env var `KNIFELFSKILL_LEVEL=lite` (all projects).
- A `.knifelfskill` file in the project root containing one word, e.g. `ultra` (this project only).

The env var beats the file. Every host reads both.

## Help

Argument `help` or none: show this in the user's language. First line: `KnifelfSkill 0.15.0 · level <current level>`. Then the three tables. Write commands the way this host takes them: Claude Code, Cursor, Grok Build and OpenCode 1 `/kkreview`, Codex `$kkreview`, omp `/skill:kkreview`, OpenCode 2 `@kkreview`.

**You call these**

| Command | You get | What it touches |
|------|------|------|
| `/kkreview [PR, branch, commit or files]` | Problems in one change: bugs and security first, then code that needn't exist | Read-only |
| `/kkaudit [directory]` | Top ten problems in the whole repo, plus code to delete | Read-only |
| `/kkdebt [marker]` | Every `shortcut:` left in the code | Read-only |
| `/kkinit` | Project guide plus build, test, lint commands for every new session | AGENTS.md and CLAUDE.md, after you approve the draft |
| `/kkpr <issue, task or PR URL>` | A reviewed PR. Starts only when you type it | Pushes a branch, opens a PR and comments on it, after you agree; never merges |
| `/kk [lite, full, ultra or off]` | Another level for this session | Nothing |

**These start on their own when a task needs them** (you can also call them). A small clear change needs none: the core rules carry its four steps.

| Skill | When | What it touches |
|------|------|------|
| `kkclarify` | Vague request, before coding | Design note in `docs/knifelfskill/specs/`, ignored by git locally |
| `kkplan` | Clear multi-step task | Plan in `docs/knifelfskill/plans/`, ignored by git locally |
| `kktdd` | No test setup, or code that is hard to test | Tests and code |
| `kkdebug` | Bug or failure still unexplained after reproducing it | Tests and code |
| `kklocate` | Where is code, who calls it, what a change affects | Index in `.kkgraph/`, ignored by git |
| `kksubagent` | Carrying out a plan with several tasks, if you choose subagents | Code, committed task by task |
| `kkverify` | Unclear what proves the work; before a commit or PR | Runs tests and builds |

**Platform packs** (load on their own in matching projects; you can also call each skill)

| Pack | For | Skills |
|------|------|------|
| `kkui` | Any UI: web, Android, iOS | `kkui-review` review a page or screen, graded P0–P3, read-only; `kkui-style` pick style, colors, type |
| `kkfrontend` | Web frontend | `kkfrontend-react-perf` React/Next.js speed; `kkfrontend-components` component APIs; `kkfrontend-ui-review` web UI checklist, included in `kkui-review` |
| `kkbackend` | Servers, APIs, databases | `kkbackend-api` APIs, errors, auth, live migrations; `kkbackend-postgres` PostgreSQL |
| `kkandroid` | Android | `kkandroid-testing` tests; `kkandroid-compose-perf` Compose jank; `kkandroid-anr` ANR; `kkandroid-r8` app size, keep rules, release-only crashes; `kkandroid-security` components, intents, permissions; `kkandroid-modernize` edge-to-edge, large screens, AGP 9, Navigation 3 |
| `kkios` | iOS | `kkios-swiftui` SwiftUI; `kkios-design` accessibility, window sizes, localization; `kkios-concurrency` Swift concurrency |

Show rows only for installed packs (those in your available skills). Name the rest in one line as installable: `<pack>@knifelfskill`, or for Cursor and OpenCode the commands in the README.
