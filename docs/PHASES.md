# Phases

## Phase 0 — Foundation (this repo)

- Single-package Vite + React + Cloudflare Vite plugin
- Worker entry, SPA assets, D1 binding, migrations folder
- Auth module with Access JWT + explicit local bypass
- Docs, CI (typecheck / lint / test), visual tokens
- Nav stubs for future modules

## Phase 1 — Projects vertical slice (implemented)

- Schema: `projects` only
- API: health + projects CRUD (list/create/get/patch)
- UI: home list, create form, edit page
- Validation + unit tests

## Phase 1.5 — Production wire-up

- Create remote D1 `founder-os` and set real `database_id`
- Apply `0001_projects.sql` remotely
- Deploy to workers.dev
- Cloudflare Access + Worker JWT validation
- Optional `FOUNDER_EMAIL` allowlist secret
- Prove remote vertical slice; no Phase 2 features

## Phase 1.5 status

Production Worker: `founder-os` on workers.dev.
Access: Cloudflare Access self-hosted app protecting the Worker hostname (Founder email allow policy + OTP IdP).
Worker secrets configured: `TEAM_DOMAIN`, `POLICY_AUD`, `FOUNDER_EMAIL` (not committed).
`FOUNDER_OS_DEV_AUTH_BYPASS=0` in production.

## Phase 2 — Decisions, notes, links, checkpoints, resume, tasks (implemented)

- Additive migration `0002_phase2.sql`: decisions, notes, project_links, checkpoints, tasks
- Nested project APIs + `GET /api/resume`
- Pause requires checkpoint; resume clears `paused_at` without deleting checkpoints
- Project detail tabs + Resume Center
- Lightweight tasks with optional promote-to-next-action
- No activity table

## Phase 3 — Search, activity, exports (implemented)

- Additive migration `0003_phase3.sql`: `activity_events` (append-only)
- Activity logging after successful meaningful mutations only
- `GET /api/search`, `GET /api/activity`, `GET|POST /api/export/backup`
- `GET /api/projects/:id/export.md`
- Search + Settings pages; Recent Activity on Home / Project Overview
- No AI / vector / external search; auth unchanged (`FOUNDER_OS_DEV_AUTH_BYPASS=0`)

## Phase 4+ (not built)

- Richer dashboards / analytics
- Optional AI assistance (explicitly out of core)
