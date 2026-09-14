# Prompt Lab V2 + Prompt Enhancer / Generator

Private Founder OS feature for saving, generating, enhancing, and exchanging prompts.

**Route:** `/prompt-lab` (sidebar + mobile + Command Palette)  
**Not exposed on Public Gate** (`founder-os-gate`).

## Tabs

Page-local tabs (not sidebar sub-routes):

- **Library** — CRUD, collections, variants, variables, versions, tags, bulk, import/export
- **Generator** — goal → full prompt via `POST /api/ai/assist` (`mode: prompt_generate`)
- **Enhancer** — improve a prompt via existing AI router (`mode: prompt_enhance`) — V2 multi-mode

Keep `/prompt-lab`. Preserve v1 single-prompt exchange compatibility (`founder-os-prompt/1`).

## Data

Migration **`0010_prompts.sql`** — **APPLIED** (base `prompts` table).  
Migration **`0011_prompt_lab_v2.sql`** — additive only (do **not** re-run 0007–0010):

- Table `prompt_collections` (flat folders; no nested trees)
- `prompts` columns: `collection_id`, `use_count`, `last_used_at`, `last_copied_at`, `variants_json`
- Table `prompt_versions` (view / compare / restore; enhancer replace snapshots)

Do **not** DROP/rename/destructive ALTER. Migration **0012** adds optional `project_id` (Batch 3). Next if ever needed = **0013** additive only.

## Validation

Shared Zod schemas in `src/lib/validation.ts` + `FIELD_LIMITS`:

- `promptTitle` 200 · `promptBody` 20000 · `promptNotes` 2000 · tag 40 · max 20 tags · collection name 120
- **No silent truncate** — oversize fields fail validation
- **Do not regress** `FIELD_LIMITS.currentState = 5000`

Target AI: Generic / ChatGPT / Claude / Gemini / Grok / Codex / Image / Video / Other  
Categories: Coding / Research / Writing / Business / Image / Video / Agent / System / Productivity / Other

## Features (Batch 2)

| ID | Feature | Notes |
| --- | --- | --- |
| 2A | Collections | Create / rename / filter / move; flat only |
| 2B | Variables `{{name}}` | Detect; Use Prompt resolve+copy; never mutate template; flag missing |
| 2C | AI variants | Base body + `variants_json` overlays (not full duplicate records) |
| 2D | Version history | List / diff / restore; enhance replace snapshots; no silent overwrite |
| 2E | Generator | Goal → prompt; Copy / Edit / Enhance / Save |
| 2F | Enhancer V2 | Multi-improvement; preserve-exact; suggestions; explain; no invented facts |
| 2G | Side-by-side diff | Added / removed / changed; Replace / Save as New; selective merge skipped when changed hunks |
| 2H | Quality assistant | Deterministic warnings only (no fake scores) |
| 2I | Favorites / recent / most used | Pin + `use_count` / `last_used_at` / `last_copied_at` (D1) |
| 2J | Tagging | Autocomplete, case-normalize, no dupes, multi-tag filter |
| 2K | Bulk | Archive / unarchive / trash / tag / move / export; confirm destructive |
| 2L | Import / export | `founder-os-prompt/1` single + `bundle: true`; preview; Replace vs Save as New; never trust imported IDs for create |
| 2M | Save to Lab | Contextual from Generator / Enhancer outputs |

## API

| Method | Path | Notes |
| --- | --- | --- |
| GET/POST | `/api/prompts` | List (filters + sort) / Create |
| GET/PATCH/DELETE | `/api/prompts/:id` | Get / Update (optional `snapshot`/`source`) / Soft-delete |
| POST | `/api/prompts/:id/duplicate` | Duplicate |
| POST | `/api/prompts/:id/use` | `{ kind: "use" \| "copy" }` — private counters |
| GET/POST | `/api/prompts/:id/versions` | List / explicit snapshot |
| POST | `/api/prompts/:id/versions/:vid/restore` | Restore (snapshots current first) |
| GET/POST | `/api/prompts/collections` | List / create |
| PATCH/DELETE | `/api/prompts/collections/:id` | Rename / delete (unassigns prompts) |
| GET | `/api/prompts/tags` | Distinct tags for autocomplete |
| POST | `/api/prompts/bulk` | Bulk actions; destructive needs `x-confirm-destructive: 1` |

## AI

- Reuses **only** existing router `POST /api/ai/assist`
- `prompt_enhance` / `prompt_generate` — **do not** load project/global D1 inventory
- Generator distinct from Enhancer
- `FOUNDER_OS_DEV_AUTH_BYPASS=0`, `ALLOW_PAID_AI=false`

## Batch 3 (JARVIS + Search + linking)

| ID | Feature | Notes |
| --- | --- | --- |
| 3A | JARVIS read/search prompts | `searchPrompts`, `openPrompt`, `copyPrompt` |
| 3B | JARVIS prompt mutations | create/update/duplicate/pin/archive — success only after API `ok` |
| 3C | Exact mutation grounding | payload-only; never leak PAGE CONTEXT |
| 3E | Action preview | higher-risk shows exact JSON preview → Approve |
| 3F | Global Search Prompts scope | title/body/tags/notes/collection + ranking |
| 3G | Command Palette | Open / New / Enhance / Generate / Search Prompts |
| 3H | Notes ↔ Prompt Lab | Note→Save as Prompt; Prompt→Save as Note; originals intact |
| 3I | Prompt ↔ Project | optional `project_id`; filter; project Overview linked list |

Migration **`0012_prompt_project_link.sql`** — additive `prompts.project_id` (+ index). Do **not** re-run 0007–0011.

## Out of scope (Batches 4–6)

Marketplace, ratings/A/B analytics, nested collection trees, Public Gate exposure, Import/Cover Search polish (Batch 4).
