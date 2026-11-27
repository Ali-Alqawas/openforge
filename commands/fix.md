---
description: Diagnose and fix a bug, test failure, or build error using @debugger with the strict Two-Strike Rule.
---
Investigate and resolve this issue with strict root-cause discipline:
$ARGUMENTS

## Protocol
1. Invoke `@debugger` (or follow its exact protocol if unavailable).
2. Read the full error/stack trace, form 2–3 ranked hypotheses, and prove the root cause with `file:line` evidence BEFORE editing.
3. Apply the minimal, clean fix — never silence types, disable tests, or hack around symptoms.
4. Re-run the exact failing verification command to prove resolution.
5. **Two-Strike Rule:** Maximum 2 disciplined attempts. If still failing after Attempt 2, STOP immediately and report proven findings, attempts made, and clear options in the user's language.
6. After a confirmed fix, briefly mention if the root cause is worth saving via `/remember`.
