---
description: Safely stage only task-scoped files, commit with Conventional Commits, push without force, and verify via @reviewer.
---
Safely commit and push ONLY the intended task changes to the current branch (or target specified by user):
$ARGUMENTS

## Strict Git Discipline
1. **Inspect First (Read-Only):** Run `git status --short` and `git branch --show-current`.
2. **Scope Isolation:**
   - Identify the exact files belonging to the completed task (or explicitly listed in `$ARGUMENTS`).
   - **NEVER** run `git add -A` or `git add .` when unrelated pre-existing modified/untracked files exist in `git status`. Stage ONLY the exact intended files by path.
   - Verify no `.env`, secrets, or `.openforge/` files are staged.
3. **Verify Staged Diff:** Inspect `git diff --cached --stat`. If anything unexpected is staged, unstage it before committing.
4. **Commit & Push Safely:**
   - Commit with a clean Conventional Commit message (`feat(...)`, `fix(...)`, `refactor(...)`, etc.).
   - Push to the current branch upstream WITHOUT `--force` (`git push -u origin <current-branch>`).
5. **Post-Push Audit:** Invoke `@reviewer` (read-only) to verify `git show --stat HEAD`, confirm zero unrelated files leaked into the commit, and confirm clean branch tracking.
6. Report in the user's language: branch name, commit hash & message, `git show --stat HEAD`, final `git status --short`, and reviewer verdict.
