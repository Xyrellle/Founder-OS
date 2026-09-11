# FOUNDER OS — CURRENT STATE

Canonical cross-account handoff for implementers. Read this before changing production.

Last verified: **2026-09-11** (appearance experience refinement shipped; Worker `678e7a1b`; D1 `0006` applied) by FOUNDER OS BUILDER.

---

## 1. Product Purpose

Founder OS is the Founder’s **private personal project tracker and command center**.

Primary purpose:

- track real projects
- project status, next steps, tasks, updates
- pause / resume
- search
- personal profile (+ photo)
- backup / export
- **optional** AI assistance

Keep the product **SIMPLE**.

It is **NOT** a SaaS, team, social, billing, calendar, or analytics product.

Constraint: usable without paid Grok / paid AI APIs; **₱0-first** Cloudflare infrastructure; no unnecessary paid dependencies.

---

## 2. Canonical Repository

| Field | Value |
| --- | --- |
| Owner | `Xyrellle` |
| Repo | `Founder-OS` |
| URL | https://github.com/Xyrellle/Founder-OS |
| Branch | `main` |
| HEAD (at handoff) | `8b9db127cac51a312f1d2540ee29ec17ffda36a5` (`8b9db12`) — appearance experience refinement |
| Tag still present | `v1.0.0` (historical; prefer HEAD for current AI/media work) |

**GitHub is the canonical source for code and documentation.**  
Production data lives in Cloudflare D1 + R2 (not in Git).

---

## 3. Current Stack

| Layer | Technology |
| --- | --- |
| Frontend | React + TypeScript + Vite |
| Runtime | Cloudflare Worker (`@cloudflare/vite-plugin`, SPA assets) |
| Database | Cloudflare D1 (`founder-os`) |
| Media | Cloudflare R2 (`founder-os-media`) — private |
| Auth | Cloudflare Access + Worker JWT verification + `FOUNDER_EMAIL` |
| AI | Cloudflare Workers AI + free-only resilient router (Groq / OpenRouter optional) |
| CI | GitHub Actions |

No ORM / no Hono. No monorepo. No Drizzle in current stack.

---

## 4. Production

| Field | Value |
| --- | --- |
| Worker name | `founder-os` |
| Account `workers.dev` subdomain | `pandak` |
| Canonical URL | https://founder-os.pandak.workers.dev |
| Version (at handoff) | `678e7a1b-fc66-4b05-8109-7e5940866416` (appearance experience refinement) |
| `FOUNDER_OS_DEV_AUTH_BYPASS` | **`0`** (must stay `0` in production) |
| Retired hostname | `founder-os.ayanramirez123.workers.dev` (DNS NXDOMAIN; observe only — no redirect) |

---

## 5. Cloudflare Resources

Names and bindings only — **never commit secret values**.

| Resource | Name | Binding |
| --- | --- | --- |
| D1 | `founder-os` | `DB` (`database_id` in `wrangler.jsonc`) |
| R2 | `founder-os-media` | `MEDIA_BUCKET` (private; no public r2.dev) |
| Workers AI | — | `AI` |

### Secret / env NAMES

| Name | Role | Status (verified 2026-09-10) |
| --- | --- | --- |
| `TEAM_DOMAIN` | Access team domain | configured |
| `POLICY_AUD` | Access application AUD | **refreshed 2026-09-11** for current Worker-level Access app (value never in git/chat) |
| `FOUNDER_EMAIL` | Founder-only email check | configured |
| `GROQ_API_KEY` | Groq Free fallback | **configured** |
| `OPENROUTER_API_KEY` | OpenRouter free router | **not configured** (pending) |

Add missing secrets only via:

```bash
npx wrangler secret put GROQ_API_KEY
npx wrangler secret put OPENROUTER_API_KEY
```

or Cloudflare Dashboard → Workers → `founder-os` → Settings → Variables / Secrets.  
**Never paste secret values into chat or git.**

Optional probe var (code exists; **must stay unset in prod** unless a deliberate short smoke):

- `FOUNDER_OS_AI_FORCE_SKIP_CF` — when `"1"`, skips Cloudflare AI models to force next free provider.

---

## 6. Security Rules

### Access architecture (2026-09-11)

- **Worker-level Cloudflare Access** on Worker `founder-os`
- Scope: **All traffic**
- Policy: **Founder email only**
- Worker still validates `Cf-Access-Jwt-Assertion` with `jose` (`TEAM_DOMAIN` JWKS + `POLICY_AUD`) and enforces `FOUNDER_EMAIL`
- Do **not** migrate to `ctx.access` solely for Vite/static-assets Workers (router may not pass `ctx.access`)
- Do **not** set `FOUNDER_OS_DEV_AUTH_BYPASS=1` in production
- `POLICY_AUD` must match the **current** Worker-level Access application AUD (hostname rename / new Access app requires secret refresh; never commit the value)
- Older hostname-based Access apps (pre–Worker-level), if still listed in Zero Trust, are **historical** — leave alone unless they conflict with the canonical host

- `FOUNDER_OS_DEV_AUTH_BYPASS` must remain **`0`** in production
- Never commit secrets / `.dev.vars` with real credentials
- Never print JWTs, Access tokens, or API keys
- R2 bucket is private; media served only through Access-gated Worker routes
- Founder-only app; Cloudflare Access is the primary gate
- Worker validates Access JWT and enforces `FOUNDER_EMAIL`
- AI providers must never receive auth secrets, Access JWTs, R2 credentials, or Cloudflare account internals
- Logout uses official Access path only: `/cdn-cgi/access/logout` (no custom session store)

---

## 7. Current Product Navigation

**Desktop sidebar (verified):**

- Home
- Projects
- Search

Settings is **not** in the sidebar.

**Founder identity menu (top-right):**

- Profile → `/profile`
- Appearance → `/appearance`
- Settings → `/settings`
- Log out → `/cdn-cgi/access/logout`

**Top-right utilities (verified):**

- Theme toggle
- ✦ AI Assist (global drawer)
- Founder identity / avatar

---

## 8. Themes / Visual System

**Dark**

- cinematic emerald night
- dark mountain / planet main background (`founder-main-bg.webp`)
- sidebar portrait (`founder-sidebar-bg.webp`)
- animated emerald / mint neon sidebar perimeter

**Soft Light**

- dim daylight cinematic background (`founder-light-bg.webp`)
- sage / stone / fog glass (non-blinding)
- same neon motion with lower glow

**Sidebar**

- **fixed** on desktop (≥1024)
- cinematic portrait background preserved
- animated neon perimeter (~11s, ~1.75px, soft glow) — follows Accent tokens when Custom/Auto; official emerald/mint on Default
- `prefers-reduced-motion: reduce` → static accent edge

**Mouse trail**

- optional; Settings-controlled; desktop / fine pointer; default off

Search bar: Dark/Light **layout dimensions identical** (theme only colors).

---

## 9. Profile

- Single Founder profile row (`founder_profile`, id `founder`)
- Fields: display name, role title, short bio (“About me”), `avatar_object_key`
- Profile photo via private R2; initials fallback via `FounderAvatar`
- Photo updates top-right, identity menu, `/profile` without hard reload after save
- Routes: `GET|PATCH /api/profile`; media `GET|PUT|DELETE /api/media/profile-avatar`

---

## 10. Projects

Projects are **real initiatives**, not implementation “Phase X” concepts.

Relevant production examples:

- **Founder OS**
- **PANDA CORE**

Dev / probe / acceptance artifacts should stay archived / hidden from primary UX.

**Visible project tabs:**

- Overview
- Tasks
- Updates

(Advanced tables like decisions / checkpoints / notes / links may still exist in D1 and APIs; they are not primary nav.)

**Icons:** custom project icons via R2 (`projects.icon_object_key`); fallback glyph/initials when empty.  
Routes: `GET|PUT|DELETE /api/projects/:id/icon`.

---

## 11. PANDA CORE

Known high-level state (do not invent external deploy facts):

| Field | Value |
| --- | --- |
| Status | Paused |
| Context | Discord bot + private backend/API + CAVEKIN web dashboard / control plane |
| Next action (canonical) | Verify current GitHub state for PANDA CORE / CAVEKIN |

**PANDA CORE runtime / GitHub / Railway / Supabase state still requires re-verification before implementation resumes.** Do not invent those facts from this handoff.

Prefer **no casual mutation** of PANDA CORE during Founder OS polish smoke tests.

---

## 12. AI Assist

### Features (shipped)

- Project Detail ✦ AI Assist entry
- Global top-right ✦ AI Assist drawer
- **Conversational multi-turn** chat (You / AI); quick actions as starters
- SSE streaming + Stop
- Mode-specific / bounded context; ~12-turn rolling history (+ char budget)
- `sessionStorage` ephemeral thread (no D1 chat table)
- No automatic D1 writes; Founder approval for add tasks / save note
- Safe Markdown rendering
- Settings: AI Assist ON/OFF (localStorage); routing note “Automatic · Free only”

### Free routing (sequential; stop on first success)

From `worker/ai/models.ts`:

1. Cloudflare primary — `@cf/zai-org/glm-4.7-flash`
2. Cloudflare secondary — `@cf/google/gemma-4-26b-a4b-it`
3. Groq Free — `openai/gpt-oss-20b`
4. OpenRouter Free — `openrouter/free` only
5. Local deterministic D1 fallback

`ALLOW_PAID_AI = false` — no paid CF models, no non-free OpenRouter models, no simultaneous provider blast.

**Truth model:** AI = adviser · D1 = source of truth · Founder = approval.

API: `POST /api/ai/assist` (legacy `/api/ai/project-assist` alias).

---

## 13. AI Provider Status

| Provider | Status |
| --- | --- |
| Cloudflare Workers AI | configured (`AI` binding) |
| Groq | `GROQ_API_KEY` **configured**; model `openai/gpt-oss-20b`; unit FORCE_SKIP→Groq stream passed; **signed-in live production failover PASS** (2026-09-11; `x-ai-provider: groq`, streamed; force-skip removed afterward) |
| OpenRouter | `OPENROUTER_API_KEY` **not configured** — skipped safely until set |
| Local D1 fallback | implemented |

Signed-in production Groq failover was verified under Access on **2026-09-11**; do not re-open that item unless production routing or Groq credentials change.

---

## 14. Current AI Work-In-Progress

Truly incomplete / pending (verified):

1. **Optional only:** configure `OPENROUTER_API_KEY` and smoke OpenRouter free path **if the Founder still wants it**. Not required for production.
2. Ongoing product polish only as Founder requests — conversational chat + free router (CF → Groq `openai/gpt-oss-20b` → local) are **shipped**; signed-in Groq failover **verified** 2026-09-11.

**Verified complete (2026-09-11):** Signed-in production Cloudflare → Groq failover under Access via temporary `FOUNDER_OS_AI_FORCE_SKIP_CF=1` (then removed). Streamed Assist reply; `x-ai-provider: groq`; no UNAVAILABLE UI; no project mutation. Normal Cloudflare-first routing restored and verified (`x-ai-provider: cloudflare`). `FOUNDER_OS_DEV_AUTH_BYPASS` remained `0`. Local D1 fallback remains final. OpenRouter remains **not configured**.

Not incomplete (already shipped): Project/Global AI, streaming, free router + local fallback, UNAVAILABLE dead-end removal, multi-turn chat UI, R2 media, neon sidebar, Settings-off-sidebar, Access logout.

---

## 14b. Project Exchange + Appearance (shipped 2026-09-11)

### Project exchange (`founder-os-project/1`)

- **Export:** Project Detail → Copy for AI (clipboard + “Project copied” toast) and Download Markdown (`*-founder-os.md`).
- **Format:** human-readable Markdown with Schema, Project ID, project fields, tasks, notes, links, recent updates, short exchange note. No secrets/JWTs/API keys/binaries.
- **Import:** paste → parse → validate → **preview** → Founder **Apply** (never auto-mutate). Matching Project ID updates that project; mismatch warns; absence of tasks ≠ delete; history preserved (append-oriented).
- **Shared module:** `src/lib/projectExchange.ts` (+ focused unit tests).
- Works with AI Assist off (portability is not AI-provider-dependent).

### Appearance

- **Dedicated route** `/appearance` — Theme / Background / Accent / Mouse Trail only (same layout shell; **not** in main sidebar).
- **Shared panel** `AppearanceSettings` used by both `/appearance` and full `/settings` (no duplicated logic).
- Identity menu: Profile → Appearance → Settings → Log out.
- Theme, Background (Default / Custom via private R2), Accent (Default / Auto from background / Custom presets + polished picker/hex), Mouse Trail (On/Off + Default/presets/Custom).
- Premium `ColorSwatchGroup` for Accent Custom + Trail colors (labels, focus ring, check — not color-alone).
- Accent propagates to **sidebar neon perimeter** + card/panel decorative borders via CSS tokens (`--accent*`, `--accent-border*`, `--edge-emerald`, `--sidebar-neon-*`). Default mode **clears** overrides so official emerald/mint returns.
- Mouse trail remains **independent** of accent.
- Persistence: `founder_profile.background_object_key` (D1 migration `0006`); accent + trail color modes in localStorage.
- Auto/custom accent affects decorative CSS vars only — not body text or status semantics.


## 15. Data / Backup

- **D1** = production structured data
- **R2** = profile / project media binaries
- **GitHub** does **not** contain production D1 contents or R2 objects

**Export My Data** (`/api/export/backup`): JSON backup including projects and related records + `founderProfile` metadata (schema **1.1.0**). Media **object-key references** only — not base64 blobs. Secrets / JWTs never included.

**Never:** drop production D1, delete `founder-os-media`, or recreate Worker/D1/R2 unnecessarily.

---

## 16. Database Migrations

Checked-in order (`migrations/`):

| File | Purpose |
| --- | --- |
| `0001_projects.sql` | `projects` table |
| `0002_phase2.sql` | decisions, notes, links, checkpoints, tasks |
| `0003_phase3.sql` | `activity_events` |
| `0004_founder_profile.sql` | `founder_profile` |
| `0005_media_object_keys.sql` | `avatar_object_key`, `icon_object_key` |
| `0006_appearance_background.sql` | `founder_profile.background_object_key` (private R2 custom app background) |

Remote status (2026-09-11): migrations `0001`–`0006` applied (`0006` via D1 Console; deploy API token lacked D1). Do not re-run destructive schema work.

---

## 17. Important UX Decisions

Preserve:

- simple personal project tracker
- real projects, not phase/probe clutter
- Home immediately understandable
- friendly project UX; avoid over-complicated tabs
- no fake metrics / fake AI
- no excessive testing
- no production test projects unless unavoidable
- cinematic dark + soft light
- mobile usable; desktop sidebar **fixed**
- Settings off sidebar
- AI global + per project; AI optional

---

## 18. Testing Policy

Founder rule: **DO NOT OVER-TEST.**

Default:

```bash
npm run typecheck
npm run build
```

Add focused tests only when backend / auth / router / media logic needs them.  
Do not run giant historical acceptance marathons for polish.  
Do not create Phase / probe projects in production.

---

## 19. Do Not Reintroduce

- phase-named projects / test probe clutter
- Decisions / Checkpoints as primary user-facing complexity
- giant admin-style Settings
- fake progress / fake analytics
- AI Assistant column on Home
- paid AI dependencies / paid model fallbacks
- custom password auth
- monorepo / Drizzle (unless a real future need)
- Settings sidebar item
- bright white / blinding light theme
- public R2 / base64 blobs in D1

---

## 20. External Account Transfer Notes

A new Grok / Codex account does **not** inherit this chat.

Rely on:

1. This GitHub repo  
2. `docs/CURRENT-STATE.md`  
3. Production app (Access)  
4. Founder instructions  

Cloudflare stays on the **existing** Founder Cloudflare account.

**Do not create** a new Cloudflare account, D1, R2, Worker, or repo for “new Grok account.” Reuse current infrastructure.

---

## 21. Safe Resume Procedure

1. Read this file completely  
2. Inspect `package.json`, `wrangler.jsonc`, `migrations/`, `worker/ai/`  
3. Confirm latest `main` SHA + CI  
4. Confirm secrets **names** via `npx wrangler secret list` (never print values)  
5. Inspect production only as needed  
6. **Do not mutate production** on first touch  
7. Continue from **§22 Next Safe Action**

---

## 22. Exact Next Action

### NEXT SAFE ACTION

**Appearance experience refinement is shipped** on production Worker `678e7a1b` / `main` `8b9db12` (PR #6). Prior: project exchange + appearance base (PR #4). D1 `0006` applied (`background_object_key`).

**Next (optional):**
- Founder may configure `OPENROUTER_API_KEY` only if free OpenRouter fallback is still desired.
- Otherwise ordinary Founder-requested polish. No Groq failover verification pending. No infra recreation.

Do not recreate Worker/D1/R2/Access. Keep `FOUNDER_OS_DEV_AUTH_BYPASS=0`.

---

*End of CURRENT-STATE handoff.*
