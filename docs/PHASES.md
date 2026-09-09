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

## Phase 2+ (not built)

- Resume Center (attention / next-action focused views)
- Search
- Settings
- Tasks / notes / decisions / checkpoints / links / activity
- Richer dashboards

Do **not** create tables for Phase 2 entities until those phases start.
