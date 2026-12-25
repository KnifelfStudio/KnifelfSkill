---
name: kkdebt
description: "List every `shortcut:` comment, or another marker such as TODO, as a tech-debt report. Use for \"list tech debt\"; to find problems nobody marked, use kkaudit."
argument-hint: "[marker, default shortcut:]"
---

# Debt list (read-only)

Per KnifelfSkill rules, every shortcut with a known limit carries a `shortcut: <limit>, <when to upgrade>` comment. This skill collects them so temporary hacks don't quietly become permanent.

## Scan

Covers tracked and new files, skips those ignored by `.gitignore`:

```bash
git grep --untracked -nE '(#|//|/\*|--|;) ?shortcut:'
```

Not a git repo: `grep -rnE` excluding `node_modules`, `build`, `dist`, etc. If the user names another marker (e.g. `/kkdebt TODO`), search that.

Count only markers in comments; skip docs that merely mention the convention and unrelated hits (e.g. keyboard "shortcut").

## Output

Grouped by file, one line each:

`file:line` — what was simplified — limit: <limit from comment> — upgrade when: <trigger from comment>

No trigger in the comment: append `[no trigger]`; these rot fastest. For authorship, add `git blame -L<line>,<line>`.

Last line: `N total, M without an upgrade trigger.` None found: `No debt markers.`

## Scope

Read-only; no code changes. Write to a file (e.g. `KNIFELFSKILL-DEBT.md`) only if the user asks.
