---
description: Save a durable rule, decision, or fix into .openforge/BRAIN.md for future sessions.
---
Persist into `<project_root>/.openforge/BRAIN.md`:
$ARGUMENTS

1. Resolve `<project_root>` (never `$HOME` or `/`). If `$ARGUMENTS` is empty, extract the key unrecorded rule/fix from this session.
2. Read existing `BRAIN.md` (if any), merge cleanly, deduplicate, and keep total file `<= 2400` chars (dense bullets).
3. Never store secrets, tokens, keys, or `.env` values. Ensure `.openforge/` is in `.git/info/exclude`.
4. Confirm concisely in the user's language.
