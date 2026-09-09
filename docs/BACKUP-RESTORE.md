# Backup & restore

## What a backup contains

`GET|POST /api/export/backup` returns a JSON document built by `buildBackupPayload` / `buildFullBackup`:

| Field | Contents |
| --- | --- |
| `schemaVersion` | Currently `1.0.0` (`BACKUP_SCHEMA_VERSION`) |
| `exportedAt` | ISO-8601 export timestamp |
| `projects` | All project rows (all lifecycle states) |
| `tasks` | All tasks |
| `notes` | All notes |
| `decisions` | All decisions |
| `checkpoints` | All checkpoints |
| `projectLinks` | All project links |
| `activityEvents` | Append-only activity events |

Secrets, Worker env, Access JWTs, `.dev.vars`, and Cloudflare credentials are **never** included. Export helpers actively reject secret-looking top-level keys.

## What is excluded

- Cloudflare Access configuration / OTP IdP
- Worker secrets (`TEAM_DOMAIN`, `POLICY_AUD`, `FOUNDER_EMAIL`, etc.)
- Auth cookies / JWT assertion headers
- Local `.dev.vars` / wrangler state
- Static SPA assets (redeploy from git)
- Any automated import / restore API (not supported in V1)

## schemaVersion

- Current: **`1.0.0`**
- Bump only when the backup JSON shape changes incompatibly.
- Consumers should refuse unknown major versions rather than guessing.

## Conceptual restore order (manual)

Automated import is **not** supported. If you ever rebuild a D1 from a backup by hand, respect foreign keys:

1. Ensure migrations `0001` → `0003` are applied on an empty (or intentionally wiped) database.
2. Insert **`projects`** first (parent of all nested entities).
3. Insert children in any order among themselves, but after projects:
   - `decisions` (self-FK `supersedes_decision_id` — insert CURRENT parents before superseding children if that column is used)
   - `notes`
   - `project_links`
   - `checkpoints`
   - `tasks`
4. Insert **`activity_events`** last (references `project_id`).
5. Re-verify counts vs backup arrays; spot-check a project Markdown export.

Prefer **export + redeploy + recreate** over ad-hoc SQL unless you know the schema intimately.

## Limitation (V1)

| Capability | Status |
| --- | --- |
| Download full JSON backup (authenticated) | Supported |
| Per-project Markdown export | Supported |
| Automated import / restore API | **Not supported** |
| Destructive wipe-and-reload UI | **Not supported** |

Treat backups as offline insurance and audit snapshots, not a one-click disaster-recovery product.
