# FOUNDER OS — CURRENT STATE

Canonical cross-account handoff for implementers. Read this before changing production.

Last verified: **2026-09-14** (Batch 3 JARVIS+Prompt Lab+Search **LIVE**; Worker `d753a88a-0972-4e52-ad92-450c113e3145`; D1 `0011` APPLIED; `0012` **pending Dashboard** (API 7403); Gate untouched; `0007`–`0011` do not re-run) by FOUNDER OS BUILDER.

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
| HEAD (at handoff) | Batch 3 merge `3566415` (PR #44) + compat `d80fe7d` (PR #45); `0012` pending Dashboard |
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
| Version (at handoff) | `d753a88a-0972-4e52-ad92-450c113e3145` (Batch 3 **live**; prior Batch 2 `c0d947d8-bb2d-4bb4-ab56-27054f462c2e`) |
| `FOUNDER_OS_DEV_AUTH_BYPASS` | **`0`** (must stay `0` in production) |
| Retired hostname | `founder-os.ayanramirez123.workers.dev` (DNS NXDOMAIN; observe only — no redirect) |
| **Public Gate Worker** | `founder-os-gate` |
| **Public Gate URL** | https://founder-os-gate.pandak.workers.dev |
| **Public logo URL** | https://founder-os-gate.pandak.workers.dev/founder-os-access-logo.svg |

---

## 5. Cloudflare Resources

Names and bindings only — **never commit secret values**.

| Resource | Name | Binding |
| --- | --- | --- |
| D1 | `founder-os` | `DB` (`database_id` in `wrangler.jsonc`) |
| R2 | `founder-os-media` | `MEDIA_BUCKET` (private; no public r2.dev) |
| Workers AI | — | `AI` |
| Public Gate Worker | `founder-os-gate` | none (static + `/health` only; **no** Access) |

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
- **Public Private Gate:** Cinematic branding page on separate public Worker `founder-os-gate` (https://founder-os-gate.pandak.workers.dev) — loads **without** Access. CTA → https://founder-os.pandak.workers.dev → Access → app. Zero private data / no D1/R2/API. **No** fake Email/Google/OTP fields. Access login branding still via Zero Trust Dashboard (`docs/access-branding/`). Stable public logo: https://founder-os-gate.pandak.workers.dev/founder-os-access-logo.svg. Do **not** attach Access to `founder-os-gate`.

---

## 7. Current Product Navigation

**Desktop sidebar (verified):**

- Home
- Projects
- Notes
- **Prompt Lab** → `/prompt-lab` (Library | Enhancer tabs on page — not sidebar subs). **Not** on Public Gate.
- **JARVIS** (Accent orb → `/jarvis` dashboard — not the AI Assist drawer; AI Assist remains top-right ✦)

Search is **not** a permanent left-sidebar item. Entry is the **top global search field** (click/focus → `/search`; typing searches). `/search` route preserved. Cmd/Ctrl+K opens Command Palette (separate).

Desktop sidebar can **collapse to icon rail** (localStorage); `--sidebar-width` is the single layout source (expanded token ↔ `--sidebar-rail`); main margin reclaims with ~220ms transition (`prefers-reduced-motion` → instant). Settings / Appearance / Command palette are **not** in the sidebar. **Quick Capture product UI removed** (FAB / modal / shortcut / palette entries). Legacy `inbox_items` table retained unused — do not drop. **Do not expose JARVIS via Public Gate.**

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

**Theme Preset** (Appearance hierarchy: Theme → Background → Accent → Mouse Trail)

- Dropdown **only** (fluid FounderSelect / PremiumSelect) — no duplicated Dark/Soft Light/Liquid Fluid chips
- **Founder Dark** — cinematic emerald night
- **Founder Soft Light** — dim daylight sage / stone
- **Liquid Fluid** — mouse-reactive Canvas2D fluid owns main stage (custom R2 bg muted, not deleted; sidebar stays readable). Legacy `backgroundEffect=liquid-fluid` migrates here.
- **Matrix** — classic green digital rain (CSS columns via `Array.from`; NOT Accent-recolored). XOR with Liquid Fluid (one stage engine). Custom R2 bg muted like Liquid; focals/object key preserved; switching back restores exactly. Sidebar readable (faint only); panels glass over rain; reduced-motion → static pattern; mobile lower density.
- Theme Preset is **independent of Background Composition** — Dark ↔ Soft Light keeps the same custom image + main/sidebar focal X/Y/zoom. Liquid Fluid / Matrix mute main visually but must not mutate/delete the custom key or focals; switching back restores the same composition.

**Background / Accent progressive disclosure**

- Background: Default | Custom — Custom reveals Image|Video (MP4), Upload/Replace, Frame Main/Sidebar (image), Reset; Default hides tools. Video uses same `background_object_key` (`.mp4`/`.webm` ext; no migration); Matrix/Liquid mute video like image
- Accent: Default | Auto | Custom — Custom reveals swatches/picker/hex/Reset; Auto shows status only; Default hides tools
- Soft expand; `prefers-reduced-motion: reduce` respected

**Mouse trail**

- optional; Appearance/Settings-controlled; desktop / fine pointer; default off
- Trail On/Off; Effect dropdown (8 engines); Color UI: Default / Cyan / Blue / Purple / Pink / Red / Orange / White / Custom — only Custom reveals picker+hex (localStorage still `default|preset|custom`)
- Effect styles: Default / Liquid Blob / Comet / Ribbon / Constellation / Bubbles / Scribble / Firework (distinct engines; generic Cursor removed → Comet)
- Emerald color preset removed (legacy → cyan); reduced-motion disables trail
- Background Effect control removed (Liquid Fluid is a Theme Preset)

**Accent tokens**

- Central decorative set: `--accent*`, `--accent-soft/surface/border/glow/focus/selected/icon`, `--sidebar-neon-*`, plus search glow tokens
- Default clears inline overrides so official emerald resolves from `tokens.css`; Auto and Custom feed the **same** token keys via `accentVarsFromHex`
- Decorative surfaces follow accent: sidebar active fill/border/icon/glow, project card decorative border/inner ring, FounderSelect hover/selected, focus rings, search glow, command palette
- **Neon edge system:** shared `.accent-neon-surface` (and major surface `::after` hooks) using Accent / sidebar-neon tokens — **not** per-card RAF. Appearance → Accent → **Neon Edge Animation** On/Off (`localStorage` `founder-os-neon-edge`); Off = static accent border; `prefers-reduced-motion` forces static. Applied to Home panels, project cards, Settings/Appearance cards, Notes cards/editor, modals, Command Palette, search panels — not tiny buttons/chips/badges
- Semantic preserved: Active badge green, Paused amber, Error/Destructive red, Success green

Search bar: **Premium Search Field** — brighter Accent conic perimeter + glow (idle visible; hover/focus stronger; Soft Light readable; Neon Edge Off / reduced-motion → static Accent edge); Search icon left; scope filter right (All/Projects/Tasks/Notes/Prompts via FounderSelect) wired to `/search?type=`; Cmd/Ctrl+K remains separate command palette. Themes: Dark / Soft Light / Liquid Fluid / Matrix + Default/Auto/Custom Accent. ~390px no overflow. Dark/Light **layout dimensions identical** (theme only colors); search focus/glow follows accent tokens.

**Settings / Appearance layout**

- `/settings` — responsive desktop 2-col adaptive grid; Appearance card may span full width; glass + accent border; **lucide section icons** (Appearance / AI Assist / Profile / Projects / Data & Backup / Account) Accent-tinted, compact, no emoji; ~390px single column, no overflow
- `/appearance` — Appearance-only studio at desktop width (not a narrow Settings column)
- **One outer Appearance surface** with four clear sections + subtle dividers (not card-in-card): THEME · BACKGROUND · ACCENT · MOUSE TRAIL — each with short description + controls; desktop 2-col (Theme|Background / Accent|Mouse Trail); ~390px stacks
- Shared **fluid FounderSelect** (framer-motion + lucide): animated trigger, rotating chevron, AnimatePresence open/close, spring expansion, staggered options, shared accent hover highlight, portal floating menu (escapes overflow), flip above when needed, click-away, selected check, reduced-motion, keyboard + ARIA

---

## 9. Profile

- Single Founder profile row (`founder_profile`, id `founder`)
- Fields: display name, role title, short bio (“About me”), `avatar_object_key`, `background_object_key`, `background_main_focal`, `background_sidebar_focal`
- Profile photo via private R2 with square cropper (circle preview); initials fallback via `FounderAvatar`
- Photo updates top-right, identity menu, `/profile` without hard reload after save
- Routes: `GET|PATCH /api/profile`; `PATCH /api/profile/background-focal`; media `GET|PUT|DELETE /api/media/profile-avatar` (+ background)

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

**Pinned:** `projects.pinned` (0/1); pin on card/detail; Pinned section on Home.

**Covers:** `projects.cover_object_key` via R2; cropper; cards/detail with readable overlays.  
Routes: `GET|PUT|DELETE /api/projects/:id/cover`.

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

- **Dedicated route** `/appearance` — Theme / Background / Accent / Mouse Trail only; **full-width studio** (not a narrow Settings column; **not** in main sidebar).
- **Shared panel** `AppearanceSettings` used by both `/appearance` and full `/settings` (no duplicated logic).
- Identity menu: Profile → Appearance → Settings → Log out.
- **Four-section IA** on one outer glass surface (subtle dividers, not card-in-card): THEME · BACKGROUND · ACCENT · MOUSE TRAIL; desktop 2-col; ~390px stacks.
- **Fluid FounderSelect** (PremiumSelect; framer-motion + lucide-react) for Theme, Background, Accent, Trail Effect, Trail Color — animated trigger/chevron, spring menu, staggered options, shared accent hover highlight, portal positioning (no overflow clip), flip above, checkmark, keyboard + ARIA, reduced-motion.
- Theme dropdown only (no chip duplicates). Progressive disclosure for Background Custom, Accent Custom/Auto, Trail Color Custom only.
- Trail Color UI: Default / Cyan / Blue / Purple / Pink / Red / Orange / White / Custom (localStorage shape preserved: `default|preset|custom`).
- Premium `ColorSwatchGroup` for Accent Custom + Trail Custom picker/hex (labels, focus ring, check — not color-alone).
- Accent propagates to **sidebar neon perimeter**, **sidebar active fill/border/icon/glow**, **project card decorative border/inner ring**, card/panel decorative borders, focus rings, FounderSelect, QC FAB, command palette, and search glow via CSS tokens (`--accent*`, `--accent-surface/focus/selected/icon`, `--accent-border*`, `--edge-emerald`, `--sidebar-neon-*`, `--search-*`). Default mode **clears** overrides so official emerald/mint returns; Auto and Custom feed the same keys.
- Semantic badges preserved: Active green, Paused amber, Error red.
- **Focal persistence:** Soft Light official-art CSS is scoped with `:not([data-bg-mode="custom"])` so Theme Preset switches cannot rewrite custom main focal position/zoom. Liquid Fluid mutes main only.
- Mouse trail remains **independent** of accent.
- Persistence: `founder_profile.background_object_key` (D1 migration `0006`); focals in D1; accent + trail color modes in localStorage.
- Auto/custom accent affects decorative CSS vars only — not body text or status semantics.

### Interaction / productivity (shipped 2026-09-11)

- **Sidebar collapse** (desktop): animate slide + content expand; reveal chip; `localStorage`; reduced-motion safe; mobile nav unchanged.
- **Background focal:** one R2 original; `background_main_focal` / `background_sidebar_focal` JSON `{x,y,zoom}`; cover + zoom (no blank edges). Custom sidebar uses absolute inset cover layer (brand→nav→quote). Default mode keeps official sidebar art.
- **Cropper:** traditional fixed-frame `MediaCropModal` (pan image under frame, dimmed outside, rule-of-thirds, cover clamp). **Sidebar crop is TRUE portrait** (height-primary frame ~248×900 / `SIDEBAR_BACKGROUND_ASPECT`); main = landscape. After Save: absolute cover fill brand→quote (no stretch-distort). One R2 original + `background_main_focal` / `background_sidebar_focal`. Avatar square + project cover unchanged.
- **Reveal chip:** collapsed sidebar reveal sits **top-left** (brand/header region), not vertically centered; reduced-motion preserved.
- **Global Notes (Keep-style, upgraded):** sidebar Notes → `/notes`. Compact **New note** (icon + a11y). Click card opens Framer Motion shared-layout editor (no Edit button; reduced-motion safe). Editor: title, body, pin, toolbar (appearance / labels / cover / archive / more), Close. Note **appearance presets** independent of app Accent (Default/Amber/Orange/Rose/Purple/Blue/Cyan/Green/Stone). **Cover** via private R2 (`cover_object_key`). **Labels:** D1 `note_labels` + `global_note_labels`; create/rename/delete (relationships only); multi-label; chips on cards; desktop RIGHT Labels panel (Notes context only); mobile header dropdown. **[Notes | Archived]** preserved; archive toast + Undo; cover/appearance/labels survive archive. Project Notes tab still uses `notes` table.
- **Inbox:** `inbox_items` legacy table **retained unused** after Quick Capture UI removal — do **not** drop; existing rows preserved. `/api/inbox` still present.
- **Quick Capture:** **product UI removed** (FAB, modal/drawer, shortcut, Command Palette QC entries).
- **Command palette:** Ctrl/Cmd+K — Projects / Notes / Tasks / Search / Appearance / Settings / Create Note / Create Task (no QC). Search still via `/` → `/search`.
- **APIs:** `/api/global-notes` (+ `/:id/cover`), `/api/note-labels`, `/api/inbox` (legacy), `/api/profile/background-focal`, project cover media.
- Migration **`0007_productivity.sql`** (pinned/covers/global_notes/inbox). Migration **`0008_notes_experience.sql`** (note cover/appearance/labels). Backup schema **1.4.0** (adds note cover keys, appearance, labels metadata; media keys only).

### 14c. Crop / trails / Liquid Fluid theme (shipped 2026-09-11)

- Portrait sidebar crop UX correction (CSS height-primary + aspect).
- Mouse trails expanded to eight distinct engines; Cursor removed.
- Liquid Fluid promoted to Theme Preset with mouse-reactive canvas (DPR cap, pause when hidden, cleanup, reduced-motion hide/fallback).
- Worker (superseded by §14d deploy). `FOUNDER_OS_DEV_AUTH_BYPASS=0`. D1 `0007` not re-run.

### 14d. Settings / Appearance UX + accent consistency (prior baseline)

- Settings 2-col adaptive glass grid; Appearance studio width; FounderSelect; progressive disclosure; theme dropdown-only.
- Theme Preset ↔ Background Composition independence (focal CSS root-cause fix).
- Accent token audit (surface/focus/selected/icon + search glow on shared map).
- Prefer **no new D1 migration**; do **not** re-run `0007`. `FOUNDER_OS_DEV_AUTH_BYPASS=0`.
- Prior implementation baseline commit: `60ebd6e` (Settings / Appearance UX + accent consistency).

### 14e. Appearance clarity + fluid dropdown + accent surface (implementation baseline)

- Fluid FounderSelect (framer-motion + lucide): portal floating menu, spring/stagger/shared hover highlight, keyboard + ARIA, reduced-motion.
- Four-section Appearance IA (THEME · BACKGROUND · ACCENT · MOUSE TRAIL) on one outer surface; desktop 2-col; progressive disclosure retained; Trail Color named presets + Custom.
- Accent surface audit: sidebar active + project card decorative fill/border follow Accent tokens; semantic Active/Paused/Error preserved; Default/Auto/Custom same token pipeline.
- Focal persistence still fixed (Theme Dark↔Light / Liquid Fluid does not reset focals/object key).
- Prefer **no new D1 migration**; do **not** re-run `0007`. `FOUNDER_OS_DEV_AUTH_BYPASS=0`.
- Implementation baseline commit: `43c6c73` (Appearance clarity + fluid FounderSelect + accent surface fix).


### 14f. Notes experience + Settings icons + neon edge (implementation baseline)

- Settings lucide section icons (Appearance / AI Assist / Profile / Projects / Data & Backup / Account).
- FounderSelect optional `swatchColor` / leading icon; Trail Color swatches (Default emerald-mint … White + Custom live hex); no Emerald option name.
- Quick Capture product UI removed; `inbox_items` left legacy unused (documented; data preserved).
- Notes Keep-style: New note compact+icon; card click → shared-layout editor; appearance presets; R2 cover; labels panel + D1 joins; archive basics preserved.
- Search removed from permanent left sidebar; top search field entry; `/search` + Cmd/Ctrl+K kept.
- Shared neon edge system (`.accent-neon-surface` + major surface hooks) with Appearance Neon Edge Animation toggle + reduced-motion static.
- Migration **`0008_notes_experience.sql`**. Backup **1.3.0**. Do **not** re-run `0007`. Do **not** recreate Worker/D1/R2/Access or touch AI router. `FOUNDER_OS_DEV_AUTH_BYPASS=0`.
- Implementation baseline commit: `09b3b77`; merge `b1c64d4` / PR #18; Worker `54049c22-fd0b-4420-89a2-eb69a84dccba`.


### 14g. Notes reliability + productivity (implementation baseline)

- Cropper portal to `document.body`; shared z-index tokens; editor inert while cropper open
- Soft-delete trash + lazy 30-day cleanup on `/api/trash` access (not a claimed background cron)
- Custom note color independent of app Accent
- Do **not** re-run `0007`/`0008`. Do **not** recreate Worker/D1/R2/Access or touch AI router. `FOUNDER_OS_DEV_AUTH_BYPASS=0`.

### 14h. Private Gate + Premium Search + Matrix + Cyber Notes (implementation baseline)

- **Premium Search Field** — Founder-token luminous field (`PremiumSearchField`): animated Accent conic perimeter + glow; Search icon left; All/Projects/Tasks/Notes via FounderSelect on the right; syncs `q` + `type` with existing `/search`; Cmd/Ctrl+K remains separate. Reduced-motion = static perimeter. Works across Dark / Soft Light / Liquid Fluid / Matrix and Default/Auto/Custom Accent. ~390px safe.
- **Matrix Theme Preset** — `matrix` in Theme Preset path (not Background Effect). `MatrixThemeBackground`: programmatic columns (`Array.from`) + CSS fall animation; classic Matrix green identity (not Accent-recolored). Accent still owns UI chrome. Mutes custom main bg like Liquid Fluid without deleting R2 key/focals. XOR Liquid Fluid (one engine mounted). Sidebar readable; glass panels over rain; reduced-motion static; mobile lower density.
- **Cyber Notes cards** — `CyberNoteCardShell`: subtle ±5° tilt + glare + HUD corners + scan/lines/particles via CSS vars (`--tilt-x/y`, `--glare-*`); fine-pointer hover only; no gyroscope; no per-card RAF/canvas; only hovered card rich; mobile/reduced-motion = static cyber + press. Preserves cover/title/body/labels/pin/appearance/custom color; click opens shared-layout editor. No demo “CYBER CARD/HOVER ME” copy. Editor chrome not redesigned.
- **Private Gate (Access branding)** — Access remains auth boundary. Branding via Cloudflare Zero Trust login page controls + optional custom Denied HTML (`docs/access-branding/`). No custom password/session/bypass. Deploy token may 403 on org APIs → manual Dashboard steps documented. Logo must be public URL (not Access-gated Worker asset).
- Prefer **no new D1 migration**. Do **not** re-run `0007`/`0008`/`0009`. Do **not** recreate Worker/D1/R2/Access or touch AI router. `FOUNDER_OS_DEV_AUTH_BYPASS=0`.
- Quick Capture stays removed. Search stays off main sidebar.
- Implementation baseline commit: `3ba831d`; merge `ba30609` / PR #20; Worker `5508231c-e9f6-4218-a146-d9f3f637a24b`.


### 14i. Public cinematic Private Gate (implementation baseline)

- **Architecture decision:** Worker-level Access covers **all** traffic on `founder-os.pandak.workers.dev` (`/`, `/gate`, logo assets → 302 Access). Gate cannot be a path on the protected Worker.
- **Chosen:** smallest separate public Worker `founder-os-gate` (`gate/`) — static cinematic Gate + public logo + `/health`. No D1/R2/AI/secrets.
- **Rejected alternatives:** `/gate` on protected Worker (Access-first); no existing public Pages/R2 host.
- **UX:** emerald-black cosmic glass card; Founder OS mark; copy Founder OS / Private Founder Workspace / Your private command center.; single **Enter Founder OS** CTA (200–280ms transition); Protected by Cloudflare Access + Secure access for the Founder only.; lightweight stars/fog; reduced-motion static; ~390px card; a11y skip link + focus rings.
- **CTA target:** https://founder-os.pandak.workers.dev
- **Public Gate deploy:** Worker version `e3256bec-6475-4b19-bd53-fad02a815a5f` from merged `main` (`39872b2`, PR #22).
- **Public Gate URL:** https://founder-os-gate.pandak.workers.dev
- **Public logo URL (Access Logo URL):** https://founder-os-gate.pandak.workers.dev/founder-os-access-logo.svg
- Access policies / AUD / `FOUNDER_EMAIL` / protected Worker **unchanged**. Optional Dashboard: rename Access display name to “Founder OS” without policy changes.
- Prefer **no new D1 migration**. Do **not** re-run `0007`/`0008`/`0009`. Do **not** recreate D1/R2/Access. `FOUNDER_OS_DEV_AUTH_BYPASS=0` on protected Worker.
- Docs: `gate/README.md`, `docs/access-branding/`, `docs/ARCHITECTURE.md`.


### 14j. Media backgrounds + Cyber Notes reliability + Search neon + Project JSON import (implementation baseline)

- **Cyber Notes 3D reliability:** Root cause was React `style` + `setActive` on pointermove resetting `--tilt-*` CSS vars every rerender, plus Framer `layoutId` transform overwrite risk. Fix: DOM-only CSS var writes on inner `.cyber-note-tilt-plane`; hot class via `classList`; no React state on move; ±5° tilt/glare/HUD/scan preserved; mobile/coarse + reduced-motion static; click still opens editor; pin/labels unblocked.
- **Premium Search neon:** Accent conic perimeter brighter idle + stronger hover/focus glow/hotspot (not RGB gaming). Soft Light readable. `data-neon-edge=off` → static Accent edge. `prefers-reduced-motion` → static. Icon / filter scopes / Cmd+K unchanged.
- **Project file import:** Extends `founder-os-project/1` (Markdown exchange kept). Projects → **Import**: Upload `.json` + Paste + **Download Blank Template** (`founder-os-project-template.json`). AI `_instructions` ignored by importer; companion `docs/project-exchange/AI-IMPORT-WORKFLOW.md`. Create-mode: `projectId` null, no fabricated IDs. Known ID → UPDATE preview (never silent). Missing ID → Import as New or Cancel. Full preview before apply. Project Detail **Download JSON** round-trip (no R2 binaries). Paste Markdown/JSON still works on Project Detail import.
- **MP4 custom background:** Image or Video (MP4 required; WebM accepted). Private R2 via existing `/api/media/profile-background`; Range requests for video. One `<video>` muted loop playsInline cover, `pointer-events: none`; pause when hidden; Matrix/Liquid mute (not delete) and restore. `reduced-motion` → no autoplay (paused static). Kind inferred from object-key extension (`.mp4`/`.webm`) — **no new D1 migration**. Replace = upload+meta then delete old. Focal object-position reused when natural; Frame tools image-only.
- Prefer **no new D1 migration**. Do **not** re-run `0007`/`0008`/`0009`. Do **not** recreate Worker/D1/R2/Access or touch AI router / Gate. `FOUNDER_OS_DEV_AUTH_BYPASS=0`.
- Implementation baseline commit: `4598d14`; merge `4e5e529` / PR #24; Worker `64317be7-75b2-4445-b31f-ed8c5b146dc4`.

### 14k. Project UX + layout stability + JARVIS v0.1 (implementation baseline)

- **MP4 background zoom fix:** Root cause was `.custom-bg-video` as `position: absolute` inside growing `.app-shell`, so route height / layout shifts changed the cover box. Fix: **viewport-fixed** `inset: 0` video (same persistence as photographic `::before`); mounted once in app shell (no remount on route). Sidebar collapse must not rescale bg. Matrix/Liquid still mute (not delete) video.
- **Scroll architecture:** `.app-shell` / `.app-frame` contain height; **`.main` is the scroll container**; Top Utility Bar stays pinned above content.
- **Sticky Top Utility Bar:** Search + Profile (+ theme / AI / palette / date). Glass elevates on `.main` scroll (`is-scrolled`). z-index `--z-topbar` (above content/bg, below modals/palette/cropper).
- **Sidebar reclaim:** ONE source `--sidebar-width` (collapsed → `--sidebar-rail`); `.app-frame` margin transitions ~180–280ms; reduced-motion instant; all pages respond.
- **Project Detail header:** Clickable icon (upload/replace/remove) in header; cover Add/Replace/Remove on cover hero + existing crop; Overview Edit = **text fields only** (`hideMediaFields`). Action declutter: essentials visible; secondary (Copy for AI, Download MD/JSON, Import Update) + **Move to Trash** (separator) in `…` overflow. ~390px safe.
- **JARVIS v0.1:** Sidebar orb entry; side panel reuses `POST /api/ai/assist` (no second backend); minimal page context (route/area/projectId/name); text chat + Send + Stop; ephemeral session chat; Approve/Cancel write path remains the existing AI Assist scaffolding (no fake buttons). Roadmap: `docs/jarvis/JARVIS-ROADMAP.md` (v0.1–v0.7). No wake-word / voice this batch. Not exposed on Gate.
- Prefer **no new D1 migration**. Do **not** re-run `0007`/`0008`/`0009`. Do **not** recreate Worker/D1/R2/Access or touch AI router / Gate. `FOUNDER_OS_DEV_AUTH_BYPASS=0`.
- Implementation baseline commit: `01221e4`; merge `94ef860` / PR #26; Worker `cc1fe6f0-f746-4984-af91-1b2687039b9e`.


### 14l. JARVIS Dashboard + sidebar polish + Cover Finder (implementation baseline)

- **JARVIS `/jarvis`:** First-class Founder OS glass/HUD dashboard (not Marvel, not AI Assist drawer). Header identity/status/working context + animated orb; conversation console (stream/Stop/markdown/nav proposals); real widgets only (current context, next action, active projects, open tasks, recent project); composer Enter/Send/Stop; ephemeral session chat.
- **Context in the model:** `pageContext` + `surface` on `POST /api/ai/assist` (route/area/projectId/name/section). Working context preserved when viewing `/jarvis`. JARVIS system prompt + allowlisted navigate JSON actions. Writes Approve/Cancel only.
- **Sidebar:** JARVIS NavLink to `/jarvis` (active highlight); collapsed logo perfectly centered; orb Accent-aware (no white edge) + Accent focus ring; rail tooltip.
- **Cover Finder:** Cover menu Upload Photo | Search Photos. Pexels provider (`PEXELS_API_KEY` Worker secret). Search modal → select → Worker SSRF-safe fetch → cropper → private R2 via existing cover PUT. No permanent hotlinks. Clear UX if secret missing. Docs: `docs/COVER-FINDER.md`.
- Prefer **no new D1 migration**. Do **not** re-run `0007`/`0008`/`0009`. Do **not** recreate Worker/D1/R2/Access or touch Gate. Do **not** expose JARVIS on Public Gate. `FOUNDER_OS_DEV_AUTH_BYPASS=0`.
- Roadmap: `docs/jarvis/JARVIS-ROADMAP.md` (v0.2 dashboard shipped).

### 14m. JARVIS Action Engine + Cover Search + Import polish (implementation baseline)

- **JARVIS Action Engine:** typed allowlisted actions (`navigate`, `createNote`, `openNote`, `createTask`, `setAccent`, `setTheme`, `setNeonEdge`) with `ok:true` results only as success proof. AI prose never proves mutation. Action JSON stripped from chat → action cards. Low-risk auto; Approve for ambiguous/pending. Deterministic appearance quick commands (no LLM).
- **Resilient AI UX:** transient provider failures continue sequential free router; client shows friendly overload/rate-limit copy + **Retry** (no UNAVAILABLE dead-end).
- **Scrollbar:** `.jarvis-thread` Accent-tinted thin scrollbar (Dark + Soft Light).
- **Cover Search:** `CoverSearchProvider` router — Google CSE (optional official API) → Pexels adapter → Commons keyless. No HTML scraping; SSRF allowlist; private R2 only; capability status without secrets. Hero control **Change Cover ▾** · Search Images modal.
- **Import Update:** Project Detail modal — Upload `.json` + Paste; null ID → Apply to Current after confirm; mismatch warn; Import as New or Cancel.
- Prefer **no new D1 migration**. Do **not** re-run `0007`/`0008`/`0009`. Do **not** recreate Worker/D1/R2/Access or touch Gate. Do **not** expose JARVIS/cover search on Public Gate. `FOUNDER_OS_DEV_AUTH_BYPASS=0`. `ALLOW_PAID_AI=false`.
- Roadmap: `docs/jarvis/JARVIS-ROADMAP.md` (v0.3 Action Engine). Cover: `docs/COVER-FINDER.md`.


### 14n. Exact JARVIS actions + Import reliability + Cover Search UX (this batch)

- **JARVIS createNote exact:** title-only notes (`"Create a note called TEST"` → title `TEST`, body `""`). Body optional/empty allowed; valid if title OR body non-empty. Never invent enrichment from PAGE CONTEXT/DATA (prompt + coerceAction payload-only). Success still only via tool `ok:true`.
- **Import Update:** upload→preview→apply reliability for `.json` on current project. Cases: matching ID apply; null/missing → Apply to Current / Import as New / Cancel with preview; mismatch existing → Open Matching / Import as New / Cancel; unknown → Import as New / Cancel. Same pipeline for paste+file. Useful errors; **no false success on partial apply**.
- **Cover Search quality:** stop first-result-wins — aggregate Google CSE (if configured) + Pexels (if key) + Commons every search; normalize/filter/score/dedupe/merge/rank; aim 12–30; Load More; landscape/quality soft prefs; secondary query expansion only when thin; suggested chips from project name (not auto-sent); Sources status without secret names; SSRF allowlists preserved; Use this image → crop → private R2. Commons improved (bitmap preference + quality floor).
- **Cover hero UX:** **Cover ▾** inset glass **inside** the image (top/bottom-right); menu Upload / Search Images / Remove (Reposition not supported — no project cover focal). No-cover: centered **Add Cover** Upload+Search. ~390px no clip.
- Prefer **no new D1 migration**. Do **not** re-run `0007`/`0008`/`0009`. Do **not** recreate Worker/D1/R2/Access or touch Gate. Do **not** expose JARVIS/cover on Public Gate. `FOUNDER_OS_DEV_AUTH_BYPASS=0`. `ALLOW_PAID_AI=false`.
- Roadmap: `docs/jarvis/JARVIS-ROADMAP.md` (v0.3a). Cover: `docs/COVER-FINDER.md`.
- Implementation baseline: merge `2bc6c2f` / PR #32; Worker `e4fb0559-2c8e-463d-8bea-26ccf0148e04`.


### 14o. Prompt Lab + Prompt Enhancer + Cover menu fix (**shipped**)

- **Prompt Lab `/prompt-lab`:** sidebar + mobile + palette entry. Page tabs Library | Enhancer (glass/Accent/themes/~390px/reduced-motion). CRUD: create/edit/view/copy/duplicate/pin/archive/soft-delete. Search/filter: text, target AI, category, tags, pinned, archived. Soft-delete → Trash (`kind: prompt`). Unsaved-change warn. Empty states: New / Enhance / Import.
- **Enhancer:** reuses `POST /api/ai/assist` only (`mode: prompt_enhance`) — **no** project/global inventory injection. Modes: clarity/detailed/concise/structure/constraints/output_format/coding/research/image/agent_system. Side-by-side Original vs Enhanced. Copy / Save as New / Replace Existing (explicit) / Replace in editor / Regenerate.
- **Exchange:** `founder-os-prompt/1` (JSON + MD/Copy for AI); blank template; parse/preview/validate/save; create assigns IDs. Separate from `founder-os-project/1`.
- **Cover ▾ (interim):** hero `overflow:hidden` root cause fixed via inner media clip (PR #36). Always-upward CSS was wrong — superseded by §14p adaptive portal.
- Migration **`0010_prompts.sql`** — **APPLIED** in production. Do **not** re-run `0007`/`0008`/`0009`/`0010`. Do **not** recreate Worker/D1/R2/Access or touch Gate. Do **not** expose Prompt Lab on Public Gate. `FOUNDER_OS_DEV_AUTH_BYPASS=0`. `ALLOW_PAID_AI=false`. `FIELD_LIMITS.currentState` remains **5000**.
- Docs: `docs/PROMPT-LAB.md`. Merged: PR #36 → `901c4db`; docs Remaining PR #37 → `510fd89`. Production Worker after Batch 1 deploy: **`4e1a7fd9-4ec0-4d02-92f3-52ca59a22062`** (prior `f9b5ec14` historical).

### 14p. Cover ▾ adaptive portal menu (Batch 1 — this batch)

- **Cover ▾** floating dropdown: portal to `document.body` + `getBoundingClientRect` collision (same idea as FounderSelect).
- Default **downward** when space; flip **upward** only if insufficient space below.
- Respects sticky top utility bar inset — menu never under topbar; stays in viewport; repositions on resize/scroll.
- Escapes hero overflow (no clip). Click-away, Escape, keyboard focus return, mobile, `prefers-reduced-motion`.
- z-index: existing `--z-dropdown` token only (no random z-index).
- Actions unchanged: Upload / Search Images / Remove. No-cover **Add Cover** unchanged.
- Do **not** re-run `0007`/`0008`/`0009`/`0010`. Do **not** recreate infra. Do **not** touch Public Gate. `FIELD_LIMITS.currentState=5000`.

### 14q. Prompt Lab V2 core (Batch 2 — this batch)

- **Tabs:** Library | Generator | Enhancer on `/prompt-lab` (v1 route preserved; not Public Gate).
- **2A Collections:** flat folders create/rename/filter/move (`prompt_collections` + `collection_id`).
- **2B Variables:** deterministic `{{name}}`; Use Prompt resolve+copy; never mutates saved template; flags missing.
- **2C Variants:** base body + `variants_json` overlays for ChatGPT/Claude/Gemini/Grok/Codex/Image/Video (not full duplicate records).
- **2D Versions:** `prompt_versions` view/compare/restore; Enhancer replace snapshots; no silent overwrite.
- **2E Generator:** goal → full prompt via `prompt_generate` on existing AI router; Copy/Edit/Enhance/Save.
- **2F Enhancer V2:** multi-improvement; preserve-exact; optional suggestions; explain changes; never invent facts/credentials/project state.
- **2G Diff:** readable added/removed/changed; Replace / Save as New; selective merge skipped when changed hunks.
- **2H Quality:** deterministic warnings only (no fake scores).
- **2I Favorites/recent/most used:** pin + D1 `use_count` / `last_used_at` / `last_copied_at`.
- **2J Tags:** autocomplete, case-normalize, no dupes, multi-tag filter.
- **2K Bulk:** archive/unarchive/trash/tag/move/export with confirm for destructive.
- **2L Import/export:** `founder-os-prompt/1` single + multi-prompt `bundle: true`; preview; Replace vs Save as New; never trust imported IDs for create.
- **2M** Contextual Save to Prompt Lab from Generator/Enhancer.
- Migration **`0011_prompt_lab_v2.sql`** — additive. **APPLIED** remotely 2026-09-14 (verified: `prompt_collections`, `prompt_versions`; prompts columns `collection_id`/`use_count`/`last_used_at`/`last_copied_at`/`variants_json`; recorded in `d1_migrations` as id=10). Worker Batch 2 deployed. Do **not** re-run `0007`–`0011`. Do **not** recreate infra / touch Gate. `FIELD_LIMITS.currentState=5000`. `FOUNDER_OS_DEV_AUTH_BYPASS=0`. `ALLOW_PAID_AI=false`.
- Docs: `docs/PROMPT-LAB.md`. Next safe after this ship: **Batch 3 JARVIS+Search**.

### 14r. JARVIS + Prompt Lab + Search (Batch 3 — this batch)

- **3A JARVIS prompt reads:** `searchPrompts`, `openPrompt`, `copyPrompt` (allowlisted; low-risk auto).
- **3B JARVIS prompt mutations:** `createPrompt`, `updatePrompt`, `duplicatePrompt`, `pinPrompt`, `archivePrompt` — success only after real API `ok`; archive/update need approval.
- **3C Exact grounding:** mutation fields from explicit user request / selected source / approved preview ONLY. Never leak PAGE CONTEXT into Note/Task/Prompt/Project payloads (`mutationPayloadHasContextLeak` + coerceAction payload-only).
- **3D More actions:** `openProject`, `searchNotes`, `updateTask`, `pauseProject`/`resumeProject`, `pinProject`. No shell / arbitrary URLs.
- **3E Action preview:** higher-risk/multi-record → exact JSON preview card → Confirm → API → success after real success.
- **3F Global Search:** scopes All/Projects/Tasks/Notes/**Prompts**; match title/body/tags/notes/collection; ranking exact title → strong title → tags → body → light recent usage; highlight snippets; includes global notes in Notes scope.
- **3G Command Palette:** Open Prompt Lab, New Prompt, Enhance Prompt, Generate Prompt, Search Prompts.
- **3H Notes ↔ Prompt Lab:** Note → Save as Prompt; Prompt → Save as Note; originals intact; no silent conversion.
- **3I Prompt ↔ Project:** optional `project_id`; Prompt Lab filter; project Overview linked prompts list.
- Migration **`0012_prompt_project_link.sql`** — additive `prompts.project_id` + index. **PENDING Dashboard apply** (wrangler/API token returns D1 **7403**). Worker tolerates missing column until applied. Do **not** re-run `0007`–`0011`. Do **not** recreate infra / touch Gate. `FIELD_LIMITS.currentState=5000`. `FOUNDER_OS_DEV_AUTH_BYPASS=0`. `ALLOW_PAID_AI=false`.
- Worker Batch 3 live: **`d753a88a-0972-4e52-ad92-450c113e3145`**. Docs: `docs/PROMPT-LAB.md`, `docs/jarvis/JARVIS-ROADMAP.md` (v0.3b). Next: apply `0012` then **Batch 4 Import/Cover Search**.

## 15. Data / Backup

- **D1** = production structured data
- **R2** = profile / project media binaries
- **GitHub** does **not** contain production D1 contents or R2 objects

**Export My Data** (`/api/export/backup`): JSON backup including projects and related records + `founderProfile` metadata + global notes (cover keys, appearance, embedded label DTOs) + `noteLabels` + inbox (schema **1.4.0**). Media **object-key references** only — not base64 blobs. Secrets / JWTs never included.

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
| `0007_productivity.sql` | `projects.pinned`, `projects.cover_object_key`; profile background focals; `global_notes`; `inbox_items` |
| `0008_notes_experience.sql` | `global_notes.cover_object_key`, `global_notes.appearance` (default `default`); `note_labels`; `global_note_labels` join. Non-destructive; preserves existing notes. `inbox_items` untouched. **APPLIED.** |
| `0009_notes_reliability_trash.sql` | `global_notes.appearance_custom_color`; soft-delete `deleted_at` + `trash_expires_at` on `global_notes`, `tasks`, `projects`. Non-destructive. **APPLIED.** Do **not** re-run `0007`/`0008`/`0009`. |
| `0010_prompts.sql` | Prompt Lab `prompts` table (title/body/target_ai/category/tags_json/notes/pinned/archived + soft-delete). Additive. Soft-delete integrates with Trash (`kind: prompt`). **APPLIED.** |
| `0011_prompt_lab_v2.sql` | Prompt Lab V2: `prompt_collections`, prompt `collection_id`/`use_count`/`last_*`/`variants_json`, `prompt_versions`. Additive only. **APPLIED** 2026-09-14 (`d1_migrations` id=10). Do **not** re-run. |
| `0012_prompt_project_link.sql` | Batch 3: optional `prompts.project_id` + index. Additive only. **PENDING Dashboard** (API 7403). Do **not** re-run 0007–0011. |

Remote status: migrations `0001`–`0011` **APPLIED**. `0012` **NOT YET APPLIED** — apply via Dashboard SQL below. Do **not** re-run `0007`–`0011`. `FOUNDER_OS_DEV_AUTH_BYPASS=0`.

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

**Batch 3 — JARVIS+Prompt Lab+Search** (Improvement Program — this ship). Public Gate unchanged — **do not expose Prompt Lab / JARVIS / cover via Gate**. Do **not** re-run `0007`/`0008`/`0009`/`0010`/`0011`. Apply **`0012`** only (additive). Do **not** recreate Worker/D1/R2/Access or touch Gate. `FOUNDER_OS_DEV_AUTH_BYPASS=0`. `ALLOW_PAID_AI=false`. Do **not** regress `FIELD_LIMITS.currentState=5000`.

**Shipped (production truth):**
- Batch 1 Cover ▾ adaptive — PR #38 → `a448473`
- Prompt Lab v1 — PR #36 → `901c4db`; D1 `0010` **APPLIED**
- Batch 2 Prompt Lab V2 — PR #41 → `8c9329c`; D1 **`0011` APPLIED**; Worker `c0d947d8…` historical
- Batch 3 JARVIS+Search — PR #44 → `3566415`; compat PR #45 → `d80fe7d`; Worker **live** `d753a88a-0972-4e52-ad92-450c113e3145`; D1 **`0012` PENDING Dashboard** (API 7403); Gate **untouched**

**Optional config only (genuine secrets):**
- `PEXELS_API_KEY` (recommended for Search Images)
- `GOOGLE_CSE_API_KEY` + `GOOGLE_CSE_CX` (optional official Google CSE — not zero-budget forever)
- Commons works without keys
- `OPENROUTER_API_KEY` still optional

**Public URLs:**
- Gate: https://founder-os-gate.pandak.workers.dev
- Logo: https://founder-os-gate.pandak.workers.dev/founder-os-access-logo.svg
- App: https://founder-os.pandak.workers.dev (Access-gated)

**Next:**
1. **Apply D1 `0012` via Dashboard** (exact SQL below) — then project linking fully activates (Worker already live)
2. **Batch 4 — Import/Cover Search** (Improvement Program) when Founder requests
- Batches 5–6 deferred
- No infra recreation. Keep `FOUNDER_OS_DEV_AUTH_BYPASS=0`. Migrations `0001`–`0011` APPLIED — do not re-run; apply `0012` once.

<details>
<summary>Pending 0012 SQL (apply in Cloudflare Dashboard → D1 → founder-os → Console)</summary>

```sql
-- Batch 3: optional Prompt ↔ Project linking
-- Additive only. Do NOT re-run 0007–0011. Do NOT DROP/rename/destructive ALTER.

ALTER TABLE prompts ADD COLUMN project_id TEXT NULL;

CREATE INDEX idx_prompts_project ON prompts(project_id);
```

After apply, also insert into `d1_migrations` if your Dashboard workflow tracks it (name `0012_prompt_project_link.sql`) — or re-run `wrangler d1 migrations apply founder-os --remote` once the token has D1 again so the ledger matches.

</details>

<details>
<summary>Historical 0011 SQL (already applied 2026-09-14 — do not re-run)</summary>

```sql
-- Prompt Lab V2: collections, variants overlay, usage counters, version history
-- Additive only. Do NOT re-run 0007–0010. Do NOT DROP/rename/destructive ALTER.

CREATE TABLE prompt_collections (
  id TEXT PRIMARY KEY NOT NULL,
  name TEXT NOT NULL,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);

CREATE INDEX idx_prompt_collections_name ON prompt_collections(name COLLATE NOCASE);
CREATE INDEX idx_prompt_collections_updated ON prompt_collections(updated_at DESC);

ALTER TABLE prompts ADD COLUMN collection_id TEXT NULL;
ALTER TABLE prompts ADD COLUMN use_count INTEGER NOT NULL DEFAULT 0;
ALTER TABLE prompts ADD COLUMN last_used_at TEXT NULL;
ALTER TABLE prompts ADD COLUMN last_copied_at TEXT NULL;
ALTER TABLE prompts ADD COLUMN variants_json TEXT NOT NULL DEFAULT '{}';

CREATE INDEX idx_prompts_collection ON prompts(collection_id);
CREATE INDEX idx_prompts_use_count ON prompts(use_count DESC);
CREATE INDEX idx_prompts_last_used ON prompts(last_used_at DESC);

CREATE TABLE prompt_versions (
  id TEXT PRIMARY KEY NOT NULL,
  prompt_id TEXT NOT NULL,
  version_number INTEGER NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  target_ai TEXT NOT NULL DEFAULT 'Generic',
  category TEXT NOT NULL DEFAULT 'Other',
  tags_json TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  variants_json TEXT NOT NULL DEFAULT '{}',
  source TEXT NOT NULL DEFAULT 'manual',
  created_at TEXT NOT NULL
);

CREATE INDEX idx_prompt_versions_prompt ON prompt_versions(prompt_id, version_number DESC);
CREATE UNIQUE INDEX idx_prompt_versions_unique ON prompt_versions(prompt_id, version_number);
```

</details>

*End of CURRENT-STATE handoff.*

### Historical blockers (resolved — do not treat as current)

> **Historical (2026-09-13 / 2026-09-14):** Prompt Lab / Batch 2 briefly blocked by token expiry and D1 Dashboard **7403** on remote migrate. **Cleared:** `0010`+`0011` **APPLIED**, Batch 1 Worker `4e1a7fd9…` historical, Batch 2 Worker **`c0d947d8-bb2d-4bb4-ab56-27054f462c2e` live**, Gate untouched. Keep SQL below as forensic reference only — **do not re-apply** `0010` or `0011`.

<details>
<summary>Historical 0010 SQL (already applied — do not re-run)</summary>

```sql
-- Prompt Lab: saved prompts library (+ soft-delete for Trash)
-- Additive only. Do not re-run 0007/0008/0009/0010.

CREATE TABLE prompts (
  id TEXT PRIMARY KEY NOT NULL,
  title TEXT NOT NULL DEFAULT '',
  body TEXT NOT NULL,
  target_ai TEXT NOT NULL DEFAULT 'Generic',
  category TEXT NOT NULL DEFAULT 'Other',
  tags_json TEXT NOT NULL DEFAULT '[]',
  notes TEXT NOT NULL DEFAULT '',
  pinned INTEGER NOT NULL DEFAULT 0,
  archived INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  deleted_at TEXT NULL,
  trash_expires_at TEXT NULL
);

CREATE INDEX idx_prompts_updated ON prompts(updated_at DESC);
CREATE INDEX idx_prompts_pinned ON prompts(pinned DESC, updated_at DESC);
CREATE INDEX idx_prompts_archived ON prompts(archived, deleted_at);
CREATE INDEX idx_prompts_deleted ON prompts(deleted_at);
CREATE INDEX idx_prompts_target_ai ON prompts(target_ai);
CREATE INDEX idx_prompts_category ON prompts(category);
```

</details>
