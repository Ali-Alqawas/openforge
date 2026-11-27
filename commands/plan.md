---
description: Run read-only architectural planning via @architect, save plan to .openforge/PLAN.md, and pause for approval.
---
Plan this task in strict READ-ONLY mode before making any code edits:
$ARGUMENTS

## Protocol
1. Invoke `@architect` (or assume its exact read-only constraints if unavailable) to inspect relevant files, types, schemas, auth/session boundaries, and tests.
2. Produce a crisp, atomic execution plan covering:
   - Exact files to create/modify.
   - Schema / migration / backward-compatibility impact.
   - Edge cases & security checks.
   - Exact verification commands for this repo's stack.
3. If inside a valid project root (never `$HOME`), save the plan to `<project_root>/.openforge/PLAN.md` (ensuring `.openforge/` is in `.git/info/exclude`) so `git status` stays completely clean.
4. Present the concise plan in the user's language and **STOP completely** to wait for user approval before editing any source file.
