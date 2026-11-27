# OpenForge Complete Usage & Scenarios Guide

[النسخة العربية (USAGE.ar.md)](./USAGE.ar.md) | [Back to README](../README.md)

This guide explains every component of **OpenForge** in detail — the automatic router, all 4 locked agents, all 7 slash commands, the Session Continuum & Health Watchdog, the programmatic Safety Guard, and **8 practical real-world workflows**.

---

## 1. How OpenForge Works Automatically (Smart Complexity Router)

Once installed, OpenForge operates silently in every repository via the global harness (`AGENTS.md`). You do not need to write boilerplate prompts or manually tag agents on every message. Every request is automatically classified into 4 tiers:

| Tier | Scope | Automatic OpenForge Behavior |
| :--- | :--- | :--- |
| **Tier 0 (Question / Exploration)** | Codebase questions or symbol lookups | Answers directly from verified files; delegates broad searches (>5 files) to `@explorer` to save main-session tokens. |
| **Tier 1 (Trivial Change)** | 1–2 files, low risk (copy, styling, typo, isolated tweak) | Reads target files -> applies minimal edit -> runs smallest relevant check -> concise report. No over-planning. |
| **Tier 2 (Standard Feature / Bugfix)** | >=3 files, new behavior, refactor | 1) Runs `@architect` (read-only) for an atomic plan.<br>2) **Stops for your approval** before editing (unless you say "implement directly").<br>3) Implements in small steps and runs stack verification.<br>4) Runs `@reviewer` on `git diff` and fixes all CRITICAL findings before finishing. |
| **Tier 3 (Critical / High-Risk)** | Auth, RBAC, Sessions, DB Schema/Migrations, Payments, Live Production | Everything in Tier 2 PLUS explicit backward-compatibility checks, zero-migration preference (explicit approval required for any migration), and security/isolation tests. |

---

## 2. The 4 Specialized Agents (Roles & Locked Permissions)

Read-only agents have mutating tools locked programmatically for both OpenCode V1 (`bash`) and V2 (`shell`):

### `@architect` — Principal Software Architect (Strictly Read-Only)
* **Locked Tools:** `write: false`, `edit: false`, `patch: false`, `bash: false`, `shell: false`.
* **Role:** Inspects existing architecture, schemas, auth/session boundaries, `.openforge/BRAIN.md`, and tests to design an atomic step-by-step plan (exact files, edge cases, compatibility impact, and real verification commands) without modifying code.
* **Triggered:** Automatically in Tiers 2–3, or manually via `/plan` or `@architect`.

### `@debugger` — Root-Cause Investigator (Two-Strike Rule)
* **Role:** Follows strict scientific debugging: reads full error/stack trace -> ranks 2–3 hypotheses -> verifies code paths -> states proven root cause with `file:line` evidence BEFORE editing -> applies minimal fix and re-runs the exact failing command.
* **Two-Strike Rule:** Maximum 2 disciplined fix attempts. If still failing after Attempt 2, it **STOPS immediately** and presents proven findings, attempts made, and clear options. Never silences errors, weakens tests, or injects `@ts-ignore` / `any`.
* **Triggered:** Automatically on build/type/test/deploy failures, or manually via `/fix` or `@debugger`.

### `@reviewer` — Staff Security & Quality Reviewer (Read-Only)
* **Locked Tools:** `write: false`, `edit: false`, `patch: false` (read-only `git` commands allowed).
* **Role:** Audits `git diff` across 5 strict axes:
  1. **Correctness:** logic bugs, null/undefined crashes, race conditions, unhandled async errors.
  2. **Security & Isolation:** auth/RBAC bypasses, cross-tenant leaks, injection, cookie/header safety.
  3. **Secret & Log Hygiene:** guarantees zero `.env` values, raw tokens, API keys, or temp passwords leak into logs, audit tables, or client bundles.
  4. **Scope & Git Discipline:** catches unintended edits, touched pre-existing files, or sneaky migrations.
  5. **Performance & Leaks:** N+1 queries, undisposed timers/streams/listeners.
* **Output:** Grouped into `CRITICAL`, `IMPORTANT`, `MINOR` with a clear **`LGTM`** or **`BLOCKED`** verdict.
* **Triggered:** Automatically before completing Tier 2–3 tasks, or manually via `/review` or `@reviewer`.

### `@explorer` — Fast Codebase Scout (Strictly Read-Only)
* **Locked Tools:** `write: false`, `edit: false`, `patch: false`, `bash: false`, `shell: false`.
* **Role:** Locates files, symbols, endpoints, and configs quickly in large repositories and returns a compact `file:line` map to keep main-session context lean.
* **Triggered:** Automatically for broad searches and `/init-project`, or manually via `@explorer`.

> **Graceful Fallback:** If any subagent fails due to provider rate limits or quota errors, the primary agent immediately assumes its exact role and strict constraints (including read-only planning/review) and notes the fallback in one transparent line.

---

## 3. All 7 Slash Commands Explained

Type `/` inside OpenCode to see all commands:

| Command | Purpose & Exact Behavior | Example |
| :--- | :--- | :--- |
| `/init-project [path]` | Scouts the repository via `@explorer`, detects stack & real verification scripts, creates `.openforge/BRAIN.md`, and excludes `.openforge/` via `.git/info/exclude` (never overwrites existing `AGENTS.md`). | `/init-project` |
| `/fresh [focus]` | Distills the current session into `.openforge/HANDOFF.md` (<=75 lines) and updates `.openforge/BRAIN.md` (<=90 lines) with durable lessons so you can open a fresh, fast session and simply type `continue`. | `/fresh focus on next server deploy steps` |
| `/remember <rule>` | Persists a durable architecture decision, convention, or bug fix into `.openforge/BRAIN.md` (deduplicated, zero secrets). If empty, extracts the key lesson from the current conversation. | `/remember never run docker compose down -v on live server` |
| `/plan <task>` | Runs read-only planning via `@architect`, saves to `.openforge/PLAN.md` (untracked in Git), and pauses for your explicit approval. | `/plan add multi-tenant audit export endpoint` |
| `/fix <error>` | Routes a build, test, or runtime failure directly to `@debugger` under the Two-Strike Rule. | `/fix Vitest fails in auth.spec.ts with undefined tenantId` |
| `/review [ref]` | Runs read-only 5-axis audit via `@reviewer` on current `git diff` or a specific commit/ref. | `/review` or `/review HEAD~1` |
| `/ship [scope]` | Stages ONLY task-scoped files by explicit path (protecting pre-existing dirty files), commits with Conventional Commits, pushes without `--force`, and verifies with `@reviewer`. | `/ship commit only apps/web PWA files` |

---

## 4. Session Continuum & Health Watchdog

### How Project Memory Works
OpenForge stores compact continuity files inside `<project_root>/.openforge/` and automatically adds `.openforge/` to `<project_root>/.git/info/exclude` so `git status` stays completely clean:
* **`BRAIN.md`**: Long-term project architecture, verified commands, guardrails, and recurring pitfalls.
* **`HANDOFF.md`**: Active session snapshot — objective, verified completions, protected files, and the exact next step.
* **`PLAN.md`**: Saved plan from `/plan`.

When you open a fresh session, `plugins/openforge.js` automatically injects `BRAIN.md` and `HANDOFF.md` into the new session context AND preserves them during automatic compaction (`Compaction Shield`).

### Session Health Watchdog Thresholds
OpenForge inspects live and even legacy pre-installed sessions using 6 signals, showing a single non-spammy TUI toast + 1-line coach tip when thresholds are reached:

| Signal | Advisory Tip (run `/fresh` after this step) | Rotate Recommendation (run `/fresh` now) |
| :--- | :--- | :--- |
| **Session Age** | `>= 24h` | `>= 48h` |
| **Compactions** | `1` | `>= 2` |
| **Context Window Usage** | `>= 65%` | `>= 80%` |
| **Message Count** | `>= 28` | `>= 50` |
| **Tool Calls** | `>= 35` | `>= 65` |
| **Consecutive Tool Errors** | — | `>= 3` |

### Home-Guard & Dynamic Target Root
If you launch OpenCode from `$HOME` (`~`) and ask it to fix `/path/to/repo/src/app.ts`, OpenForge protects `$HOME` from `.openforge/` creation, dynamically resolves `/path/to/repo` as the active project root, loads its `.openforge/` memory, and directs git commands to use `git -C "<project_root>"`.

---

## 5. Programmatic Safety Guard

`plugins/openforge.js` intercepts shell tools (`bash`, `shell`, `run_shell`, `terminal`) **before execution** and blocks 8 catastrophic command classes:

| # | Rule ID | Blocked Pattern | Allowed Safe Alternative |
| :--- | :--- | :--- | :--- |
| 1 | `git-force-push` | `git push --force` / `-f` | Regular `git push` or `--force-with-lease` |
| 2 | `git-reset-hard` | `git reset --hard` | `git stash` or targeted revert |
| 3 | `git-clean-force` | `git clean -f` / `-fd` | `git clean -n` preview first |
| 4 | `docker-down-volumes` | `docker compose down -v` / `--volumes` | `docker compose up -d --build --no-deps <service>` |
| 5 | `docker-volume-prune` | `docker system/volume prune` | Selective container management |
| 6 | `rm-rf-catastrophic` | `rm -rf /`, `~`, `$HOME`, `.` | Explicit build directory cleanup (e.g. `rm -rf dist/`) |
| 7 | `env-secret-dump` | `cat/head/tail/less/more .env*` | `.env.example`, `.env.sample`, `.env.template`, `.env.dist` |
| 8 | `db-destructive-wipe` | `DROP DATABASE`, `DROP SCHEMA`, `prisma migrate reset` | Safe read/schema inspection |

> **Intentional Override:** Only when explicitly needed in a disposable environment, launch with `OPENFORGE_UNSAFE_ALLOW=1 opencode`.

---

## 6. 8 Practical Real-World Scenarios

### Scenario 1: Onboarding Any Existing Repository
1. Launch `opencode` inside your repository and run `/init-project`.
2. OpenForge creates `.openforge/BRAIN.md` with your stack map and real test/build scripts (while leaving any existing `AGENTS.md` intact).

### Scenario 2: Rescuing a Days-Old Heavy Session
1. Inside the old session, run `/fresh`.
2. Close it and open a brand-new session in the same directory.
3. OpenForge auto-injects your memory and handoff — simply type `continue` to resume immediately at full speed.

### Scenario 3: Building a Standard or High-Risk Feature
1. Describe the feature naturally (no `@` tags needed).
2. OpenForge auto-invokes `@architect`, presents the plan, and pauses for your sign-off.
3. After approval, it implements in atomic steps, verifies with your real stack commands, audits via `@reviewer`, and waits for your permission before any `git commit` or `push`.

### Scenario 4: Quick Trivial Edit
1. Ask for a 1-file copy or CSS tweak directly.
2. OpenForge routes it as Tier 1 — minimal edit, targeted check, zero unnecessary ceremony.

### Scenario 5: Stubborn Build or Test Failure
1. Run `/fix <paste error log>`.
2. `@debugger` proves the root cause with `file:line` evidence and fixes it cleanly within 2 attempts.
3. Run `/remember <root cause lesson>` if you want the repo to remember that pitfall permanently.

### Scenario 6: Clean Shipping with Pre-Existing Unstaged Files
1. Run `/review` if you want an extra read-only check.
2. Run `/ship <brief scope>`.
3. OpenForge stages only your task's files by exact path, commits cleanly, pushes without `--force`, and verifies `git show --stat HEAD` via `@reviewer`.

### Scenario 7: Launching OpenCode from `$HOME`
1. Reference the target project path in your prompt (e.g. `Fix validation in ~/projects/api/src/users.ts`).
2. OpenForge protects `$HOME`, resolves `~/projects/api`, loads its `.openforge/` memory, and scopes git commands safely.

### Scenario 8: Pairing with an External AI Prompt Architect
1. Give [`bridge/PROMPT_ARCHITECT_SPEC.md`](../bridge/PROMPT_ARCHITECT_SPEC.md) to Gemini, Claude, or ChatGPT.
2. Describe your feature or deployment goal in 2 lines — it will generate concise prompts fully aligned with OpenForge's agents and commands.

---

## 7. Updating, Health Checks & Clean Uninstall

From inside your cloned `openforge` folder:

| Task | Linux / macOS | Windows (PowerShell) |
| :--- | :--- | :--- |
| Update after `git pull` | `./install.sh --update` | `.\install.ps1 -Update` |
| Run live health & safety self-test | `./install.sh --doctor` | `.\install.ps1 -Doctor` |
| Dry-run preview | `./install.sh --dry-run` | `.\install.ps1 -DryRun` |
| Clean uninstall (preserves your config) | `./install.sh --uninstall` | `.\install.ps1 -Uninstall` |

* **Backups:** Conflicting legacy agent/command files are automatically backed up to `~/.config/opencode/.openforge-backups/<timestamp>/`.
* **Non-Destructive:** `opencode.json`, auth files, custom commands, and third-party plugins are never modified or deleted.
