---
name: ks-init
description: Record the project's build, test, lint and run commands and module layout in CLAUDE.md / AGENTS.md. Use for /ks-init, a new repo, or when you don't know which command verifies a change.
---

# Project init

Goal: let verify-before-done know which command to run. Output is a marked "Project commands (KnifelfSkill)" block in CLAUDE.md / AGENTS.md, read by all three hosts; the completion-gate hook takes test commands from it too.

## Tool: ksinit

`ksinit.js` in this skill's dir: zero deps, just `node`; reads files only, runs no builds:

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/ks-init/ksinit.js"                       # print only, no write
node "${CLAUDE_PLUGIN_ROOT}/skills/ks-init/ksinit.js" --write [--target CLAUDE.md|AGENTS.md]
```

If `${CLAUDE_PLUGIN_ROOT}` stays literal in the command (Codex, omp), use the absolute path of `ksinit.js` in this skill's dir. Defaults to the current dir; others via `--root <dir>`.

Detects: Gradle and Android (multi-module, flavors, convention plugins in build-logic, detekt / ktlint / spotless), Node (npm / pnpm / yarn / bun, workspaces), Python (uv / poetry / pdm, pytest, ruff, mypy), Go, Rust, Flutter / Dart, Swift Package, Xcode, Maven, .NET, Makefile. Looks at the root and one level of subdirs (e.g. Go backend plus `web/` frontend). Makefile targets and CI test commands win, since that's what the team actually runs.

## Steps

1. **Scan**: run once without `--write`; see what it found.
2. **Check**: compare against README, CONTRIBUTING, CI config; note what it got wrong or missed (e.g. tests need a database first, a specific flavor, Xcode scheme and simulator name). For doubtful commands, run the fastest one to confirm (e.g. `./gradlew help`, `npm run` to list scripts); full builds and device tests are slow, ask the user first.
3. **Show the user**: the content to write plus extra notes, for confirmation.
4. **Write**: `--write` after the user agrees. Defaults to the repo's existing CLAUDE.md and AGENTS.md (only AGENTS.md if CLAUDE.md just references `@AGENTS.md`); if neither exists, by host: Claude Code `--target CLAUDE.md`, Codex and omp `--target AGENTS.md`.
5. **Extra notes** go outside the marked block, right after it, e.g. "run `docker compose up -d db` before tests". Content between markers is overwritten on rerun; the script never touches content outside.

## Notes

- Only change content between the markers; never touch the user's own CLAUDE.md / AGENTS.md text.
- The written file is committed and shared with the team; if the user doesn't want that, let them choose a local file like `CLAUDE.local.md` (use `--target`).
- Rerun after major structure changes (new modules, new build tool).
