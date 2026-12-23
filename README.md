# KnifelfSkill

English | [简体中文](README.zh-CN.md)

KnifelfSkill is a general development-standards plugin for AI coding agents. It switches on by itself at the start of every session and combines two strengths:

- **Process discipline:** clarify the requirement and write a plan before touching code, write a failing test first, find the root cause before fixing, and never say "done" without running a command and reading its output.
- **Minimal code:** walk a seven-step ladder before writing anything and skip what isn't needed; keep tests few but sharp; never cut validation, error handling or security code in the name of brevity.

Works with Claude Code, Codex and omp (Oh My Pi).

> The core rules and skills are written in concise English to keep input tokens low. They work whatever language you use.

## Features

| Skill | What it does |
|-------|--------------|
| Core rules (injected automatically) | Skill routing, the seven-step ladder, four iron laws with a list of excuses, lean testing, a security floor, strength levels |
| `ks-clarify` | Clarify requirements: one question at a time, options with a recommendation, no code until the design is agreed |
| `ks-plan` | Write a plan: tasks of a few minutes each, with files, the failing test and the verification command |
| `ks-tdd` | Test-driven development: red → green → refactor, with a few table-driven tests covering as many edges as possible |
| `ks-debug` | Systematic debugging: four steps to the root cause; after three failed fixes, stop and question the design |
| `ks-locate` | Find code fast: a local code graph returns definition, source, references and impact in one query, then a search ladder fills the gaps |
| `ks-subagent` | Subagent implementation with independent review: one implementer and one reviewer per task |
| `ks-init` | Project setup: scan the repo and record build, test, lint and run commands plus module layout in CLAUDE.md / AGENTS.md |
| `ks-verify` | Verify before claiming done: no command run, no output seen, no "done" |
| Completion gate (hook) | Blocks once when a turn changed code and tries to end without running tests or a build (Claude Code, Codex, omp) |
| `ks-review` | Read-only review of a change, focused on unnecessary code |
| `ks-audit` | Read-only audit of the whole repo for bugs, risks and over-engineering |
| `ks-debt` | Collect `shortcut:` comments into a tech-debt list |
| `ks-pr` | Take a task all the way to a PR with review-and-fix loops (runs only when you call `/ks-pr`) |
| `ks` | Switch strength (lite / full / ultra / off) and show help |

### Platform packs

The core skills handle process. The packs cover what models tend to get wrong on each platform and what needs specialist knowledge. Each pack is distilled from a well-known open-source skill repo for that platform, rewritten and wired into the KnifelfSkill workflow. Each has an entry skill that loads automatically in a matching project and routes to specialist skills.

| Pack | Specialist skills | Distilled from |
|------|-------------------|----------------|
| `ks-android` | Testing (`ks-android-testing`), Compose performance (`ks-android-compose-perf`), ANR audit and trace triage (`ks-android-anr`), R8 rules (`ks-android-r8`), Intent / permission / JNI security (`ks-android-security`), edge-to-edge, large screens, AGP 9, XML to Compose, Navigation 3 (`ks-android-modernize`) | Google's [android/skills](https://github.com/android/skills) |
| `ks-frontend` | React / Next.js performance (`ks-frontend-react-perf`), UI quality review (`ks-frontend-ui-review`), component composition (`ks-frontend-components`) | Vercel's [vercel-labs/agent-skills](https://github.com/vercel-labs/agent-skills) |
| `ks-backend` | PostgreSQL best practices (`ks-backend-postgres`), API design, errors, auth and zero-downtime migrations (`ks-backend-api`) | [supabase/agent-skills](https://github.com/supabase/agent-skills), [wshobson/agents](https://github.com/wshobson/agents) |
| `ks-ios` | SwiftUI (`ks-ios-swiftui`), accessibility and window adaptation (`ks-ios-design`), Swift concurrency (`ks-ios-concurrency`) | [twostraws/SwiftUI-Agent-Skill](https://github.com/twostraws/SwiftUI-Agent-Skill), [AvdLee/SwiftUI-Agent-Skill](https://github.com/AvdLee/SwiftUI-Agent-Skill), [AvdLee/Swift-Concurrency-Agent-Skill](https://github.com/AvdLee/Swift-Concurrency-Agent-Skill) |
| `ks-ui` | UI review that removes the "AI look" (`ks-ui-review`, with the ksui scanner), style, palette and type choices (`ks-ui-style`); works for Web, Android and iOS | [nextlevelbuilder/ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) |

Packs are separate plugins in the same marketplace. Install `knifelfskill` first, then the packs you need (commands are under each host below). Narrower areas from the source repos (Wear OS, automotive, on-device AI, Supabase platform features) were not distilled; the entry skills suggest the official skills when they come up.

### UI pack (`ks-ui`)

Targets the "AI look" in interfaces, for Web, Android (Compose / XML) and iOS (SwiftUI). Distilled from [ui-ux-pro-max-skill](https://github.com/nextlevelbuilder/ui-ux-pro-max-skill) (MIT). The source only generates UI and has no review step, so this pack adds one:

- `ks-ui-review`: runs the scanner first, then a manual pass over ten rule groups (accessibility, touch, perceived performance, style consistency, layout, type and color, motion, forms, navigation, charts) and a checklist of AI tells. Findings are graded P0–P3, each with `file:line`, the reason and the fix.
- `ks-ui-style`: new screens follow the project's design system first. Without one, it picks a style direction by product category, derives a palette from the brand color, and sets a type scale, spacing and radii that follow each platform's conventions.
- `ksui.js`: a zero-dependency scanner that needs only `node`, reads files and never touches the network. It checks 21 rules that can be decided statically: purple-blue gradients, Android Studio template colors, default indigo primaries, emoji as icons, gradient text, overused glassmorphism, glow shadows, filler copy, plus contrast (from CSS rule blocks and Tailwind classes on the same line), unlabeled icon buttons, touch target size, hard-coded type and color, disabled zoom, removed focus outlines and missing reduced-motion handling. `--fail-on P1` lets you run it in CI.

The source's palette table was not copied: 179 of its 194 palettes use Tailwind default colors as the primary, and it recommends `#6366F1` purple for AI products. Default palettes are exactly where the AI look comes from, so only "pick a color direction by category" was kept, with colors derived from the brand. The source's Python search scripts, its 1.3 MB CSV library, the `cli/` installer, and the MCP config and loosened-permission settings in `stack/` were left out. The source repo has no telemetry.

Scanner results on real projects (local machine, node 22):

| Project | Files | Findings | Time |
|---------|-------|----------|------|
| ui-ux-pro-max-skill's own demo pages and gallery | 39 | 40: purple-blue gradients, gradient text, blurred blobs, glassmorphism, white on blue-500 at 3.68:1, 10px type | 0.06 s |
| excalidraw/excalidraw | 728 | 25: `maximum-scale=1, user-scalable=no`, white on pink at 1.91:1, emoji as icons, `:focus` outline removed, 10px type; the brand purple flagged P2 for confirmation | 0.5 s |
| android/nowinandroid | 254 | 2: a ⚠️ in a string, brand purple primary (P2, for confirmation) | 0.15 s |
| Dimillian/IceCubesApp (SwiftUI) | 409 | 4, including fixed 9pt type | 0.1 s |

The scanner only reads literals. Cards inside cards, template-looking layouts and fake data are on the manual checklist in `ks-ui-review`. It does no type inference, so colors and sizes defined in variables are not traced.

### Code graph (`ks-locate`)

`skills/ks-locate/ksgraph.js` is a zero-dependency local code graph. It needs only `node`, no account and no network. The idea comes from [codegraph](https://github.com/colbymchenry/codegraph): build a symbol index first so the agent gets the code it needs in one query instead of rounds of grep and file reads.

| Command | Returns |
|---------|---------|
| `explore <name>` | The definition with line-numbered source, every reference and the function it sits in, project symbols it uses, and its impact by layer |
| `explore "<text>"` | Where an error, log line, UI string or API path appears, and the enclosing function |
| `find <keywords>` | Fuzzy symbol search by name |
| `refs` / `callees` / `impact` / `status` / `index` | Single queries and index management |

It is lighter than codegraph: symbols come from regular expressions (no tree-sitter), the index is `.ksgraph/index.json` (no SQLite), references are not stored but looked up with `git grep` at query time, and each query first re-parses only files whose modification time or size changed (no daemon, no file watcher). `.ksgraph/` carries its own `.gitignore`, so it never enters your git. The trade-off is no type inference: same-named methods list several definitions, and dynamic dispatch and reflection are invisible.

Measured on a local machine with node 22:

| Repo | Files | Symbols | First index | Each later query |
|------|-------|---------|-------------|------------------|
| android/nowinandroid (Kotlin + XML resources) | 419 | 2080 | about 0.4 s | explore about 0.45 s, find about 0.16 s |
| excalidraw/excalidraw (TypeScript) | 857 | 11101 | about 1.3 s | explore about 0.6 s, find about 0.2 s, about 0.2 s after editing one file |

There is no vector search (it needs an embedding model and a vector store, too heavy) and no bundled language server (that needs the server installed on your machine). When Claude Code's official LSP plugin is installed, the skill tells the agent to prefer LSP for go-to-definition and references at a known location.

The skill explains how to call it from Claude Code, Codex and omp. Platform packs add entry points for locating code, such as resource names, view ids, screens and Gradle modules on Android, or route paths to handlers on the backend. It stays available when ultracode is on.

### Project setup (`ks-init`)

`skills/ks-init/ksinit.js` has no dependencies, only reads files and never runs a build. It recognizes Gradle and Android (multi-module, flavors, convention plugins in build-logic, detekt / ktlint / spotless), Node, Python, Go, Rust, Flutter / Dart, Swift Package, Xcode, Maven, .NET and Makefile, in the root and one level of subfolders. Makefile targets and the test command your CI runs take priority, because that is what the team actually uses.

The result is a marked "项目命令（KnifelfSkill）" (project commands) section in CLAUDE.md / AGENTS.md. All three hosts read these files natively, and the completion gate takes its test command from there. Only the text between the markers is ever changed; your own content stays as it is, and notes you add outside the markers survive a re-run. On android/nowinandroid it produces:

| Purpose | Command |
|---------|---------|
| Build | `./gradlew :app:assembleDebug` |
| Test | `./gradlew testDemoDebug :lint:test` (taken from CI) |
| Lint | `./gradlew lint spotlessCheck` |
| Device tests | `./gradlew connectedCheck` (needs an emulator or device) |

### Completion gate

Iron law 3, "no command run, no done", used to be words only. Now a hook backs it up on all three hosts:

- Each file edit and each command is logged (PostToolUse), and the log is cleared at every new message (UserPromptSubmit).
- When the agent tries to end the turn (Stop) after editing code files without running tests, a build or lint since, it is blocked once and told which command to run, preferring the one `ks-init` recorded. The next stop goes through, so it cannot loop. If verification really can't run, the agent has to say so and why in its reply.
- Edits to docs and images don't count, and nothing is said when nothing changed. Recognized commands include npm / pnpm / yarn / bun, `node --test`, Gradle, Maven, Go, Cargo, pytest, ruff, mypy, Swift, xcodebuild, Flutter, dotnet, make, and any command recorded for the project.
- It stays quiet when ultracode is on (setting or keyword in the message), since the workflow cross-checks itself, and at strength `off`. Set `KNIFELFSKILL_GATE=off` to turn off only the gate.
- Cost: one extra `node` start per edit or command, about 40 ms locally.
- omp uses the same logic through omp's own hook system: at the end of a turn it sends a gate message and lets the agent continue, at most once per user message. See the omp install notes below.
- Limits: files changed through shell commands (`sed -i`, `cat >`) are not seen. Tests run by subagents count in Claude Code, but not necessarily in Codex or omp.

### Evaluation

`eval/` holds a fixed set of small tasks and the scripts to run them with and without the plugin, comparing acceptance, whether verification ran, whether a failing test came first, lines changed and test cases. On 2026-12-22, 8 runs per group with subagents: both groups passed acceptance and verified 8/8; with the plugin, production code grew by +8.3 lines on average versus +15.5 without; failing test first in 8/8 versus 2/8. The sample is small. See [eval/README.md](eval/README.md) for the data and limits.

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

Switch within a session with `/ks ultra` and so on. To keep a level, set `KNIFELFSKILL_LEVEL=lite`, or put a `.knifelfskill` file containing a single word in the project root. The environment variable wins. All three hosts honor both (omp since 0.9.0).

### Working with Claude Code's ultracode

With ultracode on, Claude Code plans its own workflow, dispatches agents and cross-checks the results. KnifelfSkill's process features would duplicate that, so by default it steps aside:

| Turned off | Kept |
|------------|------|
| Forced routing to process skills, the `ks-clarify` and `ks-plan` gates, `ks-subagent`, the full chain at `ultra` | The seven-step ladder, lean testing, the security floor and "no command run, no done", for every agent in the workflow too; platform packs still load; `ks-locate` stays available |

How ultracode is detected: Claude Code doesn't pass the ultracode switch to plugin hooks (no field in the hook input and no environment variable), so there are three layers:

1. At session start the hook reads `"ultracode"` from user settings `~/.claude/settings.json` and project settings `.claude/settings.json` and `.claude/settings.local.json`, and appends a note to the injected rules if it's on.
2. On each message the hook checks for the `ultracode` keyword (not inside backticks, matching Claude Code's own rule) and adds a note to step aside for that turn.
3. Turning it on mid-session with `/effort ultracode`, at launch with `claude --effort ultracode`, or through managed settings or `--settings` is invisible to hooks. Section 7 of the core rules tells the model to go by Claude Code's own notice. Saying "use a workflow" counts like the keyword, for that one task.

When dynamic workflows are disabled (`"disableWorkflows": true` or `CLAUDE_CODE_DISABLE_WORKFLOWS=1`), ultracode does nothing and the hook doesn't step aside; with `"workflowKeywordTriggerEnabled": false` the keyword doesn't count. In Codex and omp the hook skips these checks so it never reads Claude Code settings on the same machine.

To undo: say `/ks full` in the session to restore all rules, or set `KNIFELFSKILL_ULTRACODE=full` to never step aside. Turning ultracode off restores the previous level. Codex and omp have no ultracode, so this section doesn't apply to them.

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
/plugin install ks-android@knifelfskill
```

Start a new session. Full skill names look like `/knifelfskill:ks-tdd`; when there's no clash you can type `/ks` or `/ks-review`. You rarely need to call them yourself: the core rules make the agent load them when they fit.

Requires `node` (the hook uses it to read the rules file).

### Codex

```bash
codex plugin marketplace add KnifelfStudio/KnifelfSkill
codex plugin add knifelfskill@knifelfskill
codex plugin add ks-android@knifelfskill   # packs as needed
```

Then run `codex`, open `/hooks`, review and trust KnifelfSkill's hooks (SessionStart, UserPromptSubmit, PostToolUse, Stop), and start a new conversation. Trust them again after an upgrade that changes the hook scripts. In the Codex desktop app, restart after installing. Also requires `node`.

### omp (Oh My Pi)

```bash
omp plugin marketplace add KnifelfStudio/KnifelfSkill
omp plugin install knifelfskill@knifelfskill
omp plugin install ks-android@knifelfskill   # packs as needed
```

Start a new session; nothing else to set up. If you installed an older version, run `omp plugin upgrade` and start a new session.

omp doesn't read Claude Code's `hooks/hooks.json`. It has its own hook system: JS/TS modules under a plugin's `hooks/pre/` and `hooks/post/` are loaded as native omp hooks that subscribe with `pi.on(event, handler)`. KnifelfSkill wires these events up in `hooks/post/knifelfskill.js` and shares its logic with the other two hosts through `hooks/core.js`:

| omp event | Maps to | What it does |
|-----------|---------|--------------|
| `session_start` | SessionStart | The rules are already in the system prompt via `rules/knifelfskill.md` (`alwaysApply: true`), so this only adds the current level when it isn't `full`, and tells the model the session is disabled at `off` |
| `before_agent_start` | UserPromptSubmit | Starts a new turn log |
| `tool_result` | PostToolUse | Logs files changed by `edit`, `write` and `ast_edit`, and commands run by `bash` |
| `agent_end` | Stop | If code changed without verification, sends a gate message with `pi.sendMessage(..., { triggerTurn: true })` so the agent keeps going; at most once per user message, and the turn the gate started is not gated again |

omp has no ultracode, so there's no step-aside check and Claude Code settings on the same machine are never read. The hook runs in omp's own runtime (bun), so `node` isn't needed. Turn logs live in `~/.omp/knifelfskill/` (change with `KNIFELFSKILL_DATA`). `KNIFELFSKILL_LEVEL`, `.knifelfskill` and `KNIFELFSKILL_GATE=off` work in omp too.

### What was tested on each host (2026-12-22)

| Host | Version | Tested | Not tested |
|------|---------|--------|------------|
| Claude Code | 2.1.355 | `claude plugin validate` passes for all six plugins; local install, and packs (including ks-ui) pull in the core plugin | Not signed in, so no real session |
| Codex | 0.179.0 | Installed core plus ks-android (0.7.0) and core plus ks-ui (0.8.0) from the marketplace; `codex debug prompt-input` lists the 13 core skills, 7 Android skills and 3 UI skills, and the project commands from AGENTS.md; the installed hook, run with Codex's environment and input format (`apply_patch`), injects, blocks and lets through correctly | No OpenAI account, so no real session and no sight of Codex itself calling the hook |
| omp | 19.8.9 | Installed core plus ks-android from the marketplace; `omp render-system` shows the core rules once, all skills, and the project commands from AGENTS.md. Since 0.9.0, a real omp session loop against a mock model (`eval/omp/run.sh`): no test after an edit is blocked once and the agent then runs the tests; testing after the edit isn't blocked; ignoring the gate is blocked only once; the lite and off notes reach the model | No real model account; the model is a scripted mock, so a real model's reaction to the gate is untested |

## How it switches on

The core rules live in one file: `rules/knifelfskill.md`.

- Claude Code and Codex: `hooks/hooks.json` runs `hooks/hook.js` on session start, resume, fork, clear and compaction. It reads the rules, strips the front matter, adds the current level and injects it as session context. On each message it checks for the ultracode keyword and starts a new turn log; edits, commands and the end of a turn feed the completion gate.
- omp: loads the rules as an always-on rule; `hooks/post/knifelfskill.js` runs as a native omp hook for the level note and the completion gate.

The injected text stays under about 2000 tokens, because Codex writes hook output over about 2500 tokens to a file instead.

## Layout

```
.claude-plugin/       Claude Code plugin manifest and marketplace (omp reads this marketplace too)
.codex-plugin/        Codex plugin manifest
.agents/plugins/      Codex marketplace
hooks/                Rules injection, ultracode step-aside, completion gate (core.js shared; hook.js for Claude Code and Codex; post/ for omp)
rules/knifelfskill.md Core rules (single source)
skills/               13 general skills (ks-locate ships ksgraph.js, ks-init ships ksinit.js)
eval/                 Evaluation: tasks, scripts and results
plugins/ks-*/         4 platform packs plus the ks-ui pack, each its own plugin, 21 skills in total (ks-ui-review ships ksui.js)
licenses/             Full third-party licenses
tests/                Self-tests
```

## Development

```bash
node --test tests/*.test.js
claude plugin validate .
node eval/run.js claude --runs 2   # optional: evaluation, needs a signed-in Claude Code
bash eval/omp/run.sh               # optional: check the hooks in omp with a mock model, needs omp and bun
```

There is one test file: a table over every source of the strength level, a table over action sequences for the completion gate, a table over ksinit's project detection, a table over ksgraph's symbol extraction per language, one case that runs ksgraph queries and incremental updates in a temp repo, a table of what ksui should and shouldn't flag on Web, Compose, XML and SwiftUI, plus checks on rules length, skill naming, routing between the rules and the skills, and matching names and versions across host manifests. Rename or add a skill and the tests remind you to update the core rules.

When releasing, bump the version in every plugin manifest and marketplace; the tests check they match.

## Adding a pack

1. Copy `plugins/ks-android` to `plugins/ks-<platform>` and change the name and description in both manifests.
2. Write the entry skill `skills/ks-<platform>/SKILL.md`, put specialist skills next to it, and list each one in the entry skill's table.
3. Add an entry to both `.claude-plugin/marketplace.json` and `.agents/plugins/marketplace.json`.
4. Add the entry skill's name to the packs line in `rules/knifelfskill.md`.
5. If you distilled someone else's work, credit it at the end of the skill and update `THIRD_PARTY_NOTICES.md`.

`node --test` reports any step you missed.

## Credits

Copyright and licenses for the pack sources are in [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md).

KnifelfSkill's ideas come from two MIT-licensed projects; the text is written from scratch:

- [Superpowers](https://github.com/obra/superpowers) (Jesse Vincent): skill-driven development workflow, iron laws and excuse lists, subagent implementation with review.
- [Ponytail](https://github.com/DietrichGebert/ponytail) (Dietrich Gebert): the minimal-code ladder, strength levels, read-only review and audit, the `shortcut:` tech-debt convention.

The code graph in `ks-locate` borrows ideas from [codegraph](https://github.com/colbymchenry/codegraph) (Colby McHenry, MIT); the code is written from scratch.

## License

MIT
