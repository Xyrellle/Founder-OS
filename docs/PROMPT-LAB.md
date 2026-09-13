# Prompt Lab + Prompt Enhancer

Private Founder OS feature for saving, enhancing, and exchanging prompts.

**Route:** `/prompt-lab` (sidebar + mobile + Command Palette)  
**Not exposed on Public Gate** (`founder-os-gate`).

## Tabs

Page-local tabs (not sidebar sub-routes):

- **Library** — CRUD, search/filter, pin/archive, soft-delete → Trash, import/export
- **Enhancer** — improve a prompt via existing `POST /api/ai/assist` (`mode: prompt_enhance`)

## Data

Migration **`0010_prompts.sql`** (additive):

- Table `prompts` with title, body, target_ai, category, tags_json, notes, pinned, archived, timestamps, `deleted_at` / `trash_expires_at`
- Soft-delete integrates with `/api/trash` (`kind: "prompt"`)

Do **not** re-run `0007` / `0008` / `0009`.

## Validation

Shared Zod schemas in `src/lib/validation.ts` + `FIELD_LIMITS`:

- `promptTitle` 200 · `promptBody` 20000 · `promptNotes` 2000 · tag 40 · max 20 tags
- **No silent truncate** — oversize fields fail validation
- **Do not regress** `FIELD_LIMITS.currentState = 5000`

Target AI: Generic / ChatGPT / Claude / Gemini / Grok / Codex / Image / Video / Other  
Categories: Coding / Research / Writing / Business / Image / Video / Agent / System / Productivity / Other

## API

| Method | Path | Notes |
| --- | --- | --- |
| GET/POST | `/api/prompts` | List (filters: q, targetAi, category, tag, pinned, archivedOnly) / Create |
| GET/PATCH/DELETE | `/api/prompts/:id` | Get / Update / Soft-delete |
| POST | `/api/prompts/:id/duplicate` | Duplicate |

## Enhancer

- Reuses **only** existing AI router (`/api/ai/assist`)
- Mode `prompt_enhance` — **does not** load project/global D1 inventory
- Modes: clarity / detailed / concise / structure / constraints / output_format / coding / research / image / agent_system
- Side-by-side Original vs Enhanced (stacks ~390px)
- Actions: Copy Enhanced · Replace in editor · Save as New · Replace Existing (explicit confirm) · Regenerate
- Never silent overwrite

## Exchange

Schema **`founder-os-prompt/1`** — separate from `founder-os-project/1`.

- Export: JSON / Markdown / Copy for AI
- Import: paste → preview → save (create assigns IDs; known ID → explicit Replace Existing)
- Blank template download: `founder-os-prompt-template.json`
- Module: `src/lib/promptExchange.ts`

## Cover ▾ fix (related)

When a project cover exists, `.project-cover-hero { overflow: hidden }` clipped the Cover menu.

Fix: clip background on inner `.project-cover-hero-media`; hero `overflow: visible`; menu opens **above** the button (`bottom: calc(100% + …)`). Upload / Search Images / Remove unchanged. No-cover Add Cover unchanged.

## Out of scope (do not implement now)

Variables, variants, version history, analytics, ratings, A/B, JARVIS prompt mutations, generator from scratch, marketplace.
