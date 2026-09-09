import type {
  ActivityEventDTO,
  ActivityEventType,
  PlannedActivityEvent,
} from "../../src/lib/activity";
import { sqlExcludeArchivedProjects } from "../../src/lib/archive";
import { generateId, nowIso } from "./ids";

export type ActivityRow = {
  id: string;
  project_id: string | null;
  event_type: string;
  summary: string;
  metadata_json: string | null;
  created_at: string;
  project_name?: string | null;
};

export function rowToActivity(row: ActivityRow): ActivityEventDTO {
  return {
    id: row.id,
    project_id: row.project_id,
    event_type: row.event_type,
    summary: row.summary,
    metadata_json: row.metadata_json,
    created_at: row.created_at,
    project_name: row.project_name ?? null,
  };
}

export async function insertActivityEvent(
  db: D1Database,
  args: {
    projectId: string | null;
    eventType: ActivityEventType | string;
    summary: string;
    metadata?: Record<string, unknown> | null;
    createdAt?: string;
  },
): Promise<ActivityEventDTO> {
  const id = generateId();
  const createdAt = args.createdAt ?? nowIso();
  const metadataJson =
    args.metadata == null ? null : JSON.stringify(args.metadata);

  await db
    .prepare(
      `INSERT INTO activity_events (id, project_id, event_type, summary, metadata_json, created_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      args.projectId,
      args.eventType,
      args.summary,
      metadataJson,
      createdAt,
    )
    .run();

  return {
    id,
    project_id: args.projectId,
    event_type: args.eventType,
    summary: args.summary,
    metadata_json: metadataJson,
    created_at: createdAt,
  };
}

/** Insert one or more planned events after a successful mutation. */
export async function logActivityEvents(
  db: D1Database,
  projectId: string | null,
  events: PlannedActivityEvent[],
): Promise<void> {
  for (const event of events) {
    await insertActivityEvent(db, {
      projectId,
      eventType: event.event_type,
      summary: event.summary,
      metadata: event.metadata ?? null,
    });
  }
}

export async function listActivityEvents(
  db: D1Database,
  opts: { limit?: number; projectId?: string; includeArchive?: boolean } = {},
): Promise<ActivityEventDTO[]> {
  const limit = Math.min(Math.max(opts.limit ?? 25, 1), 100);
  const includeArchive = opts.includeArchive ?? false;
  if (opts.projectId) {
    const { results } = await db
      .prepare(
        `SELECT a.*, p.name AS project_name
         FROM activity_events a
         LEFT JOIN projects p ON p.id = a.project_id
         WHERE a.project_id = ?
         ORDER BY a.created_at DESC
         LIMIT ?`,
      )
      .bind(opts.projectId, limit)
      .all<ActivityRow>();
    return (results ?? []).map(rowToActivity);
  }

  const archiveClause = includeArchive
    ? ""
    : ` WHERE (a.project_id IS NULL OR (${sqlExcludeArchivedProjects("p")}))`;
  const { results } = await db
    .prepare(
      `SELECT a.*, p.name AS project_name
       FROM activity_events a
       LEFT JOIN projects p ON p.id = a.project_id
       ${archiveClause}
       ORDER BY a.created_at DESC
       LIMIT ?`,
    )
    .bind(limit)
    .all<ActivityRow>();
  return (results ?? []).map(rowToActivity);
}

export async function listAllActivityEvents(
  db: D1Database,
): Promise<ActivityEventDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM activity_events ORDER BY created_at ASC`,
    )
    .all<ActivityRow>();
  return (results ?? []).map(rowToActivity);
}
