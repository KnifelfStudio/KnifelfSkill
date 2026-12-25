---
name: kkclarify
description: "Clarify requirements before coding: one question at a time, 2-3 options with a recommendation. Use before building a feature or changing behavior, or when a request is vague."
---

# Clarify requirements

Turn a vague idea into a short design the user has approved.

## Iron law

**No code, no project scaffolding, no file edits until the user confirms the design.** Even simple requests get confirmed; a simple design can be three sentences.

## Process

1. **Look first**: read relevant files, docs, recent commits. Don't ask what you can look up.
2. **Ask the purpose**: one question at a time, with options when possible. Learn: the problem, who it's for, what counts as done, constraints.
3. **Ladder step 1**: does it need doing? Is there a smaller version that solves the core problem? Too big: split into independently shippable pieces; do the first.
4. **Offer options**: 2–3 approaches, one-line trade-off each; recommend the smallest that fully solves it, with reasons.
5. **Present design in sections**: structure, data flow, error handling, testing, scaled to complexity. After each, ask "is this right?"; revise on mismatch.
6. **Write it down**: after approval, save to `docs/knifelfskill/specs/YYYY-MM-DD-<topic>.md` (or the user's preferred location), see Location, and tell the user the path.
7. **Hand off**: multi-step work → `kkplan`; a one- or two-step change → straight to `kktdd`.

## Location

Local note, not for git: never commit it or `git add -f` it. When you write it with the file-writing tool, the KnifelfSkill hook adds the folder to the repo's local ignore list (`.git/info/exclude`). If `git status` still shows it, add the line `**/docs/knifelfskill/` there yourself; don't touch `.gitignore`. Files committed earlier stay tracked; leave them.

User wants these files committed: add `!docs/knifelfskill/` to `.gitignore`.

## Principles

- One question per message.
- YAGNI: remove every unrequested feature from the design.
- Unsure? Ask; don't decide for the user.

## Excuses

| Excuse | Reality |
|------|------|
| "It's clear, no need to ask" | Your reading may differ from theirs; confirming costs less than rework. |
| "Prototype first" | Prototypes become production code, carrying unexamined assumptions. |
| "Too many questions annoy users" | One at a time doesn't; rework does. |
| "Let me look at the code first" | Fine, but come back to confirm the design; don't edit along the way. |

## Levels

- `lite`: if clear, restate your understanding in one line; start once the user agrees.
- `ultra`: also ask "what if we don't do it?" and raise parts that don't hold up.
