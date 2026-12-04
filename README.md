# OpenForge

[![CI](https://github.com/Ali-Alqawas/openforge/actions/workflows/ci.yml/badge.svg)](https://github.com/Ali-Alqawas/openforge/actions/workflows/ci.yml) ![Node >=18](https://img.shields.io/badge/node-%3E%3D18-brightgreen) ![Zero Dependencies](https://img.shields.io/badge/dependencies-0-blue) ![License: MIT](https://img.shields.io/badge/license-MIT-green)

**A zero-dependency, cache-preserving agentic engineering harness, programmatic safety guard, and smart session continuum for [OpenCode](https://opencode.ai) (V1 & V2).**

[النسخة العربية (README.ar.md)](./README.ar.md) | [Complete Usage & Scenarios Guide (docs/USAGE.md)](./docs/USAGE.md)

OpenForge equips OpenCode globally with lean token routing, deterministic safety guards across shell and file tools, and compact repo memory — saving exploration and retry tokens without breaking provider prompt prefix caching.

---

## Why OpenForge?

| Problem | How OpenForge Solves It |
| :--- | :--- |
| Harness overhead & subagent fan-out waste tokens | **Lean Complexity Router + Cache Pinning:** Tier 0/1/2 tasks execute directly in one cached session (targeted `glob`/`grep`, fastest relevant check). Prompt system blocks stay byte-identical across turns (`output.system` pinned until compaction), and coach alerts use zero-token TUI toasts. |
| Long sessions degrade ("context rot") | **Session Continuum + Health Watchdog:** Tracks live token usage, session age, compactions, and shell errors; injects compact `.openforge/BRAIN.md` (`<=2400` chars) + `HANDOFF.md` (`<=1600` chars) wrapped as untrusted reference notes (skipping git-tracked `.openforge/` files). |
| Models bypass text-only safety rules | **Hardened Safety Guard:** Intercepts shell tools AND file-reading/search tools (`read`, `view`, `grep`, `glob`, `cat`, `list`) before execution to block `.env` secret leaks, catastrophic `rm`, force/refspec git pushes, and DB wipes. |
| Launching OpenCode from `$HOME` or worktrees breaks continuity | **Dynamic Root, Home-Guard & Worktree Support:** Protects `$HOME`, resolves repo roots dynamically, and hides `.openforge/` via `.git/info/exclude` (including Git worktrees/submodules). |
| Installers overwrite config or duplicate markers | **Idempotent Non-Destructive Installer:** Deduplicates any prior OpenForge markers in `AGENTS.md`, preserves `opencode.json`/auth/custom plugins, backs up conflicts, and verifies runtime health with `--doctor`. |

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
| Update & deduplicate installation | `./install.sh --update` | `.\install.ps1 -Update` |
| Run health & runtime self-test | `./install.sh --doctor` | `.\install.ps1 -Doctor` |
| Clean uninstall (keeps user config) | `./install.sh --uninstall` | `.\install.ps1 -Uninstall` |

---

## Built-In Agents (Opt-In & Tier 3 Escalation)

Subagents are invoked only on slash commands (`/plan`, `/review`, `/fix`), **Tier 3** critical tasks (Auth, RBAC, Sessions, DB Schema/Migrations, Payments, Live Production), or when a first targeted fix fails on a non-obvious root cause — keeping Tier 0/1/2 fast in one cached session. Subagent sessions also isolate context (skipping server hydration, coach toasts, and `HANDOFF.md`).

- **`@architect`** *(Read-Only)* — Atomic plans for Tier 3 or `/plan`.
- **`@debugger`** *(Two-Strike Rule)* — Evidence-first root cause (`file:line`) for stubborn failures.
- **`@reviewer`** *(Read-Only + Git Allowlist)* — Audits `git diff` via frontmatter `permission` allowlist and plugin guard (`git status/diff/show/log` only).
- **`@explorer`** *(Read-Only, Fast)* — Returns compact `file:line` maps (skips memory injection for minimum token cost).

---

## Slash Commands

| Command | Purpose |
| :--- | :--- |
| `/init-project` | Scouts the repo and writes a dense `.openforge/BRAIN.md` index (stack, paths, fast verify commands, invariants). |
| `/fresh` | Saves terse `.openforge/HANDOFF.md` (`<=1600` chars) and updates `BRAIN.md` (`<=2400` chars) for a clean new session. |
| `/remember <rule>` | Persists a durable decision or fix into `.openforge/BRAIN.md`. |
| `/plan <task>` | Runs read-only planning via `@architect`, saves to `.openforge/PLAN.md`, and pauses for approval. |
| `/fix <error>` | Routes stubborn failures to `@debugger` under the Two-Strike Rule. |
| `/review [ref]` | Audits current diff or commit via `@reviewer` without editing files. |
| `/ship` | Stages only task-scoped files, commits cleanly, pushes without `--force`, and scopes `@reviewer` to risky/large diffs. |

---

## Programmatic Safety Guard

Blocked before execution across shell tools AND file-reading/search tools (`OPENFORGE_UNSAFE_ALLOW=1` overrides externally when explicitly needed):
- `git push --force` / `-f` / `-fu` / `+branch:branch` (including `-c`/`-C "/path with spaces"`; `--force-with-lease` stays allowed)
- `git reset --hard` and `git clean -f`
- `docker compose down -v` and `docker system/volume prune`
- Catastrophic `rm` (`-rf`, `-r -f`, `--recursive --force`) targeting `/`, `~`, `$HOME`, `"$HOME"`, `${HOME}`, `./*`, or `.`
- Raw `.env` secret access across file tools (`read`, `view`, `grep`, `glob`, `cat`, `list`) and shell commands (`cat`, `sed`, `awk`, `grep`, `rg`, `nl`, `base64`, `strings`, `cp`, `mv`, `tee`, `printenv`, `env`, inline `node -e` / `python -c` / `python3 -c`), while allowing `.env.example`, `.env.sample`, `.env.template`, `.env.dist`
- Destructive DB wipes (`DROP DATABASE`, `DROP SCHEMA`, `DROP TABLE`, `TRUNCATE TABLE`, `prisma migrate reset`, `prisma db push --force-reset`, `manage.py flush`)

---

## External AI Bridge

Share [`bridge/PROMPT_ARCHITECT_SPEC.md`](./bridge/PROMPT_ARCHITECT_SPEC.md) with any external AI assistant to generate crisp prompts aligned with OpenForge's lean harness.

---

## Development & Tests

~~~bash
npm test
npm run install:dry-run
~~~
