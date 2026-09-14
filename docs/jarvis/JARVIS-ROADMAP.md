# JARVIS Roadmap (Founder OS)

JARVIS is the Founder’s concise in-app assistant for Founder OS.  
**Truth model:** AI = adviser · D1 = source of truth · tool `ok:true` = only proof of mutation · Founder = approval for destructive/ambiguous.  
**Constraint:** one AI backend (`POST /api/ai/assist` free router). No second AI service. No wake-word in early versions.  
**Do not expose JARVIS on Public Gate** (`founder-os-gate`).

---

## v0.1 — Foundation (shipped)

- Sidebar JARVIS entry (orb/glyph + Accent glow; collapsed rail = icon + tooltip)
- Side panel (desktop) / sheet (mobile) — legacy branding path retained on AI Assist drawer
- Text chat + Send + Stop (streaming)
- Reuse `/api/ai/assist` only — no duplicate router
- Minimal current-page context: route / area / projectId / name
- Ephemeral chat (`sessionStorage`); **no** D1 memory migration
- Personality: concise Founder OS assistant (UI + prompt framing; same models)
- Read / navigate commands safe; **writes only via Approve/Cancel** when wired (no pretend buttons)
- **Out of scope:** wake word, voice, unrestricted autonomous writes, Gate exposure

## v0.2 — Dashboard + context in the model (shipped)

- Sidebar JARVIS → navigates to first-class `/jarvis` dashboard (not the AI Assist drawer)
- Futuristic Founder OS glass/HUD console: header identity/status/context + animated orb
- Conversation console (stream, Stop, markdown, nav proposals, Approve/Cancel writes)
- Context panel + **real** widgets only (current context, next action, active projects, open tasks, recent project)
- **Page context reaches the model** (`pageContext` on `/api/ai/assist`: route/area/projectId/name/section + `surface: "jarvis"`)
- Working context preserved when viewing `/jarvis` (last non-JARVIS page)
- Basic nav tools (allowlisted paths) + read answers from existing DATA / dashboard APIs
- Writes approval-gated only (Approve / Cancel)
- AI Assist ✦ drawer remains the quick helper (separate)
- Mobile: single-column full page
- Sidebar polish: collapsed logo centering; Accent-aware orb (no white edge); focus ring; active on `/jarvis`

## v0.3 — Action Engine + appearance + resilient UX (shipped)

- Typed allowlisted action/result pipeline (`src/lib/jarvisActions.ts`)
- Never claim success until tool result `ok:true` (AI prose ≠ proof)
- Strip action JSON from rendered chat → action cards
- Real `createNote` (+ `openNote` via `/notes?note=`) and `createTask` when unambiguous (auto)
- Appearance: `setAccent` / `setTheme` / `setNeonEdge` via AppearanceProvider + ThemeProvider persistence
- Deterministic UI quick commands (theme/accent/neon) without LLM
- Nav tools normalized under same engine
- Transient AI failures → next free provider; friendly final error + **Retry**
- Accent-aware JARVIS thread scrollbar (Dark + Soft Light)
- **Out of scope still:** Gate exposure, delete/trash/bulk auto, wake-word

## v0.3a — Exact createNote + Import/Cover polish (this batch)

- Title-only `createNote` (`body: ""` allowed); valid if title OR body non-empty
- Never invent note body from PAGE CONTEXT / DATA (prompt + coerceAction payload-only)
- Regression tests: empty body + context isolation
- Import Update reliability: matching / null / mismatch-existing (Open Matching) / unknown; paste+file same pipeline; no false success on partial apply
- Cover Search aggregate (all providers) + rank/dedupe + Load More + Commons bitmap quality
- Cover hero: **Cover ▾** inset glass inside image; no-cover centered **Add Cover**
- **Out of scope still:** Gate exposure, wake-word, new D1 migration

## v0.3b — Prompt Lab actions + search companion (Batch 3 — this batch)

- Prompt read/search: `searchPrompts`, `openPrompt`, `copyPrompt`
- Prompt mutations: `createPrompt`, `updatePrompt`, `duplicatePrompt`, `pinPrompt`, `archivePrompt`
- More actions: `openProject`, `searchNotes`, `updateTask`, `pauseProject`/`resumeProject`, `pinProject`
- Exact grounding: mutation fields from explicit payload / approved preview only — never PAGE CONTEXT leak
- Higher-risk actions show exact mutation preview → Approve → API → success only on real `ok:true`
- Global Search Prompts scope + ranking; Command Palette Prompt Lab entries
- Notes ↔ Prompt Lab explicit bridges; optional Prompt ↔ Project link (`0012`)
- **Out of scope still:** Gate exposure, wake-word, shell/arbitrary URLs, delete/trash bulk auto

## v0.3c — Deeper approval writes (next)

- Propose → preview → **Approve / Cancel** for: patch project text fields, bulk/overwrite
- Audit-friendly activity events for applied proposals

## v0.4 — Project operator mode

- Deep project brief (overview + open tasks + recent updates) on demand
- “Resume this project” coach using pause checkpoint fields
- Exchange-aware: summarize Copy-for-AI / import preview (no silent apply)

## v0.5 — Notes + Search companion

- Note drafting assist inside Notes editor (existing Note AI patterns)
- Search intent → structured filters (projects/tasks/notes) without replacing Premium Search

## v0.6 — Memory (opt-in, bounded)

- Optional short-term session memory only (still no always-on D1 chat dump)
- If persistent memory is ever added: explicit Founder toggle + exportable + deletable; dedicated migration (not before need)

## v0.7 — Voice (optional)

- Push-to-talk or explicit mic button (accessibility first)
- **No** always-listening wake word unless Founder explicitly requests later
- Voice is input sugar over the same `/api/ai/assist` path

---

## Non-goals (all versions unless Founder overrides)

- Second AI backend / paid-only dependency
- Exposing JARVIS on Public Gate (`founder-os-gate`)
- Unrestricted autonomous writes to D1/R2
- Fake JARVIS chrome that does nothing
- Recreating Worker / D1 / R2 / Access for assistant features
