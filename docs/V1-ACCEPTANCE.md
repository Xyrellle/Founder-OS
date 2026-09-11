# V1 acceptance checklist

> **Note (2026-09-11):** Canonical production moved to https://founder-os.pandak.workers.dev. Older `ayanramirez123.workers.dev` URLs below are historical.

Mark items only with evidence. **Do not fabricate pass marks.**

- **Code-verified** = covered by unit tests / static checks in this repo (Phase 7 builder).
- **PENDING** = needs parent production browser smoke or live Access session evidence.

Production URL: https://founder-os.ayanramirez123.workers.dev

## AUTH

- [ ] Access gate redirects unauthenticated browser to OTP/login (**PENDING** — production smoke)
- [x] Worker rejects API without JWT when bypass=0 and Access configured (**code-verified** — `tests/auth-bypass.test.ts`)
- [x] Dev bypass only when `FOUNDER_OS_DEV_AUTH_BYPASS=1` (**code-verified**)
- [x] Production wrangler var keeps bypass at `0` (**code-verified** — `wrangler.jsonc`)
- [ ] `FOUNDER_EMAIL` allowlist enforced in production (**PENDING** — live secret + smoke)

## PROJECTS

- [x] Create defaults PLANNING / NORMAL / needs_attention false (**code-verified**)
- [x] Library filters include CLOSED; Home excludes CLOSED from ops grouping (**code-verified**)
- [ ] Create / edit / list in production UI (**PENDING**)
- [ ] Guided `/projects/new` works in production (**PENDING**)

## MEMORY (notes, decisions, links, checkpoints, tasks)

- [x] Validation + domain helpers for supersession / task DONE timestamps (**code-verified**)
- [ ] CRUD panels work in production for a real project (**PENDING**)

## RESUME

- [x] Pause requires checkpoint path (PATCH PAUSED blocked) (**code-verified** — `guardPatchLifecycle`)
- [ ] Pause → Resume Center → Resume in production (**PENDING**)

## SEARCH

- [x] Query params validated; limit max 50 (**code-verified**)
- [ ] Search returns expected hits in production (**PENDING**)

## ACTIVITY

- [x] Activity list hard-capped (≤100 server-side) (**code-verified** — Worker + `listActivityEvents`)
- [ ] Recent activity visible on Home / project in production (**PENDING**)

## EXPORT

- [x] Backup schemaVersion `1.0.0`; secret keys rejected by helper (**code-verified**)
- [x] Docs state export yes / automated import **not** supported (**code-verified** — `docs/BACKUP-RESTORE.md`)
- [ ] Settings “Export My Data” downloads JSON in production (**PENDING**)
- [ ] Project Markdown export downloads in production (**PENDING**)

## RESPONSIVE

- [ ] 1440 / 1024 / 768 / 390 layouts usable without horizontal overflow (**PENDING** — visual smoke)
- [x] App shell sidebar / mobile nav structure present (**code-verified** — `src/App.tsx`)

## SECURITY

- [x] No `TEAM_DOMAIN` / `POLICY_AUD` / `FOUNDER_EMAIL` **values** in `src/` (names only as export deny-list) (**code-verified** — ripgrep audit)
- [x] External project links use `rel="noopener noreferrer"` (**code-verified** — `LinksPanel`)
- [x] PATCH cannot set CLOSED / PAUSED; CLOSED lifecycle changes require reopen (**code-verified** — `tests/phase7-stabilization.test.ts`)
- [ ] Access + JWT end-to-end on production hostname (**PENDING**)

## CI

- [x] Workflow runs typecheck / lint / test (**code-verified** — `.github/workflows/ci.yml`)
- [x] Latest `main` CI green on GitHub Actions (**code-verified** — run 34363008620 success after Phase 7 push)

## PRODUCTION

- [ ] Health endpoint ok on workers.dev (**PENDING**)
- [ ] Authenticated dashboard loads (**PENDING**)
- [ ] Obsolete acceptance probes closed (not deleted) per cleanup list (**PENDING** — browser close)
- [x] Worker version recorded after Phase 7 deploy: `453316e7-e7f7-4f07-beb4-a2969ed7942e` (**code-verified** — wrangler deploy)

### Production cleanup recommendations (read-only D1 classification)

| Project | Id prefix | Recommendation |
| --- | --- | --- |
| Phase6 Lifecycle Probe | `4e0070d0…` | **CLOSE** after Phase 7 lifecycle retest (disposable probe) |
| Phase15 Acceptance | `f3fbcce5…` | **KEEP** (useful history) — or CLOSE if Founder prefers archive; do **not** delete |
| Phase2 Memory | `f129b117…` | **KEEP** (memory fixture / history) — CLOSE only if cluttering Home |

Close via UI (`POST /api/projects/:id/close`). Do **not** DELETE via D1.
