import type { LifecycleState, Priority } from "../../src/lib/constants";
import {
  filterOutArchived,
  sqlExcludeArchivedProjects,
} from "../../src/lib/archive";
import { trashExpiresFromDeletedAt } from "../../src/lib/trash";
import type {
  CreateProjectInput,
  ProjectDTO,
  UpdateProjectInput,
} from "../../src/lib/validation";

export type ProjectRow = {
  id: string;
  name: string;
  objective: string;
  short_description: string;
  lifecycle_state: LifecycleState;
  priority: Priority;
  current_state: string;
  blocker: string;
  needs_attention: number;
  next_action: string;
  category: string | null;
  created_at: string;
  updated_at: string;
  paused_at: string | null;
  closed_at: string | null;
  icon_object_key: string | null;
  pinned: number;
  cover_object_key: string | null;
  deleted_at: string | null;
  trash_expires_at: string | null;
};

export function rowToProject(row: ProjectRow): ProjectDTO {
  return {
    id: row.id,
    name: row.name,
    objective: row.objective,
    short_description: row.short_description,
    lifecycle_state: row.lifecycle_state,
    priority: row.priority,
    current_state: row.current_state,
    blocker: row.blocker,
    needs_attention: row.needs_attention === 1,
    next_action: row.next_action,
    category: row.category,
    created_at: row.created_at,
    updated_at: row.updated_at,
    paused_at: row.paused_at,
    closed_at: row.closed_at,
    icon_object_key: row.icon_object_key ?? null,
    pinned: (row.pinned ?? 0) === 1,
    cover_object_key: row.cover_object_key ?? null,
    deleted_at: row.deleted_at ?? null,
    trash_expires_at: row.trash_expires_at ?? null,
  };
}

export function generateProjectId(): string {
  return crypto.randomUUID();
}

export function nowIso(): string {
  return new Date().toISOString();
}

/** Apply paused_at / closed_at rules when lifecycle changes. */
export function lifecycleTimestamps(
  next: LifecycleState,
  prev: LifecycleState | null,
  now: string,
  existingPausedAt: string | null,
  existingClosedAt: string | null,
): { paused_at: string | null; closed_at: string | null } {
  let paused_at = existingPausedAt;
  let closed_at = existingClosedAt;

  if (next === "PAUSED") {
    if (prev !== "PAUSED") paused_at = now;
  } else {
    paused_at = null;
  }

  if (next === "CLOSED") {
    if (prev !== "CLOSED") closed_at = now;
  } else {
    closed_at = null;
  }

  return { paused_at, closed_at };
}

export async function listProjects(
  db: D1Database,
  opts?: { includeArchive?: boolean },
): Promise<ProjectDTO[]> {
  const includeArchive = opts?.includeArchive ?? false;
  const archiveClause = includeArchive
    ? ""
    : sqlExcludeArchivedProjects("projects");
  const softClause = "(projects.deleted_at IS NULL)";
  const where = archiveClause
    ? ` WHERE ${softClause} AND ${archiveClause}`
    : ` WHERE ${softClause}`;
  const { results } = await db
    .prepare(
      `SELECT * FROM projects${where}
       ORDER BY
         pinned DESC,
         CASE priority WHEN 'HIGH' THEN 0 WHEN 'NORMAL' THEN 1 ELSE 2 END,
         needs_attention DESC,
         updated_at DESC`,
    )
    .all<ProjectRow>();
  const projects = (results ?? []).map(rowToProject);
  // Secondary name-heuristic safety net (category may not be set yet).
  return filterOutArchived(projects, includeArchive);
}

export async function getProject(
  db: D1Database,
  id: string,
): Promise<ProjectDTO | null> {
  const row = await db
    .prepare(`SELECT * FROM projects WHERE id = ?`)
    .bind(id)
    .first<ProjectRow>();
  return row ? rowToProject(row) : null;
}

export async function createProject(
  db: D1Database,
  input: CreateProjectInput,
): Promise<ProjectDTO> {
  const id = generateProjectId();
  const now = nowIso();
  const { paused_at, closed_at } = lifecycleTimestamps(
    input.lifecycle_state,
    null,
    now,
    null,
    null,
  );

  await db
    .prepare(
      `INSERT INTO projects (
        id, name, objective, short_description, lifecycle_state, priority,
        current_state, blocker, needs_attention, next_action, category,
        created_at, updated_at, paused_at, closed_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      input.name,
      input.objective,
      input.short_description,
      input.lifecycle_state,
      input.priority,
      input.current_state,
      input.blocker,
      input.needs_attention ? 1 : 0,
      input.next_action,
      input.category,
      now,
      now,
      paused_at,
      closed_at,
    )
    .run();

  const created = await getProject(db, id);
  if (!created) throw new Error("Failed to read created project");
  return created;
}

export async function updateProject(
  db: D1Database,
  id: string,
  input: UpdateProjectInput,
): Promise<ProjectDTO | null> {
  const existing = await db
    .prepare(`SELECT * FROM projects WHERE id = ?`)
    .bind(id)
    .first<ProjectRow>();
  if (!existing) return null;

  const now = nowIso();
  const nextLifecycle = input.lifecycle_state ?? existing.lifecycle_state;
  const { paused_at, closed_at } = lifecycleTimestamps(
    nextLifecycle,
    existing.lifecycle_state,
    now,
    existing.paused_at,
    existing.closed_at,
  );

  const name = input.name ?? existing.name;
  const objective = input.objective ?? existing.objective;
  const short_description =
    input.short_description ?? existing.short_description;
  const priority = input.priority ?? existing.priority;
  const current_state = input.current_state ?? existing.current_state;
  const blocker = input.blocker ?? existing.blocker;
  const needs_attention =
    input.needs_attention !== undefined
      ? input.needs_attention
        ? 1
        : 0
      : existing.needs_attention;
  const next_action = input.next_action ?? existing.next_action;
  const category =
    input.category !== undefined ? input.category : existing.category;
  const pinned =
    input.pinned !== undefined
      ? input.pinned
        ? 1
        : 0
      : (existing.pinned ?? 0);

  await db
    .prepare(
      `UPDATE projects SET
        name = ?, objective = ?, short_description = ?, lifecycle_state = ?,
        priority = ?, current_state = ?, blocker = ?, needs_attention = ?,
        next_action = ?, category = ?, pinned = ?, updated_at = ?, paused_at = ?, closed_at = ?
       WHERE id = ?`,
    )
    .bind(
      name,
      objective,
      short_description,
      nextLifecycle,
      priority,
      current_state,
      blocker,
      needs_attention,
      next_action,
      category,
      pinned,
      now,
      paused_at,
      closed_at,
      id,
    )
    .run();

  return getProject(db, id);
}

export async function closeProject(
  db: D1Database,
  id: string,
): Promise<ProjectDTO | { error: string; status: number }> {
  const existing = await db
    .prepare(`SELECT * FROM projects WHERE id = ?`)
    .bind(id)
    .first<ProjectRow>();
  if (!existing) return { error: "Project not found", status: 404 };
  if (existing.lifecycle_state === "CLOSED") {
    return { error: "Project is already closed", status: 400 };
  }

  const now = nowIso();
  const { paused_at, closed_at } = lifecycleTimestamps(
    "CLOSED",
    existing.lifecycle_state,
    now,
    existing.paused_at,
    existing.closed_at,
  );

  await db
    .prepare(
      `UPDATE projects SET
        lifecycle_state = 'CLOSED',
        updated_at = ?,
        paused_at = ?,
        closed_at = ?
       WHERE id = ?`,
    )
    .bind(now, paused_at, closed_at, id)
    .run();

  const project = await getProject(db, id);
  if (!project) throw new Error("Failed to read closed project");
  return project;
}

export async function reopenProject(
  db: D1Database,
  id: string,
  lifecycle_state: "ACTIVE" | "PLANNING",
): Promise<ProjectDTO | { error: string; status: number }> {
  const existing = await db
    .prepare(`SELECT * FROM projects WHERE id = ?`)
    .bind(id)
    .first<ProjectRow>();
  if (!existing) return { error: "Project not found", status: 404 };
  if (existing.lifecycle_state !== "CLOSED") {
    return { error: "Only CLOSED projects can be reopened", status: 400 };
  }

  const now = nowIso();
  const { paused_at, closed_at } = lifecycleTimestamps(
    lifecycle_state,
    existing.lifecycle_state,
    now,
    existing.paused_at,
    existing.closed_at,
  );

  await db
    .prepare(
      `UPDATE projects SET
        lifecycle_state = ?,
        updated_at = ?,
        paused_at = ?,
        closed_at = ?
       WHERE id = ?`,
    )
    .bind(lifecycle_state, now, paused_at, closed_at, id)
    .run();

  const project = await getProject(db, id);
  if (!project) throw new Error("Failed to read reopened project");
  return project;
}


/** Soft-delete project — Archive (CLOSED) ≠ Trash. Does not delete R2. */
export async function softDeleteProject(
  db: D1Database,
  id: string,
): Promise<ProjectDTO | null> {
  const existing = await getProject(db, id);
  if (!existing) {
    const row = await db
      .prepare(`SELECT * FROM projects WHERE id = ?`)
      .bind(id)
      .first<ProjectRow>();
    if (!row) return null;
  }
  const ts = nowIso();
  const expires = trashExpiresFromDeletedAt(ts);
  await db
    .prepare(
      `UPDATE projects SET deleted_at = ?, trash_expires_at = ?, updated_at = ? WHERE id = ?`,
    )
    .bind(ts, expires, ts, id)
    .run();
  const row = await db
    .prepare(`SELECT * FROM projects WHERE id = ?`)
    .bind(id)
    .first<ProjectRow>();
  return row ? rowToProject(row) : null;
}

export async function restoreProject(
  db: D1Database,
  id: string,
): Promise<ProjectDTO | null> {
  const ts = nowIso();
  await db
    .prepare(
      `UPDATE projects SET deleted_at = NULL, trash_expires_at = NULL, updated_at = ? WHERE id = ?`,
    )
    .bind(ts, id)
    .run();
  const row = await db
    .prepare(`SELECT * FROM projects WHERE id = ?`)
    .bind(id)
    .first<ProjectRow>();
  return row ? rowToProject(row) : null;
}

export async function hardDeleteProject(
  db: D1Database,
  id: string,
): Promise<boolean> {
  const res = await db.prepare(`DELETE FROM projects WHERE id = ?`).bind(id).run();
  return (res.meta?.changes ?? 0) > 0;
}

export async function listDeletedProjects(db: D1Database): Promise<ProjectDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM projects WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC LIMIT 200`,
    )
    .all<ProjectRow>();
  return (results ?? []).map(rowToProject);
}
