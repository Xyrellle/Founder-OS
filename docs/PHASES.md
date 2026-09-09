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

## Phase 4 — Daily Command Center & UX consolidation (implemented)

- Home Command Center: Needs Attention, Active (incl. Ongoing/Experimental), Next/Planning, Waiting, Next Actions, Resume preview, Recent Activity
- Truthful summary counts (Active / Planning / Waiting / Needs Attention / Paused)
- Compact project rows with emoji+label status signals (attention overrides lifecycle)
- `GET /api/dashboard` — single payload from projects + batched resume checkpoints + activity
- Pure grouping helpers in `src/lib/dashboard.ts` (unit tested)
- App shell Search nav + Ctrl/Cmd+K and `/` shortcut → `/search`
- Responsive CSS for 1440 / 1024 / 768 / 390; no horizontal overflow
- Settings: Export My Data retained (no density/timezone prefs)
- No new migration required; auth unchanged (`FOUNDER_OS_DEV_AUTH_BYPASS=0`)
- No AI

## Phase 5 — Premium UI/UX convergence (implemented)

- Desktop app shell: left sidebar (≥1024) with emerald brand mark + Home / Projects / Resume / Search / Settings; New Project CTA; collapses to top nav below tablet
- Top utility bar: global search affordance → `/search` with ⌘K/Ctrl+K hint; compact “Founder” identity (no notification bell; no new identity API)
- Premium visual system: near-black/charcoal surfaces 0/1/2, emerald accents, warm off-white type, CSS-only green atmospheric glow (no giant background image)
- Home premium grid: greeting + Command Center + truthful summary row; ~3-col desktop layout (Needs Attention + Active | Resume + Next Actions | Recent Activity); Planning + Waiting secondary strip retained
- Card / row polish: status **dot** + label primary (emoji optional); Resume preview cards with last-verified snippet + Resume button
- Resume Center / Search / Project detail / Settings: presentation polish only; Export My Data unchanged in semantics
- Inline SVG nav icons (zero dependency); tiny hover/focus transitions only
- Concept PNG kept untracked (`docs/concept/*.png` gitignored)
- No schema migration; auth unchanged (`FOUNDER_OS_DEV_AUTH_BYPASS=0`)
- Hard truth: no AI Assistant, Focus Mode, fake focus time, weekly %, progress bars, or unimplemented nav/modules

## Phase 6 — Project library & lifecycle completion (implemented)

- Real `/projects` inventory (all lifecycles including PAUSED / CLOSED); Home remains Daily Command Center (CLOSED still excluded from operational Home grouping)
- Client-side library filters (lifecycle / attention / priority / search) + sorts in `src/lib/projectLibrary.ts`
- Guided create at `/projects/new` (defaults PLANNING / NORMAL / needs_attention false); Pause & Close stay dedicated
- Explicit Close confirmation modal + `POST /api/projects/:id/close` (CLOSED + closed_at; preserves entities; `project.closed`)
- Explicit Reopen modal + `POST /api/projects/:id/reopen` (PLANNING|ACTIVE; clears closed_at; `project.reopened`)
- Project detail actions by state: operational Pause/Close · paused Resume/Close · closed Reopen/Export Markdown
- PATCH refuses CLOSED transitions (must use close/reopen endpoints); no schema migration; auth unchanged (`FOUNDER_OS_DEV_AUTH_BYPASS=0`)
- No AI, analytics, paid deps, destructive delete UI, or Phase 7

## Phase 7 — Stabilization & real-usage readiness (implemented)

- Feature freeze: no AI, analytics, categories productization, calendar, reminders, notifications, automations, integrations, templates, custom domain, paid APIs, or major schema
- Reliability: missing-project error UI (no stuck loading / blank secondary-failure screens); project load no longer fails entirely when activity/checkpoints fail
- A11y: modal Escape, initial focus, basic focus trap on Pause/Resume/Close/Reopen dialogs
- Security: PATCH lifecycle guard unit-tested (`guardPatchLifecycle`); client deny-list names only (no secret values in `src/`); external links keep `noopener noreferrer`
- Docs: `BACKUP-RESTORE.md`, `V1-OPERATIONS.md`, `V1-ACCEPTANCE.md`; Phases 1–6 marked complete
- Auth unchanged (`FOUNDER_OS_DEV_AUTH_BYPASS=0` in production)
- No Phase 8 features


## V1.1 — High-tier dashboard convergence (UI; not a new phase)

- Presentation convergence toward the premium personal-OS Home feel (charcoal + emerald shell already from Phase 5)
- Home grid: Active + Waiting/Paused | Resume + Recent Activity (max 4; deeper via Search) | Next Actions + compact Needs Attention
- Truthful summary cards include real Open Tasks count via extended `GET /api/dashboard`
- First-class `/tasks` and `/notes` list pages backed by tiny additive `GET /api/tasks` and `GET /api/notes` (aggregate existing tables; no schema change)
- No AI, fake metrics, notifications, focus time, progress bars, weekly %, Phase 8, or architecture redesign

## Phase 8+ (not built)

- Richer analytics
- Optional AI assistance (explicitly out of core)
- Categories / calendar / reminders / notifications / automations / integrations / templates / custom domain

## Real project UX (post-V1.1; not a numbered Phase)

- Soft-archive: reserved category `__archive` (`src/lib/archive.ts`) hides development / acceptance probes from normal Founder UI (Home, Projects default, Tasks, Notes, Resume, Search, activity). Rows are **not** deleted. Reveal via Projects toggle **Show archived / development history** or `?includeArchive=1`.
- Name heuristic safety net: `/^(Phase\d|Phase \d|.*Acceptance|.*Probe|.*Smoke)/i` when category not yet set.
- Friendly terminology: filter label **Status** (not Lifecycle); CLOSED displays as **Finished**; activity human labels in `src/lib/activityLabels.ts`.
- Project detail: overview summary retained; **Updates** tab = bounded project-scoped activity timeline.
- Work Areas: **deferred** (would need a new table; not required for V1 personal OS).
- Optional real project **Founder OS** seeded when missing (no Phase probes recreated).

