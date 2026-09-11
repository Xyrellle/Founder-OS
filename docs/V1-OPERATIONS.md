# V1 operations

> **Note (2026-09-11):** Canonical production moved to https://founder-os.pandak.workers.dev. Older `ayanramirez123.workers.dev` URLs below are historical.

Operational guide for Founder OS V1 (Phases 0–7 + V1.1 UI dashboard convergence). **No secrets** in this document.

## Architecture (summary)

| Layer | Choice |
| --- | --- |
| UI | React + TypeScript + Vite SPA |
| Edge | Cloudflare Workers + static assets |
| DB | Cloudflare D1 (`founder-os`) |
| Auth | Cloudflare Access JWT validated **server-side** on `/api/*` |
| Package | Single `package.json` (not a monorepo) |
| ORM / router | None — SQL migrations + minimal Worker switch |

Request flow: browser loads SPA → `react-router` client routes → `/api/*` hits Worker first (`assets.run_worker_first`) → Access gate (except health) → D1 handlers.

See also `docs/ARCHITECTURE.md`.

## Production URL

- **Worker / app:** https://founder-os.ayanramirez123.workers.dev
- Health (unauthenticated): `GET /api/health` → `{ ok: true, service: "founder-os" }`

## Auth model

- Cloudflare Access protects the hostname (Founder email allow policy + OTP IdP).
- Worker validates `Cf-Access-Jwt-Assertion` with `jose` against JWKS from `TEAM_DOMAIN` and audience `POLICY_AUD`.
- Optional defense-in-depth: `FOUNDER_EMAIL` allowlist (Worker secret/var).
- **`FOUNDER_OS_DEV_AUTH_BYPASS` must be `0` (or unset) in production.** Bypass `1` is local-only via `.dev.vars`.
- No Access secrets or JWT material in the client bundle.

## D1

- Binding name: `DB`
- Database name: `founder-os`
- Migrations directory: `migrations/`
  - `0001_projects.sql` — projects
  - `0002_phase2.sql` — decisions, notes, links, checkpoints, tasks
  - `0003_phase3.sql` — activity_events

Apply remote: `npm run db:migrate:remote` (Wrangler logged in).

## Source of truth

- GitHub: **Xyrellle/Founder-OS** (private)
- Branch: `main`
- CI: `.github/workflows/ci.yml` — `typecheck`, `lint`, `test` on push/PR

## Deploy

```bash
export PATH=/tmp/node-v22.19.0-linux-x64/bin:$PATH   # or your Node 22+
npm ci
npm run typecheck && npm run lint && npm run test && npm run build
npx wrangler deploy
```

Record the Worker version id from the deploy output. Redeploy only when code or docs-in-deployable-assets change.

Confirm production vars after deploy: `FOUNDER_OS_DEV_AUTH_BYPASS=0`.

## Backup

- Settings → **Export My Data**, or `GET|POST /api/export/backup` while authenticated.
- Details: `docs/BACKUP-RESTORE.md`
- Automated import is **not** supported.

## Markdown export

- Project detail → **Export as Markdown** / **Export Markdown**
- `GET /api/projects/:id/export.md` (authenticated)

## Lifecycle meanings

| State | Meaning |
| --- | --- |
| PLANNING | Not yet in motion; default on create / common reopen target |
| ACTIVE | In motion (incl. ongoing/experimental work in Home grouping) |
| WAITING | Blocked on external input |
| PAUSED | Explicit pause via checkpoint-required `/pause`; appears in Resume Center |
| CLOSED | Explicit close via `/close`; preserved history; library-visible; excluded from Home ops |

- PATCH cannot set `PAUSED` or `CLOSED`; cannot change lifecycle while `CLOSED` — use `/pause`, `/resume`, `/close`, `/reopen`.
- Close is **not** delete. Entities stay in D1.

## Recovery / rollback basics

1. **App bug:** revert git on `main`, redeploy previous known-good Worker version / commit.
2. **Bad data:** prefer Close obsolete probes; avoid D1 DELETE in production.
3. **Lost machine:** re-clone repo, restore Access + Worker secrets from your password manager (not git), redeploy, use latest JSON backup only as a manual reference.
4. **Migration mistake:** do not invent down-migrations in panic; restore from D1 backup tooling / Cloudflare dashboard if available, or rebuild from export conceptually (see BACKUP-RESTORE).

## ₱0 assumptions

V1 assumes Cloudflare free/included tier usage for Workers + D1 + Access for a single Founder:

- No paid AI APIs
- No custom domain requirement (workers.dev is fine)
- No third-party SaaS beyond Cloudflare
- No analytics / marketing pixels

Costs can rise if traffic, D1 size, or Access seats change — monitor Cloudflare billing dashboards.

## Known limitations

- Single-user Founder OS (not multi-tenant)
- No automated backup import
- No destructive delete UI for projects
- No AI, categories productization, calendar, reminders, notifications, automations, integrations, templates, custom domain productization
- Search is SQL `LIKE` (bounded), not full-text / vector
- Production smoke / Access OTP still requires a browser session for authenticated API calls

## Soft-archive (development history)

Probe / acceptance projects (e.g. Phase2 Memory, Phase15 Acceptance, Phase6 Lifecycle Probe, Phase7 V1 Smoke) are soft-archived by setting `projects.category = '__archive'`. **Do not DELETE** rows or child entities.

- Hidden by default from list/dashboard/search/resume aggregate APIs.
- Include with `?includeArchive=1` or the Projects UI toggle “Show archived / development history”.
- Helpers: `src/lib/archive.ts` (`isArchivedProject`, `filterOutArchived`, `sqlExcludeArchivedProjects`).
- Secondary safety net filters Phase*/Acceptance/Probe/Smoke names if category was not set.

To archive another probe without UI:

```sql
UPDATE projects SET category = '__archive' WHERE name = '…';
```

