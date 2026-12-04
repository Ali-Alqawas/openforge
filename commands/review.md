---
description: Run strict read-only audit via @reviewer on current changes or a commit ref.
---
Audit in STRICT READ-ONLY mode:
$ARGUMENTS

1. Invoke `@reviewer` (or assume its read-only role if unavailable).
2. Inspect `git status --short` and `git diff` / `git diff --cached` (or `git show <ref>`), using `git -C <root>` if outside the repo.
3. Audit correctness, security/RBAC/tenant isolation, secret leaks, scope creep/dirty files, and performance/leaks.
4. Output `CRITICAL`, `IMPORTANT`, `MINOR`, and `Verdict: LGTM` or `BLOCKED` in the user's language without editing files.
