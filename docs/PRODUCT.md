# FOUNDER OS — Product

Private single-user founder project operating system. Permanent home for how work gets run — not a marketing site, not a multi-tenant SaaS.

## Goals

- Command center for projects: lifecycle, priority, attention, and a single canonical **next action**
- Usable with **zero** AI / LLM dependency
- Target **₱0 / $0** on Cloudflare free tier (Workers + D1 + Access on free Zero Trust where available)
- Dense, operational UI — charcoal / emerald / warm off-white

## Non-negotiables

- No AI features required for core workflows
- Server-side auth for all mutating/read API data (Cloudflare Access JWT)
- No project slugs — opaque generated IDs (`/projects/:id`)
- `next_action` on the project is the sole canonical next step (Phase 1)
- `needsAttention` is a separate boolean (not inferred from lifecycle)

## Phase 1 surface

- List projects (lifecycle, priority, needsAttention, next_action snippet)
- Create project
- Edit project (all Phase 1 fields)
- Nav stubs: Resume Center, Search, Settings

## Explicitly out of Phase 1

- Tasks, notes, decisions, checkpoints, project links, activity events
- Multi-user / teams
- Search / resume / settings behavior
- AI assistance

## Success (Phase 1)

Local `npm run dev` → create / list / edit projects → persist in D1 → typecheck, lint, and unit tests pass.
