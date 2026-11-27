---
description: Permanently save a rule, architecture decision, or hard-won bug fix into .openforge/BRAIN.md for future sessions.
---
Persist the following durable project knowledge into `<project_root>/.openforge/BRAIN.md`:
$ARGUMENTS

## Rules
1. Resolve the active `<project_root>` first (never write `.openforge/` in `$HOME` or `/`). If `$ARGUMENTS` is empty, extract the most important unrecorded decision or fix from the current conversation and confirm what you saved.
2. Read existing `.openforge/BRAIN.md` (if present), merge the new fact cleanly into the right section, deduplicate similar entries, and keep the entire file concise (under 90 lines).
3. Never store secrets, tokens, passwords, or `.env` values.
4. Ensure `.openforge/` is excluded in `<project_root>/.git/info/exclude` when inside a git repo.
5. Reply concisely in the user's language confirming the exact saved rule.
