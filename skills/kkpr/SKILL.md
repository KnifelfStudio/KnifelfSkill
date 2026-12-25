---
name: kkpr
description: "Take a GitHub issue, task or open PR to a cleanly reviewed PR: branch, TDD, verify, push, review-and-fix loop; never merges. Use only when the user invokes /kkpr by name."
disable-model-invocation: true
argument-hint: "[issue URL or number | task description | PR URL]"
---

# Task to PR

Take one task from requirement to a cleanly reviewed PR. The user merges; you don't.

Needs: git, a GitHub repo, logged-in `gh` CLI.

## 1. Get the task

- Argument is an open PR URL: continue that PR, don't open a new one. Read open items with `gh pr view <number> --comments` (conversation and review summaries) and `gh api repos/{owner}/{repo}/pulls/<number>/comments --paginate` (comments on code lines, which the first command leaves out), work on its branch, skip opening a PR in step 3.
- Issue URL or number: `gh issue view <number> --comments`. Tickets in other systems: use the matching connector; if none, ask the user to paste it; don't guess.
- Text or no argument: the task is that text plus what was discussed.
- Restate the task in a sentence or two, list the plan plainly, and state that it includes: pushing a branch, opening a PR, posting review comments on the PR, replying to and resolving comments. **Wait for the user's OK before starting.** Ask before widening scope.

## 2. Branch

- Confirm a clean worktree (`git status`). If dirty, stop and ask; never stash or discard for the user.
- Branch from the latest default branch. Follow the repo's naming convention; otherwise `feat/<number>-<short-desc>` or `fix/<short-desc>`.

## 3. Implement and open PR

- Unclear requirements: ask per `kkclarify`; multi-step: split per `kkplan`.
- Implement per `kktdd`; run the repo's existing tests and lint per `kkverify`; exit codes decide.
- Commit, push, open the PR with `gh pr create --body-file <file>`. Use the repo's PR template if any; otherwise: what changed, why, how tested, what's untested.

## 4. Review loop (max 5 rounds)

Each round:

1. Dispatch a **fresh** subagent (no subagents: clear your head and reread) to review the PR's full diff per `kkreview`; tell it which earlier findings were rejected so it doesn't repeat them.
2. Post findings as a PR review titled `kkreview (round N)`.
3. Handle each: fix it, or reply with the reason for not fixing.
4. Push all fixes for the round at once, then resolve the handled comments.
5. Run `kkverify`. Stop when a review finds nothing new.

Still issues after 5 rounds: stop and list them for the user.

## 5. Deliver

Tell the user: PR link, what was done, review rounds, what was fixed, what was rejected and why, what is unverified. Don't merge; don't delete the branch.
