# OpenForge — Deep Stack Detection & Verification Matrix

Use this reference when planning, initializing a project, or verifying unfamiliar stacks. Always prefer commands declared in the repo's own `package.json`, `Makefile`, `justfile`, or CI workflow over generic defaults.

## 1. JavaScript / TypeScript / Monorepos
- **Package Manager Detection:**
  - `pnpm-lock.yaml` -> `pnpm` (monorepo: `pnpm --filter <pkg> <script>`)
  - `yarn.lock` -> `yarn`
  - `bun.lock` / `bun.lockb` -> `bun`
  - `package-lock.json` -> `npm`
- **Verification Order:**
  1. Shared/internal packages build first (if touched).
  2. `typecheck` (e.g. `tsc --noEmit`) on touched apps/packages.
  3. Targeted unit/integration tests, then suite check.
  4. Production `build` (Next.js, Vite, NestJS, etc.) to catch SSR/bundle/import-split regressions.
- **Next.js / NestJS Checks:**
  - Verify server vs client boundary (`"use client"`), bundle separation for admin routes, `metadataBase` / `robots` SEO tags, and CORS `allowedHeaders` when adding custom headers.

## 2. Flutter / Dart
- **Detection:** `pubspec.yaml`
- **Verification Order:**
  1. `dart analyze` (must be zero errors; report warnings).
  2. `flutter test` (targeted test file first, then full suite).
  3. Codegen check if `build_runner` / `freezed` / `riverpod_generator` is present.
- **Note:** Never commit generated secrets or break iOS/Android platform configs when editing Dart-only logic.

## 3. Python / Django / FastAPI
- **Detection:** `pyproject.toml`, `requirements.txt`, `manage.py`
- **Env Detection:** Prefer `.venv/bin/python` or `uv run` / `poetry run` if present.
- **Verification Order:**
  1. Django: `python manage.py check` + `python manage.py makemigrations --check --dry-run` (to guarantee no unintended schema drift).
  2. Tests: `pytest` (or `python manage.py test`).
  3. Lint/Types: `ruff check .` / `mypy` if configured in `pyproject.toml`.

## 4. Go & Rust
- **Go (`go.mod`):** `go vet ./...`, `go test ./...`, `go build ./...`.
- **Rust (`Cargo.toml`):** `cargo check`, `cargo test`, `cargo clippy` (if installed).

## 5. Databases & Migrations (Prisma, Drizzle, Alembic, Django)
- **Golden Rule:** Never create or run a migration automatically in production or without explicit user sign-off.
- Before proposing a schema change, inspect existing columns/indexes carefully; reuse existing fields when semantically exact.
- If a migration is unavoidable, document rollback strategy and zero-downtime compatibility (expand-and-contract).

## 6. Docker & Live Server Deployments
- Always inspect `docker compose ps` and `git status --short` before acting.
- Validate compose changes with `docker compose config -q`.
- Prefer minimal-impact service rebuilds: `docker compose up -d --build --no-deps <service>`.
- Never run `docker compose down -v`, `docker system prune --volumes`, or touch `.env` secrets without explicit confirmation.
- Verify real runtime behavior after deploy: container health + clean logs + live HTTP/asset `curl` assertions.
