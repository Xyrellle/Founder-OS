# Founder OS — AI Project Import Workflow

Schema: **`founder-os-project/1`**

Use this when asking an AI to draft or update a Founder OS project, then import the result without silent mutation.

## Blank template

1. In **Projects → Import → Download Blank Template**
2. Saves `founder-os-project-template.json`
3. Or ask an AI to fill the template below

The `_instructions` field is AI-friendly documentation. **The importer ignores it.**

## Rules for AI (and humans)

- Set `"schema": "founder-os-project/1"`.
- **Create-mode:** leave `"projectId": null`. Do **not** invent UUIDs — Founder OS assigns IDs on Apply.
- **Update-mode:** set `"projectId"` to the real project UUID from an export. Import shows an **UPDATE preview** (never silent).
- If the ID is missing or unknown → **Import as New** or **Cancel**.
- Absence of a task / note / link does **not** mean delete.
- No secrets, JWTs, API keys, Access tokens, or R2 binaries.
- Tasks use `"status": "OPEN" | "DONE"` only.

## Round-trip

- Project Detail → **Download JSON** exports the same shape (optional `_instructions`).
- Project Detail → **Download Markdown** / **Copy for AI** remain supported.
- Import accepts **JSON or Markdown** (paste or upload).

## Minimal example

```json
{
  "schema": "founder-os-project/1",
  "projectId": null,
  "exportedAt": "2026-09-12T00:00:00.000Z",
  "project": {
    "name": "Example Initiative",
    "status": "PLANNING",
    "priority": "NORMAL",
    "short_description": "One-line summary",
    "goal": "What success looks like",
    "current_state": "Where it stands",
    "next_step": "Immediate next action",
    "blocker": "",
    "resume_context": ""
  },
  "tasks": [{ "title": "First open task", "status": "OPEN" }],
  "notes": [],
  "links": [],
  "updates": [],
  "_instructions": "Ignored by importer — safe for AI guidance."
}
```

## Import UX

1. **Projects → Import** (or Project Detail → Import Project Update for paste on a known project)
2. Upload `.json` **or** paste JSON/Markdown
3. Review full preview
4. **Apply Update** / **Import as New** / **Cancel**
