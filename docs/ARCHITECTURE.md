# Architecture

## Stack (locked)

| Layer | Choice |
| --- | --- |
| UI | React + TypeScript + Vite |
| Edge | Cloudflare Workers + static assets (SPA) |
| DB | Cloudflare D1 |
| Auth | Cloudflare Access JWT validated **server-side** on `/api/*` |
| Package | **One** `package.json` (not a monorepo) |
| ORM | **None** — SQL in `migrations/` + D1 prepared statements |
| Router (Worker) | Minimal path/method switch (no Hono) |

## Request flow

1. Browser loads SPA assets from the Worker’s static assets binding.
2. Client routes (`react-router`) handle `/`, `/projects/:id`, stubs.
3. API calls go to `/api/*`. Wrangler `assets.run_worker_first: ["/api/*"]` ensures the Worker handles API before SPA fallback.
4. Worker `worker/index.ts` routes:
   - `GET /api/health` — unauthenticated liveness (no secrets)
   - All other `/api/*` — Access auth, then handlers
5. Project handlers use `worker/db/projects.ts` prepared statements against `env.DB`.

## Auth model

- **Production:** validate `Cf-Access-Jwt-Assertion` with `jose` against `TEAM_DOMAIN` JWKS and `POLICY_AUD`.
- **Local/dev only:** set `FOUNDER_OS_DEV_AUTH_BYPASS=1` in `.dev.vars` (never in production vars). Documented in README.
- No secrets or Access tokens are embedded in the client bundle.

## Shared modules

- `src/lib/constants.ts` — lifecycle + priority enums/labels
- `src/lib/validation.ts` — zod schemas (Worker + tests import these)
- Vite Cloudflare plugin bundles Worker imports from `src/lib/*`

## Data (Phase 1)

Single table `projects` — see `migrations/0001_projects.sql`.

Lifecycle timestamps:

- Entering `PAUSED` sets `paused_at`; leaving clears it
- Entering `CLOSED` sets `closed_at`; leaving clears it

`needs_attention` stored as `0` / `1` with a CHECK constraint.

## Deploy shape

`vite build` emits client assets + Worker + output `wrangler.json`. Deploy with `npx wrangler deploy` after creating a real D1 database and updating `database_id`.
