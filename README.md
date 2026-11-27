# OpenForge

[![CI](https://github.com/Ali-Alqawas/openforge/actions/workflows/ci.yml/badge.svg)](https://github.com/Ali-Alqawas/openforge/actions/workflows/ci.yml) ![Node >=18](https://img.shields.io/badge/node-%3E%3D18-brightgreen) ![Zero Dependencies](https://img.shields.io/badge/dependencies-0-blue) ![License: MIT](https://img.shields.io/badge/license-MIT-green)

**A zero-dependency agentic engineering harness, programmatic safety guard, and smart session continuum for [OpenCode](https://opencode.ai) (V1 & V2).**

[النسخة العربية (README.ar.md)](./README.ar.md) | [Complete Usage & Scenarios Guide (docs/USAGE.md)](./docs/USAGE.md)

OpenForge upgrades OpenCode globally so every repository — across TypeScript/Next.js/NestJS, Flutter/Dart, Python/Django, Go, Rust, or Docker — automatically gets disciplined planning, read-only code review, Two-Strike debugging, catastrophic-command protection, and effortless session continuity without repetitive prompts.

---

## Why OpenForge?

| Problem | How OpenForge Solves It |
| :--- | :--- |
| Long sessions degrade ("context rot"), yet developers hesitate to open fresh ones | **Session Continuum + Health Watchdog:** monitors session age, compactions, context ratio, and error churn, guides you to run `/fresh`, and auto-injects `.openforge/BRAIN.md` + `HANDOFF.md` into the new session. |
| Models ignore prose-only "read-only" or safety instructions | **Deterministic Enforcement:** locks `write/edit/patch/bash/shell` on read-only agents AND intercepts dangerous shell commands in `plugins/openforge.js` before execution. |
| Repetitive prompting (`@architect`, "don't commit", "verify build") | **Automatic Complexity Router:** classifies Tier 0–3 tasks automatically, enforces plan-before-edit for non-trivial changes, and runs stack-appropriate verification. |
| Launching OpenCode from `$HOME` pollutes home or loses repo context | **Dynamic Target Root & Home-Guard:** protects `$HOME`, resolves target repo roots dynamically, and hides `.openforge/` silently via `.git/info/exclude`. |
| Installers overwrite API keys, custom commands, or third-party plugins | **Non-Destructive Installer:** merges `AGENTS.md` inside managed markers, backs up conflicting legacy files, never touches `opencode.json` or auth files, and includes a live `doctor` check. |

---

## Quick Install

**Requirements:** Node.js `>= 18` and OpenCode (V1 or V2).

### Linux / macOS
~~~bash
git clone https://github.com/Ali-Alqawas/openforge.git
cd openforge
./install.sh
~~~

### Windows (PowerShell)
~~~powershell
git clone https://github.com/Ali-Alqawas/openforge.git
cd openforge
.\install.ps1
~~~
*(If PowerShell blocks local scripts, run: `powershell -ExecutionPolicy Bypass -File .\install.ps1`)*

### Installer Options
| Action | Linux / macOS | Windows (PowerShell) |
| :--- | :--- | :--- |
| Preview without modifying files | `./install.sh --dry-run` | `.\install.ps1 -DryRun` |
| Update installation | `./install.sh --update` | `.\install.ps1 -Update` |
| Run health & runtime self-test | `./install.sh --doctor` | `.\install.ps1 -Doctor` |
| Clean uninstall (keeps user config) | `./install.sh --uninstall` | `.\install.ps1 -Uninstall` |

---

## Built-In Agents (Auto-Orchestrated)

- **`@architect`** *(Read-Only)* — Inspects architecture, DB schemas, backward compatibility, and edge cases to design atomic execution plans before any edit.
- **`@debugger`** *(Two-Strike Rule)* — Proves root cause with `file:line` evidence before patching; stops cleanly after 2 failed attempts instead of thrashing.
- **`@reviewer`** *(Read-Only)* — Audits `git diff` across correctness, auth/RBAC isolation, secret hygiene, scope creep, and performance.
- **`@explorer`** *(Read-Only, Fast)* — Locates symbols, routes, and configs in large repositories with minimal token usage.

*If any subagent hits a provider rate limit, the primary agent automatically falls back to the same strict role and constraints.*

---

## Slash Commands

| Command | Purpose |
| :--- | :--- |
| `/fresh` | Saves active progress into `.openforge/HANDOFF.md` and durable lessons into `.openforge/BRAIN.md` so you can switch to a clean, fast session and type `"continue"`. |
| `/remember <rule>` | Persists a durable decision, convention, or bug fix into `.openforge/BRAIN.md`. |
| `/init-project` | Scouts any repository and bootstraps `.openforge/BRAIN.md` with its stack map and real verification commands. |
| `/plan <task>` | Runs read-only planning via `@architect`, saves to `.openforge/PLAN.md`, and stops for approval. |
| `/fix <error>` | Runs root-cause debugging via `@debugger` under the Two-Strike Rule. |
| `/review [ref]` | Audits current diff or a commit via `@reviewer` without editing files. |
| `/ship` | Stages only task-scoped files (protecting pre-existing unstaged work), commits cleanly, pushes without `--force`, and verifies with `@reviewer`. |

---

## Programmatic Safety Guard

Blocked automatically before execution (explicit override: `OPENFORGE_UNSAFE_ALLOW=1`):
- `git push --force` / `git push -f` (`--force-with-lease` stays allowed)
- `git reset --hard` and `git clean -f`
- `docker compose down -v` and `docker system/volume prune`
- Catastrophic `rm -rf` targeting `/`, `~`, `$HOME`, or `.`
- Dumping raw `.env` secrets (`cat .env`, `head .env.production`), while allowing `.env.example`
- Destructive DB wipes (`DROP DATABASE`, `DROP SCHEMA`, `prisma migrate reset`)

---

## External AI Bridge

To have any external AI assistant (Gemini, Claude, ChatGPT) generate prompts tailored to OpenForge, share [`bridge/PROMPT_ARCHITECT_SPEC.md`](./bridge/PROMPT_ARCHITECT_SPEC.md) with it, then describe your task in 2 lines.

---

## Development & Tests

~~~bash
npm test
npm run install:dry-run
~~~
