# KnifelfSkill

English | [简体中文](README.zh-CN.md)

KnifelfSkill is a general development-standards plugin for AI coding agents. It switches on by itself at the start of every session and combines three strengths:

- **Process discipline:** clarify a vague requirement and plan a multi-step task before touching code, write a failing test first, find the root cause before fixing, and never say "done" without running a command and reading its output.
- **Evidence first:** the right fix depends on the library and version in use, so skills check what the project resolves, follow that version's docs, and say "unverified" when they can't confirm.
- **Minimal code:** walk a seven-step ladder before writing anything and skip what isn't needed; keep tests few but sharp; never cut validation, error handling or security code in the name of brevity.

Works with Claude Code, Codex, omp (Oh My Pi), Cursor (renamed Grok Build in November 2026) and OpenCode.

> The core rules and skills are written in concise English to keep input tokens low. They work whatever language you use.

## Features

### You call these

| Command | What you get | What it touches |
|---------|--------------|-----------------|
| `/kkreview [PR, branch, commit or files]` | Review of one change: correctness and security first, then load, missing tests, speed and unnecessary code | Read-only |
| `/kkaudit [directory]` | Audit of the whole repo: the top ten bugs, risks and over-engineering, plus code to delete | Read-only |
| `/kkdebt [marker]` | A tech-debt list from the `shortcut:` comments | Read-only |
| `/kkinit` | A project guide (overview, layout, conventions, tests, pitfalls) plus build, test, single-test, lint and run commands, so every new session knows the project | Writes AGENTS.md after you approve the draft; CLAUDE.md just references it |
| `/kkpr <issue, task or PR URL>` | A task taken all the way to a PR with review-and-fix loops. Starts only when you type it; asking in words gets you a reminder | After you agree: pushes a branch, opens a PR, comments on it. Never merges |
| `/kk [lite, full, ultra, off]` | Another strength level; without an argument, help with every installed skill and the version | Nothing |
| `/kk config [key=value ...]` | A model per phase, and subagents in new windows ([details](#models-and-windows-for-subagents)) | `.knifelfskill` in your home folder or the project |

These forms work in Claude Code, Cursor, Grok Build and OpenCode 1. In Codex type `$kkreview`, in omp `/skill:kkreview`, in OpenCode 2 `@kkreview`.

### These work on their own

| Skill | What it does | What it touches |
|-------|--------------|-----------------|
| Core rules (injected automatically) | Skill routing, evidence before advice, the seven-step ladder, four iron laws with a list of excuses, lean testing, a security floor, strength levels | Nothing |
| `kkclarify` | Clarify requirements: one question at a time, options with a recommendation, no code until the design is agreed | Design note in `docs/knifelfskill/specs/` |
| `kkplan` | Write a plan: tasks of a few minutes each, with files, the failing test and the verification command | Plan in `docs/knifelfskill/plans/` |
| `kktdd` | Test-driven development: red → green → refactor, with a few table-driven tests covering as many edges as possible | Tests and code |
| `kkdebug` | Systematic debugging: four steps to the root cause; after three failed fixes, stop and question the design | Tests and code |
| `kklocate` | Find code fast: a local code graph returns definition, source, references and impact in one query, then a search ladder fills the gaps | Index in `.kkgraph/`, never enters git |
| `kksubagent` | Subagent implementation with independent review: a new implementer per task, tasks that don't depend on each other side by side, and another agent that reviews at points set by amount and risk, not after every task. Runs when you pick it for a plan | Code, committed task by task |
| `kkverify` | Verify before claiming done: no command run, no output seen, no "done" | Runs tests and builds |
| Completion gate (hook) | Blocks once when a turn changed code and tries to end without running tests or a build | Nothing |

Design notes and plans are not committed: when the first one is written, a hook adds `docs/knifelfskill/` to the repo's local ignore list (`.git/info/exclude`) and leaves your `.gitignore` alone. Want them in git? Put `!docs/knifelfskill/` in `.gitignore`. Files committed earlier stay tracked.

### Does it change how the agent works?

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="eval/charts/test-first.en.dark.svg">
  <img alt="Failing test written before the change, by scenario: 33 of 33 runs with the plugin, 5 of 42 without." src="eval/charts/test-first.en.light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="eval/charts/context.en.dark.svg">
  <img alt="Net context by scenario: twelve of 14 cost about 1.8k to 4.6k more tokens with the plugin, one was even and the largest used less." src="eval/charts/context.en.light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="eval/charts/production-code.en.dark.svg">
  <img alt="Production code added by scenario: less or the same with the plugin in 13 of 14; request retry took one more line." src="eval/charts/production-code.en.light.svg">
</picture>

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="eval/charts/test-code.en.dark.svg">
  <img alt="Test code added by scenario: mixed, with much less on the largest task with the plugin." src="eval/charts/test-code.en.light.svg">
</picture>

Bars are averages over 14 scenarios: 33 runs with the plugin and 42 without. Hidden acceptance passed in every run of both groups. Small sample, one model, not a real install; ten of the scenarios were also used to tune the rules.

### What the skills are based on

The technical claims in the skills were checked on 2026-12-25 against official docs, library source or real runs. [evidence/](evidence/README.md) lists them with verdict, source and version (in Chinese), plus what was removed for lack of a source beyond the upstream skill. The files sit outside the skills, so they cost no session tokens.

Where the answer changes with the library or version, the skill says so: JSON and image libraries, Hilt and Paparazzi with AGP 9, connection pooler and driver, migration tool, React Compiler, Next.js caching, Swift and Xcode versions. For a library it doesn't list, it sends the agent to that library's docs instead of guessing.

### Platform packs

The core skills handle process. The packs cover what models tend to get wrong on each platform and what needs specialist knowledge. Each pack is distilled from a well-known open-source skill repo for that platform, rewritten and wired into the KnifelfSkill workflow. Each has an entry skill that loads automatically in a matching project and routes to specialist skills.

| Pack | Specialist skills | Distilled from |
|------|-------------------|----------------|
| `kkandroid` | Testing (`kkandroid-testing`), Compose performance (`kkandroid-compose-perf`), ANR audit and trace triage (`kkandroid-anr`), R8 rules and release-only crashes (`kkandroid-r8`), Intent / permission / JNI security (`kkandroid-security`), edge-to-edge, large screens, AGP 9, XML to Compose, Navigation 3 (`kkandroid-modernize`) | Google's [android/skills](https://github.com/android/skills) |
| `kkfrontend` | React / Next.js performance (`kkfrontend-react-perf`), web UI checklist (`kkfrontend-ui-review`, included in `kkui-review` when `kkui` is installed), component composition (`kkfrontend-components`) | Vercel's [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) |
| `kkbackend` | PostgreSQL best practices (`kkbackend-postgres`), API design, errors, auth and zero-downtime migrations (`kkbackend-api`) | [supabase/agent-skills](https://github.com/supabase/agent-skills), [wshobson/agents](https://github.com/wshobson/agents) |
| `kkios` | SwiftUI (`kkios-swiftui`), accessibility and window adaptation (`kkios-design`), Swift concurrency (`kkios-concurrency`) | [twostraws/SwiftUI-Agent-Skill](https://github.com/twostraws/SwiftUI-Agent-Skill), [AvdLee/SwiftUI-Agent-Skill](https://github.com/AvdLee/SwiftUI-Agent-Skill), [AvdLee/Swift-Concurrency-Agent-Skill](https://github.com/AvdLee/Swift-Concurrency-Agent-Skill) |
| `kkui` | UI review that removes the "AI look" (`kkui-review`, with the kkui scanner), style, palette and type choices (`kkui-style`); works for Web, Android and iOS | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) |

Packs are separate plugins in the same marketplace. Install `knifelfskill` first, then the packs you need (commands are under each host below). Narrower areas from the source repos (Wear OS, automotive, on-device AI, Supabase platform features) were not distilled; the entry skills suggest the official skills when they come up.

### UI pack (`kkui`)

Targets the "AI look" in interfaces, for Web, Android (Compose / XML) and iOS (SwiftUI). Distilled from [ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) (MIT). The source only generates UI and has no review step, so this pack adds one:

- `kkui-review`: the one place to start a UI review. It runs the scanner first, then a manual pass over ten rule groups (accessibility, touch, perceived performance, style consistency, layout, type and color, motion, forms, navigation, charts) and a checklist of AI tells. Findings are graded P0–P3, each with `file:line`, the reason and the fix. For web pages with `kkfrontend` installed, it also checks the `kkfrontend-ui-review` list and puts everything in one report.
- `kkui-style`: new screens follow the project's design system first. Without one, it picks a style direction by product category, derives a palette from the brand color, and sets a type scale, spacing and radii that follow each platform's conventions.
- `kkui.js`: a zero-dependency scanner that needs only `node`, reads files and never touches the network. It checks 21 rules that can be decided statically: purple-blue gradients, Android Studio template colors, default indigo primaries, emoji as icons, gradient text, overused glassmorphism, glow shadows, filler copy, plus contrast (from CSS rule blocks and Tailwind classes on the same line), unlabeled icon buttons, touch target size, hard-coded type and color, disabled zoom, removed focus outlines and missing reduced-motion handling. `--fail-on P1` lets you run it in CI.

The source's palette table was not copied: 179 of its 194 palettes use Tailwind default colors as the primary, and it recommends `#6366F1` purple for AI products. This pack treats default palettes as a main source of the AI look, so only "pick a color direction by category" was kept, with colors derived from the brand. The source's Python search scripts, its 1.3 MB CSV library, the `cli/` installer, and the MCP config and loosened-permission settings in `stack/` were left out. No telemetry was found in the source repo (5d580c3).

Scanner results on real projects (local machine, node 22):

| Project | Files | Findings | Time |
|---------|-------|----------|------|
| ui-ux-pro-max-skill's own demo pages and gallery | 39 | 40: purple-blue gradients, gradient text, blurred blobs, glassmorphism, white on blue-500 at 3.68:1, 10px type | 0.06 s |
| excalidraw/excalidraw | 728 | 25: `maximum-scale=1, user-scalable=no`, white on pink at 1.91:1, emoji as icons, `:focus` outline removed, 10px type; the brand purple flagged P2 for confirmation | 0.5 s |
| android/nowinandroid | 254 | 2: a ⚠️ in a string, brand purple primary (P2, for confirmation) | 0.15 s |
| Dimillian/IceCubesApp (SwiftUI) | 409 | 4, including fixed 9pt type | 0.1 s |

The scanner only reads literals. Cards inside cards, template-looking layouts and fake data are on the manual checklist in `kkui-review`. It does no type inference, so colors and sizes defined in variables are not traced.

### Code graph (`kklocate`)

`skills/kklocate/kkgraph.js` is a zero-dependency local code graph. It needs only `node`, no account and no network. The idea comes from [codegraph](https://github.com/colbymchenry/codegraph): build a symbol index first so the agent gets the code it needs in one query instead of rounds of grep and file reads.

| Command | Returns |
|---------|---------|
| `explore <name>` | The definition with line-numbered source, every reference and the function it sits in, project symbols it uses, and its impact by layer |
| `explore "<text>"` | Where an error, log line, UI string or API path appears, and the enclosing function |
| `find <keywords>` | Fuzzy symbol search by name |
| `refs` / `callees` / `impact` / `status` / `index` | Single queries and index management |

It is lighter than codegraph: symbols come from regular expressions (no tree-sitter), the index is `.kkgraph/index.json` (no SQLite), references are not stored but looked up with `git grep` at query time, and each query first re-parses only files whose modification time or size changed (no daemon, no file watcher). `.kkgraph/` carries its own `.gitignore`, so it never enters your git. The trade-off is no type inference: same-named methods list several definitions, and dynamic dispatch and reflection are invisible.

Measured on a local machine with node 22:

| Repo | Files | Symbols | First index | Each later query |
|------|-------|---------|-------------|------------------|
| android/nowinandroid (Kotlin + XML resources) | 419 | 2080 | about 0.4 s | explore about 0.45 s, find about 0.16 s |
| excalidraw/excalidraw (TypeScript) | 857 | 11101 | about 1.3 s | explore about 0.6 s, find about 0.2 s, about 0.2 s after editing one file |

There is no vector search (it needs an embedding model and a vector store, too heavy) and no bundled language server (that needs the server installed on your machine). When Claude Code's official LSP plugin is installed, the skill tells the agent to prefer LSP for go-to-definition and references at a known location.

The skill explains how to call it from every host. Platform packs add entry points for locating code, such as resource names, view ids, screens and Gradle modules on Android, or route paths to handlers on the backend. It stays available when ultracode is on.

### Project setup (`kkinit`)

`skills/kkinit/kkinit.js` has no dependencies and never runs a build. It recognizes Gradle and Android (multi-module, flavors, convention plugins in build-logic, detekt / ktlint / spotless), Node, Python, Go, Rust, Flutter / Dart, Swift Package, Xcode, Maven, .NET and Makefile, in the root and one level of subfolders. Makefile targets and the test command your CI runs take priority, because that is what the team actually uses.

That gives the command table. The rest is written by the agent after it has read the code: the skill has it follow entry points, one real feature end to end, the tests and a few past fixes, then draft a guide with five sections (overview, layout and main flow, conventions, tests, pitfalls). You see the draft before anything is written. `kkinit.js` prints facts to start from (files per directory, entry points, most changed files, recent fixes), and checks the draft for paths that don't exist and for length: the two blocks together stay within about 100 lines, because they load into every session.

Where it goes:

- **AGENTS.md holds the text, CLAUDE.md references it** with `@AGENTS.md`, so each host reads it once.
- **Your own text is never dropped.** Only the two marked blocks are changed. If there is only a CLAUDE.md, its text moves to AGENTS.md unchanged, because omp and OpenCode ignore CLAUDE.md next to an AGENTS.md and Codex never reads it. If both have their own text, both keep it.
- **Reruns** regenerate the command table and leave the guide alone unless the agent brings a revised one. Correct a detected command with `--set "Single test=..."`; it survives reruns.
- **Language:** English by default to save tokens; ask for Chinese (or another language) when the team reads it. The command table stays English because the completion gate reads its test command from there.

On android/nowinandroid the command table contains:

| Purpose | Command |
|---------|---------|
| Build | `./gradlew :app:assembleDebug` |
| Test | `./gradlew testDemoDebug :lint:test` (taken from CI) |
| Single test | `./gradlew :app:test<Flavor>DebugUnitTest --tests "*FooTest"` (the agent fills in the flavor) |
| Lint | `./gradlew lint spotlessCheck` |
| Device test | `./gradlew connectedCheck` (needs an emulator or device) |

### Completion gate

Iron law 3, "no command run, no done", used to be words only. Now a hook backs it up on every host:

- Each file edit and each command is logged (PostToolUse), and the log is cleared at every new message (UserPromptSubmit).
- When the agent tries to end the turn (Stop) after editing code files without running tests, a build or lint since, it is blocked once and told to run the tests or build that cover the edit; the command `kkinit` recorded is named as the full suite. The next stop goes through, so it cannot loop. If verification really can't run, the agent has to say so and why in its reply.
- Edits to docs and images don't count, and nothing is said when nothing changed. Recognized commands include npm / pnpm / yarn / bun, `node --test`, Gradle, Maven, Go, Cargo, pytest, ruff, mypy, Swift, xcodebuild, Flutter, dotnet, make, and any command recorded for the project. For an edited shell script, running that script counts too.
- It stays quiet when ultracode is on (setting or keyword in the message), since the workflow cross-checks itself, and at strength `off`. Set `KNIFELFSKILL_GATE=off` to turn off only the gate.
- Cost: one extra `node` start per edit or command, about 40 ms locally.
- omp, Cursor and OpenCode use the same logic through their own hooks: at the end of a turn the gate arrives as a message and the agent continues, at most once per user message.
- Limits: files changed through shell commands (`sed -i`, `cat >`) are not seen. Tests run by subagents count in Claude Code and OpenCode, but not necessarily in the others. In OpenCode 1, `opencode run` exits before the gate's message is answered; the TUI and the server handle it.

### Evaluation

`eval/` holds a fixed set of small tasks and the scripts to run them with and without the plugin. The latest comparison (2026-12-26, subagents, one model) covers 14 tasks. On the 4 tasks nobody had tuned the rules on, 3 runs each: acceptance 12/12 in every group; failing test first in 12/12 with 0.14.0 versus 3/12 without the plugin; production code +7.8 versus +11.2 lines; extra context per task over no plugin about 3.0k tokens, down from 6.6k with 0.13.0. The sample is small, and this wasn't a real install. See [eval/README.md](eval/README.md) for the data and limits.

### The seven-step ladder

1. Does it need doing?
2. Can deleting something or changing one line of config solve it?
3. Does the repo already have it?
4. Can the standard library or platform do it?
5. Can an installed dependency do it?
6. Can it be one obvious line?
7. Only then write the least new code that works.

### Strength

| Level | Behavior |
|-------|----------|
| `lite` | Do what was asked; mention a smaller option in one sentence and let you choose |
| `full` | Default; the full standard |
| `ultra` | Challenge the requirement first; every change goes clarify → plan → TDD → verify |
| `off` | Disabled |

Switch within a session with `/kk ultra` and so on. To keep a level, set `KNIFELFSKILL_LEVEL=lite`, or put a `.knifelfskill` file containing a single word in the project root or your home folder. The environment variable wins, then the project's file. Every host honors both.

### Models and windows for subagents

Two optional settings in a `.knifelfskill` file, one `key: value` per line. Nothing set: nothing changes, and no extra tokens.

```
plan: opus
build: sonnet
audit: opus
subagents: window
```

Write it yourself, or type `/kk config plan=opus build=sonnet audit=opus subagents=window`. It goes to `~/.knifelfskill` for all projects; a `.knifelfskill` in the project root wins over it. New sessions pick it up.

| Key | Applies to |
|-----|-----------|
| `plan` | The subagent that writes the design note (`kkclarify`) and the plan (`kkplan`). Questions to you still come from the main session |
| `build` | The subagents that carry out a plan (`kksubagent`) |
| `audit` | The subagents of `/kkreview` and `/kkaudit`, and the reviewers in `kksubagent` and `/kkpr` |
| `subagents` | `built-in` (default): the host's own subagents. `window`: each one runs as its own session in a new terminal window, where you can watch and type; its last message goes back and the window closes |
| `terminal` | Home file only. A command that opens the window, if yours isn't found by itself, e.g. `kitty` |

- **This is not `opusplan`.** Your session keeps its model; a phase with a model runs as a subagent on it. Claude Code, Codex, Cursor and `grok` document no way for a plugin to switch the session's model. omp and OpenCode 2 have one, but KnifelfSkill doesn't use it, so the settings mean the same everywhere. Phases without one, and small changes, stay in your session on its model.
- **One file, several hosts:** put the host in front, e.g. `codex.build: <model>` (`claude`, `codex`, `omp`, `cursor`, `grok`, `opencode`). It counts for that host only and beats the plain line.
- **Windows** open in tmux when you are in it, otherwise in Terminal, iTerm2 or Ghostty on macOS and in common terminals on Linux. Not on Windows outside WSL. The window is a normal session with your usual permissions, so it may stop and ask you there. If no window can open, the agent says why and uses a built-in subagent.
- **With ultracode on**, `kksubagent` steps aside as before; the models are passed on as a wish for the workflow's matching stages.

| Host | Model names | Model per phase | Window |
|------|-------------|-----------------|--------|
| Claude Code | `opus`, `sonnet`, `haiku`, `fable`; a full ID only works in a window, built-in uses its family | Yes | Yes |
| Codex | As in its model picker | Yes | Yes |
| omp | `provider/model` | Yes, set by the plugin's hook | Yes |
| Grok Build terminal | As in its model picker | Yes | Yes |
| OpenCode 1 | `provider/model` | Yes, through three agents the plugin adds: `kk-plan`, `kk-build`, `kk-audit` | Yes |
| OpenCode 2 | `provider/model` | Yes | Yes |
| Cursor app | As in its model picker | Passed on as a request; not tried | No: the app has no command line |

### Working with Claude Code's ultracode

With ultracode on, Claude Code plans its own workflow, dispatches agents and cross-checks the results. KnifelfSkill's process features would duplicate that, so by default it steps aside:

| Turned off | Kept |
|------------|------|
| Forced routing to process skills, the `kkclarify` and `kkplan` gates, `kksubagent`, the full chain at `ultra` | The seven-step ladder, lean testing, the security floor and "no command run, no done", for every agent in the workflow too; platform packs still load; `kklocate` stays available |

How ultracode is detected: Claude Code doesn't pass the ultracode switch to plugin hooks (no field in the hook input and no environment variable), so there are three layers:

1. At session start the hook reads `"ultracode"` from user settings `~/.claude/settings.json` and project settings `.claude/settings.json` and `.claude/settings.local.json`, and appends a note to the injected rules if it's on.
2. On each message the hook checks for the `ultracode` keyword (not inside backticks, matching Claude Code's own rule) and adds a note to step aside for that turn.
3. Turning it on mid-session with `/effort ultracode`, at launch with `claude --effort ultracode`, or through managed settings or `--settings` is invisible to hooks. Section 7 of the core rules tells the model to go by Claude Code's own notice. Saying "use a workflow" counts like the keyword, for that one task.

When dynamic workflows are disabled (`"disableWorkflows": true` or `CLAUDE_CODE_DISABLE_WORKFLOWS=1`), ultracode does nothing and the hook doesn't step aside; with `"workflowKeywordTriggerEnabled": false` the keyword doesn't count. On the other hosts the hook skips these checks so it never reads Claude Code settings on the same machine.

To undo: say `/kk full` in the session to restore all rules, or set `KNIFELFSKILL_ULTRACODE=full` to never step aside. Turning ultracode off restores the previous level. The other hosts have no ultracode, so this section doesn't apply to them.

## Install

### Claude Code

Send these in Claude Code, one at a time:

```
/plugin marketplace add KnifelfStudio/KnifelfSkill
```

```
/plugin install knifelfskill@knifelfskill
```

Then add any packs you need. Packs declare a dependency, so installing one on its own also installs knifelfskill:

```
/plugin install kkandroid@knifelfskill
```

Start a new session. Full skill names look like `/knifelfskill:kktdd`; when there's no clash you can type `/kk` or `/kkreview`. A small clear change loads no skill at all: the core rules carry its four steps. Bigger work loads the skill that fits; the ones you call are listed first under [Features](#features).

Requires `node` (the hook uses it to read the rules file).

### Codex

```bash
codex plugin marketplace add KnifelfStudio/KnifelfSkill
codex plugin add knifelfskill@knifelfskill
codex plugin add kkandroid@knifelfskill   # packs as needed
```

Then run `codex`, open `/hooks`, review and trust KnifelfSkill's hooks (SessionStart, UserPromptSubmit, PostToolUse, Stop), and start a new conversation. Trust them again after an upgrade that changes the hook scripts. In the Codex desktop app, restart after installing. Also requires `node`.

### omp (Oh My Pi)

```bash
omp plugin marketplace add KnifelfStudio/KnifelfSkill
omp plugin install knifelfskill@knifelfskill
omp plugin install kkandroid@knifelfskill   # packs as needed
```

Start a new session; nothing else to set up. If you installed an older version, run `omp plugin upgrade` and start a new session.

omp doesn't read Claude Code's `hooks/hooks.json`. It has its own hook system: JS/TS modules under a plugin's `hooks/pre/` and `hooks/post/` are loaded as native omp hooks that subscribe with `pi.on(event, handler)`. KnifelfSkill wires these events up in `hooks/post/knifelfskill.js` and shares its logic with the other hosts through `hooks/core.js`:

| omp event | Maps to | What it does |
|-----------|---------|--------------|
| `session_start` | SessionStart | The rules are already in the system prompt via `rules/knifelfskill.md` (`alwaysApply: true`), so this only adds the current level when it isn't `full`, and tells the model the session is disabled at `off` |
| `before_agent_start` | UserPromptSubmit | Starts a new turn log |
| `tool_result` | PostToolUse | Logs files changed by `edit`, `write` and `ast_edit`, and commands run by `bash`; keeps `docs/knifelfskill/` out of git |
| `agent_end` | Stop | If code changed without verification, sends a gate message with `pi.sendMessage(..., { triggerTurn: true })` so the agent keeps going; at most once per user message, and the turn the gate started is not gated again |

omp has no ultracode, so there's no step-aside check and Claude Code settings on the same machine are never read. The hook runs in omp's own runtime (bun), so `node` isn't needed. Turn logs live in `~/.omp/knifelfskill/` (change with `KNIFELFSKILL_DATA`). `KNIFELFSKILL_LEVEL`, `.knifelfskill` and `KNIFELFSKILL_GATE=off` work in omp too.

### Cursor (Grok Build)

Cursor was renamed Grok Build on 2026-11-30; its plugin format and the `~/.cursor` folder kept their names. The app and its new terminal, `grok`, install plugins separately.

**App.** Put the plugin in the local plugin folder, then restart or run **Developer: Reload Window**:

```bash
git clone https://github.com/KnifelfStudio/KnifelfSkill ~/.cursor/plugins/local/knifelfskill
cd ~/.cursor/plugins/local
ln -s knifelfskill/plugins/kkandroid kkandroid   # packs as needed; on Windows copy the folder
```

Check **Customize** for the KnifelfSkill rule, skills and hooks. To update, run `git pull` in the `knifelfskill` folder and reload. On a Teams or Enterprise plan an admin can instead import this repo under Dashboard → Plugins & MCPs → New marketplace → Import from a repository.

- By default the app also loads plugins you installed in Claude Code (Settings → Agents → Third-Party Imports). Install KnifelfSkill in one of the two places, or turn that import off, so it doesn't load twice.
- Cloud agents load only plugins installed for your account or team, and don't run the session-start hook, so a `lite`, `ultra` or `off` setting doesn't reach them.

**Terminal (`grok`).**

```bash
grok plugin marketplace add KnifelfStudio/KnifelfSkill
grok plugin install knifelfskill --trust
grok plugin install kkandroid --trust   # packs as needed
```

This terminal ignores what a session-start hook returns, so the core rules arrive with the first file read, search, edit or command of a session, and again after a compaction. A reply that uses no tool doesn't get them. Update with `grok plugin update`.

Both need `node`.

### OpenCode

OpenCode 2 (`@opencode/cli`):

```bash
opencode plugin add 'github:KnifelfStudio/KnifelfSkill#main'
opencode plugin add 'github:KnifelfStudio/KnifelfSkill#main::path:plugins/kkandroid'   # packs as needed
```

OpenCode 1 (`opencode-ai`, 1.18.29 or later):

```bash
opencode plugin -g 'knifelfskill@git+https://github.com/KnifelfStudio/KnifelfSkill.git'
opencode plugin -g 'kkandroid@git+https://github.com/KnifelfStudio/KnifelfSkill.git#main::path:plugins/kkandroid'   # packs as needed
```

Restart OpenCode. Version 2 follows `#main` and updates by itself. Version 1 keeps the copy it downloaded: to update, delete `knifelfskill@*` and the packs' folders from `~/.cache/opencode/packages/` and restart.

`hooks/opencode.js` is an OpenCode plugin for both versions. It adds the core rules to the main session's system prompt, records edits and commands, and sends the gate's message when the session goes idle. Subagents don't get the rules; their edits and test runs count for the session that started them. `/kkpr` stays yours to start: `/kkpr` in version 1, `@kkpr` in version 2. `node` is only needed for the code graph, `kkinit` and the UI scanner.

### Upgrading from 0.10.x (`ks-*` names)

In 0.11.0 every skill and pack dropped the first hyphen and moved from `ks` to `kk`: `/ks` is `/kk`, `ks-init` is `kkinit`, `ks-android-compose-perf` is `kkandroid-compose-perf`. `knifelfskill` itself keeps its name. Run the block for your host, then start a new session. Leave out packs you don't use, and repeat the pack lines for each one you do.

Claude Code moves installed packs to their new names by itself:

```bash
claude plugin marketplace update knifelfskill
claude plugin update knifelfskill@knifelfskill
```

Codex:

```bash
codex plugin remove ks-android@knifelfskill
codex plugin marketplace upgrade knifelfskill
codex plugin add knifelfskill@knifelfskill
codex plugin add kkandroid@knifelfskill
```

Then trust the hooks again in `/hooks`.

omp:

```bash
omp plugin uninstall ks-android@knifelfskill
omp plugin marketplace update knifelfskill
omp plugin upgrade
omp plugin install kkandroid@knifelfskill
```

In your projects nothing breaks: blocks written by `ks-init` are still read, and running `/kkinit` upgrades them. An old `.ksgraph/` index is renamed on the next query, and `ksui-ignore` comments still work.

### What was tested on each host (0.11.0, 2026-12-24)

| Host | Version | Tested | Not tested |
|------|---------|--------|------------|
| Claude Code | 2.1.357 | `claude plugin validate` passes for all six plugins; upgraded an install of core plus the Android and UI packs from 0.10.1 with the two commands above: both packs came back enabled under their new names | Not signed in, so no real session |
| Codex | 0.180.0 | Upgraded core plus the Android pack from 0.10.1; `codex debug prompt-input` lists the new skill names and shows the AGENTS.md text once. Hook run by hand with Codex's environment and input format (`apply_patch`), last done on 0.7.0 | No OpenAI account, so no real session and no sight of Codex itself calling the hook |
| omp | 19.8.12 | Upgraded core plus the Android pack from 0.10.1; `omp render-system` shows the core rules and the AGENTS.md text once, and all skills under their new names. A real omp session loop against a mock model (`eval/omp/run.sh`): no test after an edit is blocked once and the agent then runs the tests; testing after the edit isn't blocked; ignoring the gate is blocked only once; the lite and off notes reach the model | No real model account; the model is a scripted mock, so a real model's reaction to the gate is untested |

0.15.0 (2026-12-26) added Cursor and OpenCode. The model was a scripted mock everywhere, so a real model's reaction to the gate is untested there:

| Host | Version | Tested | Not tested |
|------|---------|--------|------------|
| Cursor app | plugin and hook docs of 2026-12-25, `@cursor/sdk` 1.7.0 | Hook commands run with the documented input and output; formats compared with the docs, the shipped SDK and Cursor's own plugins | The app itself: it needs a desktop and an account |
| Grok Build terminal | 1.0.116 | Installed core and the UI pack from the marketplace; real session loop: rules arrive once with the first tool result, an untested edit is blocked once and the agent then runs the tests, testing after the edit isn't blocked, ignoring the gate is blocked only once | Signed-in session; compaction |
| OpenCode 2 | 2.6.7 | Installed core and the UI pack from a git address (a local clone, after the release also GitHub) with the commands above; `eval/opencode/run.js`: the same gate cases, a subagent's edits, `lite` and `off`; rules once per request, `kkpr` hidden from the model | Signed-in session |
| OpenCode 1 | 1.19.6 | Same as OpenCode 2, driven through its server | Signed-in session, the TUI |
| Claude Code, Codex, omp | 2.1.358, 0.180.0, 19.8.14 | Unchanged for them, rechecked: `claude plugin validate` for all six plugins; Codex installs core and the UI pack and lists the skills; `eval/omp/run.sh` passes all five cases | Signed-in session |

0.12.0 (2026-12-25) ran in real Claude Code 2.1.352 sessions: `/kk` help, asking for `kkpr` in words, a web page review that merged both UI checklists, and a plan that stayed out of git. On omp only the git-ignore step was checked, by calling the hook module from a script. Codex was not retested.

0.12.1 (2026-12-25) compared which skills load for 8 easily confused prompts, one run each on 0.12.0 and 0.12.1 in Claude Code 2.1.352: plans no longer start `kksubagent` by themselves, renaming a live column also loads `kkbackend-postgres`, the other six were unchanged. Editing and subagents were turned off. Codex and omp were not retested.

0.12.2 (2026-12-25) compared the Compose performance plans that `kkandroid-compose-perf` writes for a small sample screen, 5 runs on 0.12.1 and 9 on 0.12.2 (Opus, Sonnet and Haiku in Claude Code 2.1.352). Tasks with no effect: a constant `contentType` on single-type lists went from 4/5 to 0/9, swapping in `onPlaced` from 5/5 to 0/9. Fixing the animated `contentPadding` that recomposes every frame went from 1/5 to 9/9. On a sample with nothing to fix, 0.12.2 proposed no code change in 4/4 runs; 0.12.1 still listed tasks in 2/2. The samples don't compile and nothing was measured on a device. Codex and omp were not retested.

0.13.0 (2026-12-25) checked the skills' claims rather than their effect: docs, source and local runs (PostgreSQL 16, PgBouncer 1.22, React 19.3), see [evidence/](evidence/README.md). Self-tests and `claude plugin validate` (Claude Code 2.1.358) pass. No signed-in session on any host, and no Xcode or Android build.

0.17.0 (2027-01-02) added phase models and subagent windows, and changed how `kksubagent` splits a plan. `eval/phases/run.js` ran real hosts against a fake model: Claude Code 2.1.358, Codex 0.180.0, omp 19.9.2, `grok` 1.0.122, OpenCode 1.19.6 and 2.7.0. On each, the built-in subagent and the one in a tmux window asked for the configured model, and the report came back. `eval/omp/run.sh` and `eval/opencode/run.js` gave the same gate results as before. A real model, acting as the main session of a review with the injected rules and settings as text, opened the audit window by itself and checked the report (one run; the reviewer in the window was scripted). Not tried: a signed-in session, windows in macOS Terminal, iTerm2, Ghostty or a Linux desktop (only the command is tested), and the Cursor app. In `grok` the settings arrive with the first tool result, like the rules.

For the split, a real model carried out a 12-task plan with scripted subagents, 3 runs per version. No implementer got more than one task with the old text, and none more than the two tasks meant to go together with the new one. So this shows no regression, not an improvement: the case behind the change, one implementer resumed again and again for unrelated findings, came from a real session and didn't recur in either version.

0.18.0 (2027-01-02) changed where `kksubagent` reviews and what it runs side by side. Measured with one 12-task plan for a small Node back office:

| | 0.17.0 | 0.18.0 |
|---|---|---|
| Reviews of the finished 1,880 lines | 13 (one per task, one of everything) | 3 |
| Known problems found, of 18 (17 planted, 1 real) | 18 (1 round) | 18, 18, 18 (3 rounds) |
| Review time added up | 710 s | 203 to 208 s |
| Review tokens, without the fixed part of each agent | about 174k | 62k to 66k |
| Whole run until the last review ends, a real model dispatching scripted subagents at a quarter of real run times | 268, 280, 351 s | 157, 158 s |

Reviewing only once, at the end, found 17, 17 and 18. Real subagents wrote the 12 tasks side by side in one folder, up to four at a time: no conflicts, all 103 tests pass, 406 s instead of 702 s added up. Most planted problems break a written requirement, so they are easy to find; on commits of two real projects, one review of 1,076 lines reported as much as separate ones, while reviews of 1,650 and 3,056 lines reported less, hence the limit of about 1,000 lines. Code that compiles as one unit, like a single Rust crate, still gets one implementer at a time. Three subagent windows at once work in tmux (Claude Code 2.1.358, fake model). Not tried: a signed-in session, real subagents dispatched by a real main session from start to end, and hosts other than Claude Code. More in [evidence/core.md](evidence/core.md).

## How it switches on

The core rules live in one file: `rules/knifelfskill.md`.

- Claude Code and Codex: `hooks/hooks.json` runs `hooks/hook.js` on session start, resume, fork, clear and compaction. It reads the rules, strips the front matter, adds the current level and injects it as session context. On each message it checks for the ultracode keyword and starts a new turn log; edits, commands and the end of a turn feed the completion gate.
- omp: loads the rules as an always-on rule; `hooks/post/knifelfskill.js` runs as a native omp hook for the level note and the completion gate.
- Cursor: loads the rules as an always-on rule; `hooks/cursor.json` runs `hooks/hook.js` for the level note and the completion gate. The `grok` terminal uses `hooks/grok.json`, which also delivers the rules.
- OpenCode: `hooks/opencode.js` runs inside OpenCode, adds the rules to the system prompt and handles the gate.

The injected text stays under about 2000 tokens, because Codex writes hook output over about 2500 tokens to a file instead.

## Layout

```
.claude-plugin/       Claude Code plugin manifest and marketplace (omp reads this marketplace too)
.codex-plugin/        Codex plugin manifest
.agents/plugins/      Codex marketplace
.cursor-plugin/       Cursor plugin manifest and marketplace
.grok-plugin/         The same for Grok Build's terminal
package.json, opencode.js   OpenCode package and skill registration (each pack has its own copy)
hooks/                Settings (settings.js), rules injection, ultracode step-aside, completion gate, keeping notes out of git (core.js shared; hook.js for Claude Code, Codex, Cursor and grok; post/ for omp; opencode.js for OpenCode)
rules/knifelfskill.md Core rules (single source)
skills/               13 general skills (kklocate ships kkgraph.js, kkinit ships kkinit.js, kksubagent ships kkwindow.js)
eval/                 Evaluation: tasks, scripts and results
plugins/kk*/          4 platform packs plus the kkui pack, each its own plugin, 21 skills in total (kkui-review ships kkui.js)
evidence/             What each technical claim in the skills rests on (Chinese)
licenses/             Full third-party licenses
tests/                Self-tests
```

## Development

```bash
node --test tests/*.test.js
claude plugin validate .
node eval/run.js claude --runs 2   # optional: evaluation, needs a signed-in Claude Code
bash eval/omp/run.sh               # optional: check the hooks in omp with a mock model, needs omp and bun
node eval/opencode/run.js <opencode>  # optional: the same in OpenCode 1 or 2
node eval/phases/run.js <host> <binary>  # optional: phase models and subagent windows in one host, needs tmux
```

There is one test file: a table over every source of the strength level, tables over the settings file and the note each host gets from it, a subagent window run from start to report with a stand-in host, a table over action sequences for the completion gate, event sequences for the Cursor, Grok Build and OpenCode adapters, a table over how design notes and plans stay out of git, a table over kkinit's project detection, a table over kkinit's AGENTS.md / CLAUDE.md starting states (nothing the user wrote may be lost), a table over kkgraph's symbol extraction per language, one case that runs kkgraph queries and incremental updates in a temp repo, a table of what kkui should and shouldn't flag on Web, Compose, XML and SwiftUI, plus checks on rules length, skill naming, routing between the rules and the skills, the `/kk` help listing every skill, argument hints, and matching names and versions across host manifests. Rename or add a skill and the tests remind you to update the core rules and the help.

When releasing, bump the version in every plugin manifest, the marketplace and the help section of `skills/kk/SKILL.md`; the tests check they match.

## Adding a pack

1. Copy `plugins/kkandroid` to `plugins/kk<platform>` and change the name and description in its manifests (`.claude-plugin`, `.codex-plugin`, `.cursor-plugin`, `package.json`). Leave `opencode.js` as it is.
2. Write the entry skill `skills/kk<platform>/SKILL.md`, put specialist skills next to it, and list each one in the entry skill's table.
3. Add an entry to `marketplace.json` in `.claude-plugin`, `.agents/plugins`, `.cursor-plugin` and `.grok-plugin`.
4. Add the entry skill's name to the packs line in `rules/knifelfskill.md`.
5. Back every technical claim with docs, source or a run, and add a line for it in `evidence/`. If it holds only for some library or version, say which in the skill. An upstream skill shows where a line came from, not that it is true.
6. If you distilled someone else's work, credit it at the end of the skill and update `THIRD_PARTY_NOTICES.md`.

`node --test` reports any step you missed, except 5.

## Credits

Copyright and licenses for the pack sources are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

KnifelfSkill's ideas come from two MIT-licensed projects; the text is written from scratch:

- [Superpowers](https://github.com/obra/superpowers) (Jesse Vincent): skill-driven development workflow, iron laws and excuse lists, subagent implementation with review.
- [Ponytail](https://github.com/DietrichGebert/ponytail) (Dietrich Gebert): the minimal-code ladder, strength levels, read-only review and audit, the `shortcut:` tech-debt convention.

The code graph in `kklocate` borrows ideas from [codegraph](https://github.com/colbymchenry/codegraph) (Colby McHenry, MIT); the code is written from scratch.

## License

MIT
