---
description: Stage only task-scoped files, commit with Conventional Commits, push without force, and verify risky diffs.
---
Safely commit and push ONLY intended task files:
$ARGUMENTS

1. **Inspect:** Run `git status --short` and `git branch --show-current`.
2. **Isolate:** Stage ONLY explicit task paths (`git add <paths>`); NEVER `git add -A`/`.` when unrelated dirty files exist. Confirm zero `.env`, secrets, or `.openforge/` files are staged (`git diff --cached --stat`).
3. **Commit & Push:** Conventional Commit (`feat(...)`, `fix(...)`, etc.), then `git push -u origin <branch>` (never `--force`).
4. **Scoped Verification:** Invoke `@reviewer` ONLY if the diff touches Tier 3 areas (auth/RBAC/sessions/DB/payments/infra) or >5 files, or if requested; otherwise verify `git show --stat HEAD` and clean `git status --short` directly in this session.
5. Report branch, commit hash/message, `git show --stat HEAD`, and `git status --short` in the user's language.
