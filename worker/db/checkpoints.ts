import { pauseResumeTimestamps } from "../../src/lib/domain";
import type {
  CheckpointDTO,
  CreateCheckpointParsed,
  PauseProjectParsed,
  ProjectDTO,
  ResumeItemDTO,
  ResumeProjectInput,
} from "../../src/lib/validation";
import { getProject, rowToProject, type ProjectRow } from "./projects";
import { generateId, nowIso } from "./ids";
import { sqlExcludeArchivedProjects } from "../../src/lib/archive";

export type CheckpointRow = {
  id: string;
  project_id: string;
  summary: string;
  last_verified_state: string;
  current_decision_summary: string;
  unresolved_items: string;
  exact_next_action: string;
  checkpoint_at: string;
  created_at: string;
};

export function rowToCheckpoint(row: CheckpointRow): CheckpointDTO {
  return {
    id: row.id,
    project_id: row.project_id,
    summary: row.summary,
    last_verified_state: row.last_verified_state,
    current_decision_summary: row.current_decision_summary,
    unresolved_items: row.unresolved_items,
    exact_next_action: row.exact_next_action,
    checkpoint_at: row.checkpoint_at,
    created_at: row.created_at,
  };
}

export async function listCheckpoints(
  db: D1Database,
  projectId: string,
): Promise<CheckpointDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM checkpoints
       WHERE project_id = ?
       ORDER BY checkpoint_at DESC, created_at DESC`,
    )
    .bind(projectId)
    .all<CheckpointRow>();
  return (results ?? []).map(rowToCheckpoint);
}

export async function getCheckpoint(
  db: D1Database,
  projectId: string,
  id: string,
): Promise<CheckpointDTO | null> {
  const row = await db
    .prepare(`SELECT * FROM checkpoints WHERE id = ? AND project_id = ?`)
    .bind(id, projectId)
    .first<CheckpointRow>();
  return row ? rowToCheckpoint(row) : null;
}

export async function createCheckpoint(
  db: D1Database,
  projectId: string,
  input: CreateCheckpointParsed,
): Promise<CheckpointDTO> {
  const id = generateId();
  const now = nowIso();
  const checkpointAt = input.checkpoint_at ?? now;
  await db
    .prepare(
      `INSERT INTO checkpoints (
        id, project_id, summary, last_verified_state, current_decision_summary,
        unresolved_items, exact_next_action, checkpoint_at, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      projectId,
      input.summary,
      input.last_verified_state,
      input.current_decision_summary,
      input.unresolved_items,
      input.exact_next_action,
      checkpointAt,
      now,
    )
    .run();
  const created = await getCheckpoint(db, projectId, id);
  if (!created) throw new Error("Failed to read created checkpoint");
  return created;
}

export async function pauseProject(
  db: D1Database,
  projectId: string,
  input: PauseProjectParsed,
): Promise<
  | { project: ProjectDTO; checkpoint: CheckpointDTO }
  | { error: string; status: number }
> {
  const existing = await db
    .prepare(`SELECT * FROM projects WHERE id = ?`)
    .bind(projectId)
    .first<ProjectRow>();
  if (!existing) return { error: "Project not found", status: 404 };

  const checkpoint = await createCheckpoint(db, projectId, input);
  const now = nowIso();
  const { paused_at, closed_at } = pauseResumeTimestamps({
    action: "pause",
    now,
    existingPausedAt: existing.paused_at,
    existingClosedAt: existing.closed_at,
  });

  const nextAction =
    input.sync_next_action && input.exact_next_action
      ? input.exact_next_action
      : existing.next_action;

  await db
    .prepare(
      `UPDATE projects SET
        lifecycle_state = 'PAUSED',
        next_action = ?,
        updated_at = ?,
        paused_at = ?,
        closed_at = ?
       WHERE id = ?`,
    )
    .bind(nextAction, now, paused_at, closed_at, projectId)
    .run();

  const project = await getProject(db, projectId);
  if (!project) throw new Error("Failed to read paused project");
  return { project, checkpoint };
}

export async function resumeProject(
  db: D1Database,
  projectId: string,
  input: ResumeProjectInput,
): Promise<ProjectDTO | { error: string; status: number }> {
  const existing = await db
    .prepare(`SELECT * FROM projects WHERE id = ?`)
    .bind(projectId)
    .first<ProjectRow>();
  if (!existing) return { error: "Project not found", status: 404 };

  const now = nowIso();
  const { paused_at, closed_at } = pauseResumeTimestamps({
    action: "resume",
    now,
    existingPausedAt: existing.paused_at,
    existingClosedAt: existing.closed_at,
  });

  // Do NOT delete checkpoints.
  await db
    .prepare(
      `UPDATE projects SET
        lifecycle_state = ?,
        updated_at = ?,
        paused_at = ?,
        closed_at = ?
       WHERE id = ?`,
    )
    .bind(input.lifecycle_state, now, paused_at, closed_at, projectId)
    .run();

  const project = await getProject(db, projectId);
  if (!project) throw new Error("Failed to read resumed project");
  return project;
}

/**
 * Batch latest checkpoint per project (no N+1).
 * Newest by checkpoint_at, then created_at.
 */
export async function listLatestCheckpointsByProjectIds(
  db: D1Database,
  projectIds: string[],
): Promise<Map<string, CheckpointDTO>> {
  const map = new Map<string, CheckpointDTO>();
  if (projectIds.length === 0) return map;

  const placeholders = projectIds.map(() => "?").join(", ");
  const { results } = await db
    .prepare(
      `SELECT c.* FROM checkpoints c
       INNER JOIN (
         SELECT project_id,
                MAX(checkpoint_at || '|' || created_at) AS max_key
         FROM checkpoints
         WHERE project_id IN (${placeholders})
         GROUP BY project_id
       ) latest
         ON c.project_id = latest.project_id
        AND (c.checkpoint_at || '|' || c.created_at) = latest.max_key`,
    )
    .bind(...projectIds)
    .all<CheckpointRow>();

  for (const row of results ?? []) {
    map.set(row.project_id, rowToCheckpoint(row));
  }
  return map;
}

export async function listResumeItems(
  db: D1Database,
  opts?: { includeArchive?: boolean },
): Promise<ResumeItemDTO[]> {
  const includeArchive = opts?.includeArchive ?? false;
  const archiveClause = includeArchive
    ? ""
    : ` AND ${sqlExcludeArchivedProjects("projects")}`;
  const { results: projects } = await db
    .prepare(
      `SELECT * FROM projects
       WHERE lifecycle_state = 'PAUSED'${archiveClause}
       ORDER BY paused_at DESC, updated_at DESC`,
    )
    .all<ProjectRow>();

  const rows = projects ?? [];
  const latest = await listLatestCheckpointsByProjectIds(
    db,
    rows.map((r) => r.id),
  );

  return rows.map((row) => ({
    project: rowToProject(row),
    latest_checkpoint: latest.get(row.id) ?? null,
  }));
}
