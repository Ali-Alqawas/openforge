---
description: Run a strict read-only security, correctness, and scope audit via @reviewer on current changes or a specific commit.
---
Perform a strict read-only review of the current changes (or target specified below):
$ARGUMENTS

## Protocol
1. Invoke `@reviewer` (or assume its exact read-only role if unavailable).
2. Inspect `git status --short` and `git diff` / `git diff --cached` (or `git show <ref>` if specified), using `git -C <project_root>` when outside the repo.
3. Audit strictly for:
   - Logic bugs, edge cases, async/null crashes, race conditions.
   - Security flaws (auth/RBAC, tenant isolation, injection, header/cookie safety).
   - Secret/token/password leaks in logs, errors, audit tables, or client bundles.
   - Scope creep, unintended migrations, or touched pre-existing unrelated files.
4. Output findings grouped into **CRITICAL**, **IMPORTANT**, **MINOR**, and a clear **Verdict (`LGTM` or `BLOCKED`)** in the user's language. Do not modify any files during review.
