---
description: Save ultra-terse .openforge/HANDOFF.md and update .openforge/BRAIN.md before switching to a fresh session.
---
Save a compact continuity capsule so the next session starts immediately with zero exploration.
Optional focus: $ARGUMENTS

1. **Root & Exclude:** Resolve target `<project_root>` (never `$HOME` or `/`). Ensure `.openforge/` is in `.git/info/exclude` (or common git dir for worktrees); never stage or commit it.
2. **Zero Secrets:** Never write `.env` values, keys, tokens, or passwords.
3. **Update `<project_root>/.openforge/BRAIN.md` (<= 2400 chars, dense index):** Keep only durable repo index (stack, key paths/entry points, fast verify + build commands, critical invariants). Deduplicate and prune stale notes.
4. **Write `<project_root>/.openforge/HANDOFF.md` (<= 1600 chars, bulleted only — NO prose):**
   - `## Objective`: 1 line
   - `## Done (Verified)`: bullets with files/hashes/checks
   - `## Active & Protected Files`: in-progress files + pre-existing dirty/live rules
   - `## Next Step`: exact immediate action
   - `## Blockers`: pending approvals or `None`
5. Reply in the user's language: confirm saved files, state next step in 1 line, and tell the user to open a new session and type `"أكمل"` / `"continue"`.
