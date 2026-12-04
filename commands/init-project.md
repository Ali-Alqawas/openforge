---
description: Scout the repository and build a compact .openforge/BRAIN.md index (stack, paths, verify commands, invariants).
---
Bootstrap a token-saving repo index in `<project_root>/.openforge/BRAIN.md`.
Optional path/notes: $ARGUMENTS

1. **Target Root:** Resolve from `$ARGUMENTS` or current repo (abort on `$HOME` or `/`).
2. **Scout (Read-Only):** Use targeted `glob`/`grep` and inspect manifest/CI files (`package.json`, `pubspec.yaml`, `pyproject.toml`, `go.mod`, `Cargo.toml`, `.github/workflows`, `docker-compose*.yml`, existing `AGENTS.md`). Run `git -C <root> status --short`.
3. **Write `<project_root>/.openforge/BRAIN.md` (<= 2400 chars, dense bullet index — no prose):**
   - `## Stack`: languages, frameworks, package manager, DB/ORM
   - `## Index`: key dirs, entry points, auth/config/schema paths (saves blind searches)
   - `## Verify`: exact fastest check (`typecheck`/targeted test) + full `build`/suite commands
   - `## Invariants`: repo `AGENTS.md` pointer (never overwrite it), protected files, DB/deploy rules
4. Ensure `.openforge/` is in `.git/info/exclude`. Reply concisely in the user's language.
