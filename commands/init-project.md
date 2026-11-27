---
description: Inspect the repository automatically and bootstrap .openforge/BRAIN.md with stack map, verification commands, and safety guardrails.
---
Bootstrap OpenForge project memory for this repository.
Optional path or notes: $ARGUMENTS

## Protocol
1. **Resolve Target Root:** Use `$ARGUMENTS` if it contains a path, otherwise the current repository root. Abort if targeting `$HOME` or `/`.
2. **Scout Read-Only:** Delegate to `@explorer` (or inspect directly if unavailable) to identify:
   - Tech stack, monorepo packages/apps, framework versions, and database/ORM setup.
   - Real verification scripts from `package.json`, `pubspec.yaml`, `pyproject.toml`, `Makefile`, or CI workflows (consult `~/.config/opencode/openforge/stack-matrix.md`).
   - Key entry points, auth/config files, and any existing `AGENTS.md` or `docker-compose*.yml`.
   - Current git branch and any pre-existing modified files (`git -C <root> status --short`).
3. **Create/Update `<project_root>/.openforge/BRAIN.md` (under 90 lines):**
   - Stack & Repository Map
   - Verified Commands (typecheck / lint / test / build)
   - Project Conventions & Safety Guardrails (never overwrite an existing repo `AGENTS.md`; reference it instead)
4. Ensure `.openforge/` is added to `<project_root>/.git/info/exclude`.
5. Reply in the user's language with a compact summary of what OpenForge discovered and remind the user they can run `/fresh` anytime to carry context across sessions.
