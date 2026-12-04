---
description: Run read-only architectural planning via @architect, save to .openforge/PLAN.md, and pause for approval.
---
Plan in STRICT READ-ONLY mode before editing:
$ARGUMENTS

1. Invoke `@architect` (or assume its read-only constraints if unavailable) to inspect relevant files, schemas, auth boundaries, and tests.
2. Output an atomic plan: exact files, DB/backward-compatibility impact, edge/security cases, and stack verify commands.
3. Inside a valid project root (never `$HOME`), save to `<project_root>/.openforge/PLAN.md` (untracked via `.git/info/exclude`).
4. Present concisely in the user's language and **STOP** for user approval before any edit.
