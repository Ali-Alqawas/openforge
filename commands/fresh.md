---
description: Save a crisp session handoff capsule (.openforge/HANDOFF.md) and update project memory (.openforge/BRAIN.md) before switching to a fresh, faster session.
---
Create a high-signal continuity handoff so the user can immediately open a fresh OpenCode session with full project awareness and zero re-explaining.
Optional focus from user: $ARGUMENTS

## Strict Rules
1. **Resolve Target Project Root First:** Never create `.openforge/` inside `$HOME` or `/`. If launched outside a repository, resolve the active project root from conversation context or `$ARGUMENTS`; if still ambiguous, ask the user for the project path before writing.
2. **Keep `.openforge/` Untracked:** Ensure `.openforge/` is listed in `<project_root>/.git/info/exclude` (when `.git` is a directory). Never add `.openforge/` to git staging or commit it.
3. **Zero Secrets:** Never write `.env` values, API keys, passwords, temporary credentials, or raw session tokens into `BRAIN.md` or `HANDOFF.md`.
4. **Update `<project_root>/.openforge/BRAIN.md` (Long-Term Memory — keep under 90 lines):**
   - Merge only durable project facts learned in this session: architecture/stack, key entry points, verified build/test commands, production/DB guardrails, and recurring pitfalls/decisions.
   - Deduplicate and prune obsolete notes so the file stays compact.
5. **Write `<project_root>/.openforge/HANDOFF.md` (Active Session Capsule — keep under 75 lines):**
   Use these exact concise sections:
   - **Current Objective:** 1–2 lines on what we are actively working on.
   - **Completed (Verified):** concrete achievements, commits/hashes, and checks passed.
   - **Active Files & Protected Constraints:** files currently in progress + any pre-existing unstaged files or live-server rules that must NOT be touched.
   - **Exact Next Step:** the single clearest immediate action for the next session.
   - **Open Decisions / Risks:** any pending approvals or blockers (if none, write "None").
6. **Final User Message (in user's language):**
   Confirm both files are saved cleanly, summarize the next step in 1 line, and instruct the user clearly:
   > Open a new session now and simply type **"أكمل"** / **"continue"** — OpenForge will restore your project memory automatically.
