---
name: kkinit
description: Write a project guide and verified build, test, run commands into AGENTS.md, referenced by CLAUDE.md. Use for /kkinit or when the user asks to set up or document the project for agents.
---

# Project init

Goal: a new session can start working from AGENTS.md without rediscovering the project. AGENTS.md holds two marked blocks; CLAUDE.md only references it with `@AGENTS.md`, so every host reads the text once.

| Block | Written by | Content |
|------|------|------|
| `knifelfskill:guide` | you, after reading the code | overview, layout and entry points, conventions, tests, pitfalls |
| `knifelfskill:init` "Project commands (KnifelfSkill)" | `kkinit.js` | command table; the completion-gate hook reads test commands from it |

Both blocks together stay within about 100 lines: they load into every session.

## Tool

`kkinit.js` in this skill's dir: zero deps, just `node`; runs no builds:

```bash
node "${CLAUDE_PLUGIN_ROOT}/skills/kkinit/kkinit.js"                         # print commands, facts and what would be written; writes nothing
node "${CLAUDE_PLUGIN_ROOT}/skills/kkinit/kkinit.js" --guide <draft.md>      # same, also checks the draft
node "${CLAUDE_PLUGIN_ROOT}/skills/kkinit/kkinit.js" --write --guide <draft.md> [--set "Single test=<command>"]
```

If `${CLAUDE_PLUGIN_ROOT}` stays literal (Codex, omp), use the absolute path of `kkinit.js` in this skill's dir. Defaults to the current dir; others via `--root <dir>`.

- `--set "<Purpose>=<command>"` corrects or adds a command and survives reruns; an empty command returns to the detected one. Purposes: Build, Test, Single test, Lint, Typecheck, Run, Device test. It replaces every row of that purpose, so repeat it to keep several.
- `--target <file>` puts everything in that one file instead, e.g. `CLAUDE.local.md` when the user doesn't want it committed. In a repo with only an AGENTS.md, warn first: once a CLAUDE.local.md exists, Claude Code by default stops reading AGENTS.md on its own.

## Steps

1. **Scan**: run it without `--write`. The facts it prints (file counts, entry points, tests, config, most changed files, recent fixes) are leads, not content to paste.
2. **Read the code.** Don't write the guide from file names or the README alone. Read:
   - README, CONTRIBUTING, docs, existing agent rules (AGENTS.md, CLAUDE.md, .cursorrules);
   - build files, CI, lint and format config;
   - every entry point, then one real feature end to end (UI or API → logic → storage or device); `kklocate` finds the hops;
   - two or three recently changed source files and their tests, for conventions the team really follows;
   - the diffs behind a few recent fixes, for pitfalls; comments saying why, "don't", "must", "workaround".
3. **Check the commands**: compare the table with CI and docs. Run the single-test command on one fast test and fix its shape with `--set`. Full builds, device tests, and installing dependencies: ask first. Say which commands you didn't run.
4. **Draft the guide** in a temp file outside the repo, per the next section.
5. **Check the draft**: run with `--guide`. Fix paths it reports missing and cut if over the line limit. Reread each claim against the code; drop what you can't point to.
6. **Show the user** the draft, which files change and any notes the script printed (moved text, lines not carried over). Write only after they agree.
7. **Write** with `--write`, then look at `git diff` to confirm the user's own text is intact.

## The guide

English by default: it costs fewer tokens. Ask when the repo's docs are in another language or the user mentions a team; use the language they pick for the whole guide. The command table stays English because the hook reads it.

Use these sections; drop one that would be empty, and one the user's own text already covers:

```markdown
## Project overview
What it does, for whom, how it runs (app, service, CLI), main stack with versions only where they matter. 2–5 lines.

## Layout
- `src/printer/`: talks to the device; `client.ts` is the only place that opens a connection
Every directory that matters: its responsibility and key file, and what must not depend on what.
Then the main flow in one line: `App.tsx` → `store.ts` → `render.ts` → `client.ts`

## Conventions
Rules a newcomer would break: where new code of each kind goes, naming, state, errors, styling, generated files, commit style.

## Tests
Framework, where tests live, what is faked and with which helper, what needs a device or service.

## Pitfalls
- What goes wrong, why, and what to do instead. `path/file.ts`
```

| Keep | Leave out |
|------|------|
| Specific to this repo, can't be guessed from one file | "Write clean code", language basics, framework docs |
| Rules with the reason and a path | File-by-file listings, what a name already says |
| Things that already broke once | Versions, counts and dates that go stale |
| Commands not in the table | Commands already in the table, secrets, tokens, personal paths |

Write plain statements, one fact per line, paths in backticks (the script checks them). Unsure whether something is a rule or an accident? Ask the user or leave it out.

## Rerun

Rerun after new modules, a new build tool, or when the guide misleads. The init block is regenerated (`--set` commands stay). The guide is never overwritten without `--guide`: start the new draft from the current one, keep lines the user added, fix only what the code contradicts, and show what you removed. Projects set up by ks-init before 0.11.0 are upgraded the same way.

## Where text goes

The script never drops the user's own text; it only changes the marked blocks, plus:

- No AGENTS.md yet: CLAUDE.md's text moves there unchanged and CLAUDE.md becomes `@AGENTS.md`. omp ignores CLAUDE.md next to an AGENTS.md, and Codex never reads it, so rules left behind would be lost to them. If the user objects, use `--target CLAUDE.md`.
- Both exist with their own text: each keeps it; CLAUDE.md gains the reference. Offer to move shared rules to AGENTS.md.
- Neither exists: both are created. One is a symlink to the other: only the real file is written.
