# Founder OS

**Cross-account / implementer handoff:** start at [`docs/CURRENT-STATE.md`](docs/CURRENT-STATE.md) — current product state, Cloudflare resources (names only), AI routing, and the exact next safe action.

Private single-user founder project OS. Phase 0 foundation + Phase 1 projects vertical slice.

**Stack:** React + TypeScript + Vite · Cloudflare Workers + D1 · `@cloudflare/vite-plugin` · no ORM · no Hono · Cloudflare Access (server-side JWT).

## Requirements

- **Node.js 22+** (Wrangler 4.x / Cloudflare Vite plugin current releases)

## Quick start

```bash
cd /workspace/Founder-OS   # or your clone path
npm install

# Local auth bypass (REQUIRED for local API without Access)
cp .dev.vars.example .dev.vars
# Ensure FOUNDER_OS_DEV_AUTH_BYPASS=1 in .dev.vars

# Apply D1 migrations to local DB
npm run db:migrate:local

# Dev (Vite + Worker + local D1 via Cloudflare plugin)
npm run dev
```

Open the printed local URL. Create a project from **New project**, then edit at `/projects/:id`.

## Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Vite + Worker local dev |
| `npm run build` | Typecheck project refs + production build |
| `npm run typecheck` | `tsc -b` |
| `npm run lint` | ESLint |
| `npm run test` | Vitest unit tests |
| `npm run db:migrate:local` | Apply `migrations/` to local D1 |
| `npm run db:migrate:remote` | Apply migrations to remote D1 (needs auth + real DB) |
| `npm run preview` | Build then preview in Workers runtime |

## Migrations

SQL lives in `migrations/` (Wrangler D1 format). Phase 1:

- `0001_projects.sql` — `projects` table + indexes + CHECKs

```bash
npm run db:migrate:local
# production / remote:
# 1. wrangler d1 create founder-os
# 2. put real database_id in wrangler.jsonc
# 3. npm run db:migrate:remote
```

## Cloudflare Access (production)

1. Create a Zero Trust **Access application** covering your Worker hostname (or use Workers Access attachment).
2. Copy **Application Audience (AUD)** → set Worker var `POLICY_AUD`.
3. Set `TEAM_DOMAIN` to `https://<team>.cloudflareaccess.com`.
4. Ensure `FOUNDER_OS_DEV_AUTH_BYPASS` is **`0` or unset** in production.
5. The Worker validates `Cf-Access-Jwt-Assertion` with `jose` (JWKS from your team domain).

Local/dev: only enable bypass via `.dev.vars` → `FOUNDER_OS_DEV_AUTH_BYPASS=1`. Never bake bypass into production builds or remote vars.

## Security notes

- **No secrets in the client.** Access JWT validation, team domain, and AUD live only on the Worker / env.
- `/api/health` is intentionally open (liveness only).
- All other `/api/*` routes require Access (or explicit local bypass).
- Do not commit `.dev.vars`.

## Project layout

```
src/           React SPA
worker/        API Worker (auth, routes, db helpers)
migrations/    D1 SQL
tests/         Vitest
docs/          PRODUCT · ARCHITECTURE · PHASES
```

## Docs

- [docs/PRODUCT.md](docs/PRODUCT.md)
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md)
- [docs/PHASES.md](docs/PHASES.md)

## Manual smoke (after migrate + bypass)

1. `npm run dev`
2. `GET /api/health` → `{ ok: true, service: "founder-os" }`
3. Create project in UI → appears on home
4. Edit lifecycle to `PAUSED` / `CLOSED` → timestamps shown at bottom of edit page
5. Toggle needs attention + next action → list badges / snippet update

## Cost target

Designed for Cloudflare free tier (Workers requests + D1 rows/size within free limits). Single user, no AI APIs.


## Production (workers.dev)

Deployed Worker name: `founder-os`.

Canonical production URL: https://founder-os.pandak.workers.dev  
Account `workers.dev` subdomain: `pandak`  
Access: Worker-level, all traffic, Founder email only (Worker still validates JWT + `FOUNDER_EMAIL`).

Production requires:

- `FOUNDER_OS_DEV_AUTH_BYPASS=0` (set in `wrangler.jsonc` vars)
- Cloudflare Access in front of the Worker hostname
- Worker secrets/vars: `TEAM_DOMAIN`, `POLICY_AUD`
- Optional secret: `FOUNDER_EMAIL` (server-side allowlist; never commit)

```bash
npm run build
npx wrangler deploy
npx wrangler secret put FOUNDER_EMAIL
npx wrangler secret put TEAM_DOMAIN   # e.g. https://<team>.cloudflareaccess.com
npx wrangler secret put POLICY_AUD    # Access application AUD
```

Remote D1: binding `DB`, database name `founder-os` (id in `wrangler.jsonc`).

## Public Private Gate

Unauthenticated branding page (outside Access):

- **Gate:** https://founder-os-gate.pandak.workers.dev
- **Enter** → https://founder-os.pandak.workers.dev (Cloudflare Access → app)
- **Public logo:** https://founder-os-gate.pandak.workers.dev/founder-os-access-logo.svg

See `gate/README.md` and `docs/access-branding/`.

