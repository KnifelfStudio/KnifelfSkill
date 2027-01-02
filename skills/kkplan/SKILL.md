---
name: kkplan
description: Plan a clear multi-step task as small tasks, each with files, a failing test and a verify command, before touching code.
---

# Write a plan

Write a plan someone else (or another agent) can follow as-is. Assume the executor doesn't know the repo but codes well.

## Location

`docs/knifelfskill/plans/YYYY-MM-DD-<feature>.md`, unless the user prefers elsewhere. Tell the user the path.

Local note, not for git: never commit it or `git add -f` it. When you write it with the file-writing tool, the KnifelfSkill hook adds the folder to the repo's local ignore list (`.git/info/exclude`). If `git status` still shows it, add the line `**/docs/knifelfskill/` there yourself; don't touch `.gitignore`. Files committed earlier stay tracked; leave them.

User wants these files committed: add `!docs/knifelfskill/` to `.gitignore`.

## Structure

Three lines up top: **Goal** (one sentence), **Approach** (two or three sentences), **Files** (list).

Then tasks. Each:

```markdown
### Task N: <name>

Files: create `path/a`; modify `path/b:line range`; test `tests/path/c`
Depends on: Task M (this task uses its code), or none

- [ ] Write failing test: <test name>, asserting <specific behavior> (key code)
- [ ] Run `<command>`, expect failure because <reason>
- [ ] Write the least code to pass (key code)
- [ ] Run `<command for the modules this task touches>`, expect pass
- [ ] Commit the code: `<commit message>`
```

## Rules

- **Minutes per step**: one thing per step.
- **No gaps**: no "TODO", "fill in later", "same as task 3". Every step names files, key code and commands.
- **Filter tasks with the ladder**: run each task through the seven-step ladder; drop unneeded ones, name what to reuse.
- **Checked facts**: library APIs, config keys and commands come from the versions the project resolves, looked up in their docs or source. Note the version in the task; mark what you couldn't check.
- **Lean tests**: one behavior per test, table-driven edges, no tests for trivial changes.
- **Room to run side by side**: `Depends on` names only tasks whose code this one uses; where it costs nothing, tasks that don't depend on each other change different files.
- **Bottom-up**: dependencies first; after every task the repo builds and the tests of the modules it touched pass. The full suite, lint and cross-platform checks go in the last task, once; don't add them to every task.

## Self-check

Check against the requirements: does every requirement have a task? Any task not in the requirements? Consistent naming? Fix issues directly.

## Handoff

After writing, ask the user how to execute:

1. `kksubagent`: a new subagent per task, independent ones side by side, and a separate reviewer at points set by amount and risk (recommended for many tasks).
2. In this session, task by task, confirming each with `kkverify`.
