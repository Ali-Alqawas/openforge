---
description: Diagnose and fix a bug, test failure, or build error using @debugger under the Two-Strike Rule.
---
Investigate and resolve with root-cause discipline:
$ARGUMENTS

1. Invoke `@debugger` (or follow its exact protocol if unavailable).
2. Read the full error/stack trace, rank 2–3 hypotheses, and prove root cause (`file:line`) BEFORE editing.
3. Apply minimal clean fix (never disable tests or add `@ts-ignore`/`any`) and re-run the exact failing command.
4. **Two-Strike Rule:** Max 2 attempts; if Attempt 2 fails, STOP and report findings, attempts, and options. Note if worth saving via `/remember`.
