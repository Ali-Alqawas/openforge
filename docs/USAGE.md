# OpenForge Complete Usage & Scenarios Guide

[النسخة العربية (USAGE.ar.md)](./USAGE.ar.md) | [Back to README](../README.md)

This guide covers OpenForge's Lean Complexity Router, prompt-cache preservation, opt-in subagents, 7 slash commands, Session Continuum, and hardened Safety Guard.

---

## 1. Lean Complexity Router (Token-Efficient by Default)

| Tier | Scope | Behavior |
| :--- | :--- | :--- |
| **Tier 0 / 1 / 2** | Questions, isolated fixes, standard features up to ~5–6 files | Runs directly in the **same cached session** (targeted `glob`/`grep` before full file reads, atomic edits, fastest relevant verification like `typecheck` or affected tests; full `build` at milestones/pre-ship). No automatic `@architect` or `@reviewer` fan-out. |
| **Tier 3 (Critical)** | Auth, RBAC, Sessions, DB Schema/Migrations, Payments, Live Production | Brief read-only plan + **approval gate** (unless user explicitly says "implement directly"), zero-migration preference, security/isolation tests, and `@reviewer` read-only audit on `git diff`. |

---

## 2. Subagents (Opt-In & Context-Isolated)

Subagents are invoked only via slash commands (`/plan`, `/review`, `/fix`), **Tier 3** tasks, or when Attempt 1 fails on a non-obvious root cause (never for trivial syntax/import/type errors). Subagent sessions automatically skip server hydration, coach toasts, and `HANDOFF.md` (`@explorer` also skips `BRAIN.md`).

- **`@architect`** *(Read-Only: `write/edit/patch/bash/shell: false`)* — Atomic plans for Tier 3 and `/plan`.
- **`@debugger`** *(Two-Strike Rule)* — Reads full trace, proves `file:line` root cause before editing, max 2 attempts.
- **`@reviewer`** *(Read-Only + Git Allowlist)* — `permission` frontmatter + plugin guard restrict bash to read-only `git status/diff/show/log` when agent identity is exposed by OpenCode.
- **`@explorer`** *(Read-Only, Fast)* — Compact `file:line` maps.

---

## 3. Slash Commands

| Command | Behavior |
| :--- | :--- |
| `/init-project [path]` | Scouts repo and creates a dense `.openforge/BRAIN.md` index (`<=2400` chars: stack, entry paths, verify commands, invariants). |
| `/fresh [focus]` | Updates `.openforge/BRAIN.md` (`<=2400` chars) and writes bulleted `.openforge/HANDOFF.md` (`<=1600` chars) so `"continue"` / `"أكمل"` resumes immediately. |
| `/remember <rule>` | Merges a durable rule/fix into `.openforge/BRAIN.md` (deduplicated, zero secrets). |
| `/plan <task>` | Runs read-only `@architect` planning, saves `.openforge/PLAN.md`, and pauses for approval. |
| `/fix <error>` | Routes stubborn errors to `@debugger` under the Two-Strike Rule. |
| `/review [ref]` | Audits `git diff` or `<ref>` via `@reviewer` without modifying files. |
| `/ship [scope]` | Stages explicit task paths only, commits with Conventional Commits, pushes without `--force`, and invokes `@reviewer` on risky/Tier 3/large (>5 files) diffs. |

---

## 4. Cache-Preserving Session Continuum & Watchdog

- **Zero Mid-Session Cache Busting:** Memory injection is pinned on the first `experimental.chat.system.transform` turn (`state.pinnedMemoryBlock`) and stays byte-identical across turns until compaction (`session.compacted` / `experimental.session.compacting`). Coach notifications use TUI toasts only (zero `systemNote` token overhead).
- **Prompt-Injection Defense:** `.openforge/BRAIN.md` and `HANDOFF.md` are skipped if tracked in Git (`git ls-files`) and wrapped inside `<project_reference_notes untrusted="true">` with closing-tag breakout escaping.
- **Git Worktree Support:** `ensureGitExcluded` resolves `.git` files (`gitdir:` + `commondir`) as well as standard `.git/` directories.
- **Watchdog Signals:** Tracks live `message.updated` / `message.part.updated` token usage, session age (`24h`/`48h`), compactions (`1`/`2+`), message count (`28`/`50`), tool calls (`35`/`65`), and shell-only consecutive errors (`3+`).

---

## 5. Hardened Programmatic Safety Guard

Blocked across shell tools (`bash`, `shell`, `run_shell`, `terminal`) AND file-reading/search tools (`read`, `view`, `grep`, `glob`, `cat`, `list`, `ls`, `find`, `edit`, `write`, `patch`) — override externally only when needed via `OPENFORGE_UNSAFE_ALLOW=1`:

| Rule | Blocked | Allowed |
| :--- | :--- | :--- |
| `git-force-push` | `git push --force`, `-f`, `-fu`, `+branch:branch` (even with `-c`/`-C "/path with spaces"`) | Regular `git push`, `--force-with-lease` |
| `git-reset-hard` / `git-clean-force` | `git reset --hard`, `git clean -f` / `-fd` | `git stash`, `git clean -n` |
| `docker-down-volumes` / `docker-volume-prune` | `docker compose down -v`, `docker system/volume prune` | `docker compose up -d --build --no-deps <svc>` |
| `rm-rf-catastrophic` | `rm` with `-rf`, `-r -f`, `--recursive --force` on `/`, `~`, `$HOME`, `"$HOME"`, `${HOME}`, `./*`, `.` | Explicit paths like `rm -rf dist/` |
| `env-secret-dump` / `env-file-access` | Raw `.env*` reads across file tools and `cat/head/tail/less/more/sed/awk/grep/rg/nl/base64/strings/cp/mv/tee`, `printenv`, bare `env`, inline `node -e` / `python -c` / `python3 -c` reading `.env` | `.env.example`, `.env.sample`, `.env.template`, `.env.dist` |
| `db-destructive-wipe` | `DROP DATABASE/SCHEMA/TABLE`, `TRUNCATE TABLE`, `prisma migrate reset`, `prisma db push --force-reset`, `manage.py flush` | Safe read/schema inspection |

> Also note: `openforge/stack-matrix.md` remains installed in `~/.config/opencode/openforge/stack-matrix.md` as an optional human/deep-stack reference, without routine automatic reads on everyday tasks.
