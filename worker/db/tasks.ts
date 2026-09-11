import { sqlExcludeArchivedProjects } from "../../src/lib/archive";
import { applyTaskStatusTransition } from "../../src/lib/domain";
import type {
  CreateTaskParsed,
  TaskDTO,
  UpdateTaskInput,
} from "../../src/lib/validation";
import type { TaskStatus } from "../../src/lib/constants";
import { getProject } from "./projects";
import { trashExpiresFromDeletedAt } from "../../src/lib/trash";
import { generateId, nowIso } from "./ids";

export type TaskRow = {
  id: string;
  project_id: string;
  title: string;
  status: TaskStatus;
  position: number;
  created_at: string;
  completed_at: string | null;
  deleted_at: string | null;
  trash_expires_at: string | null;
};

export function rowToTask(row: TaskRow): TaskDTO {
  return {
    id: row.id,
    project_id: row.project_id,
    title: row.title,
    status: row.status,
    position: row.position,
    created_at: row.created_at,
    completed_at: row.completed_at,
    deleted_at: row.deleted_at ?? null,
    trash_expires_at: row.trash_expires_at ?? null,
  };
}

export async function listTasks(
  db: D1Database,
  projectId: string,
): Promise<TaskDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM tasks
       WHERE project_id = ? AND deleted_at IS NULL
       ORDER BY
         CASE status WHEN 'OPEN' THEN 0 ELSE 1 END,
         position ASC,
         created_at ASC`,
    )
    .bind(projectId)
    .all<TaskRow>();
  return (results ?? []).map(rowToTask);
}

export async function getTask(
  db: D1Database,
  projectId: string,
  id: string,
): Promise<TaskDTO | null> {
  const row = await db
    .prepare(`SELECT * FROM tasks WHERE id = ? AND project_id = ?`)
    .bind(id, projectId)
    .first<TaskRow>();
  return row ? rowToTask(row) : null;
}

async function nextPosition(
  db: D1Database,
  projectId: string,
): Promise<number> {
  const row = await db
    .prepare(
      `SELECT COALESCE(MAX(position), -1) AS max_pos FROM tasks WHERE project_id = ?`,
    )
    .bind(projectId)
    .first<{ max_pos: number }>();
  return (row?.max_pos ?? -1) + 1;
}

export async function createTask(
  db: D1Database,
  projectId: string,
  input: CreateTaskParsed,
): Promise<TaskDTO> {
  const id = generateId();
  const now = nowIso();
  const position =
    input.position !== undefined
      ? input.position
      : await nextPosition(db, projectId);
  const transition = applyTaskStatusTransition({
    currentStatus: "OPEN",
    nextStatus: input.status,
    now,
    existingCompletedAt: null,
  });

  await db
    .prepare(
      `INSERT INTO tasks (id, project_id, title, status, position, created_at, completed_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      projectId,
      input.title,
      transition.status,
      position,
      now,
      transition.completed_at,
    )
    .run();

  const created = await getTask(db, projectId, id);
  if (!created) throw new Error("Failed to read created task");
  return created;
}

export async function updateTask(
  db: D1Database,
  projectId: string,
  id: string,
  input: UpdateTaskInput,
): Promise<TaskDTO | null> {
  const existing = await db
    .prepare(`SELECT * FROM tasks WHERE id = ? AND project_id = ?`)
    .bind(id, projectId)
    .first<TaskRow>();
  if (!existing) return null;

  const now = nowIso();
  const title = input.title ?? existing.title;
  const position = input.position ?? existing.position;
  const nextStatus = input.status ?? existing.status;
  const transition = applyTaskStatusTransition({
    currentStatus: existing.status,
    nextStatus,
    now,
    existingCompletedAt: existing.completed_at,
  });

  await db
    .prepare(
      `UPDATE tasks SET title = ?, status = ?, position = ?, completed_at = ?
       WHERE id = ? AND project_id = ?`,
    )
    .bind(
      title,
      transition.status,
      position,
      transition.completed_at,
      id,
      projectId,
    )
    .run();

  return getTask(db, projectId, id);
}

export async function promoteTaskToNextAction(
  db: D1Database,
  projectId: string,
  taskId: string,
): Promise<
  | { task: TaskDTO; project: NonNullable<Awaited<ReturnType<typeof getProject>>> }
  | { error: string; status: number }
> {
  const task = await getTask(db, projectId, taskId);
  if (!task) return { error: "Task not found", status: 404 };

  const now = nowIso();
  await db
    .prepare(
      `UPDATE projects SET next_action = ?, updated_at = ? WHERE id = ?`,
    )
    .bind(task.title, now, projectId)
    .run();

  const project = await getProject(db, projectId);
  if (!project) return { error: "Project not found", status: 404 };
  return { task, project };
}

export type TaskWithProject = TaskDTO & {
  project_name: string;
};

/** Count OPEN tasks across all projects (no schema change). */
export async function countOpenTasks(
  db: D1Database,
  opts?: { includeArchive?: boolean },
): Promise<number> {
  const includeArchive = opts?.includeArchive ?? false;
  const archiveClause = includeArchive
    ? ""
    : ` AND EXISTS (
         SELECT 1 FROM projects p
         WHERE p.id = tasks.project_id AND p.deleted_at IS NULL AND ${sqlExcludeArchivedProjects("p")}
       )`;
  const row = await db
    .prepare(
      `SELECT COUNT(*) AS n FROM tasks WHERE status = 'OPEN' AND deleted_at IS NULL${archiveClause}`,
    )
    .first<{ n: number }>();
  return Number(row?.n ?? 0);
}

/** Cheap OPEN task counts keyed by project_id (single GROUP BY). */
export async function countOpenTasksByProject(
  db: D1Database,
  opts?: { includeArchive?: boolean },
): Promise<Map<string, number>> {
  const includeArchive = opts?.includeArchive ?? false;
  const archiveClause = includeArchive
    ? ""
    : ` AND EXISTS (
         SELECT 1 FROM projects p
         WHERE p.id = tasks.project_id AND p.deleted_at IS NULL AND ${sqlExcludeArchivedProjects("p")}
       )`;
  const { results } = await db
    .prepare(
      `SELECT project_id, COUNT(*) AS n
       FROM tasks
       WHERE status = 'OPEN' AND deleted_at IS NULL${archiveClause}
       GROUP BY project_id`,
    )
    .all<{ project_id: string; n: number }>();
  const map = new Map<string, number>();
  for (const row of results ?? []) {
    map.set(row.project_id, Number(row.n ?? 0));
  }
  return map;
}

/**
 * List OPEN tasks across projects with project name.
 * Additive aggregate over existing tables only.
 */
export async function listOpenTasksAcrossProjects(
  db: D1Database,
  limit = 100,
  opts?: { includeArchive?: boolean },
): Promise<TaskWithProject[]> {
  const capped = Math.min(Math.max(1, Math.floor(limit)), 200);
  const includeArchive = opts?.includeArchive ?? false;
  const archiveClause = includeArchive
    ? ""
    : ` AND ${sqlExcludeArchivedProjects("p")}`;
  const { results } = await db
    .prepare(
      `SELECT t.*, p.name AS project_name
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       WHERE t.status = 'OPEN' AND t.deleted_at IS NULL AND p.deleted_at IS NULL${archiveClause}
       ORDER BY t.created_at DESC
       LIMIT ?`,
    )
    .bind(capped)
    .all<TaskRow & { project_name: string }>();
  return (results ?? []).map((row) => ({
    ...rowToTask(row),
    project_name: row.project_name,
  }));
}

/** All tasks (any status) with project name — for first-class Tasks page. */
export async function listTasksAcrossProjects(
  db: D1Database,
  args?: { status?: TaskStatus; limit?: number; includeArchive?: boolean },
): Promise<TaskWithProject[]> {
  const capped = Math.min(Math.max(1, Math.floor(args?.limit ?? 200)), 500);
  const status = args?.status;
  const includeArchive = args?.includeArchive ?? false;
  const archiveClause = includeArchive
    ? ""
    : ` AND ${sqlExcludeArchivedProjects("p")}`;
  if (status) {
    const { results } = await db
      .prepare(
        `SELECT t.*, p.name AS project_name
         FROM tasks t
         JOIN projects p ON p.id = t.project_id
         WHERE t.status = ? AND t.deleted_at IS NULL AND p.deleted_at IS NULL${archiveClause}
         ORDER BY
           CASE t.status WHEN 'OPEN' THEN 0 ELSE 1 END,
           t.created_at DESC
         LIMIT ?`,
      )
      .bind(status, capped)
      .all<TaskRow & { project_name: string }>();
    return (results ?? []).map((row) => ({
      ...rowToTask(row),
      project_name: row.project_name,
    }));
  }
  const where = includeArchive
    ? ` WHERE t.deleted_at IS NULL AND p.deleted_at IS NULL`
    : ` WHERE t.deleted_at IS NULL AND p.deleted_at IS NULL AND ${sqlExcludeArchivedProjects("p")}`;
  const { results } = await db
    .prepare(
      `SELECT t.*, p.name AS project_name
       FROM tasks t
       JOIN projects p ON p.id = t.project_id
       ${where}
       ORDER BY
         CASE t.status WHEN 'OPEN' THEN 0 ELSE 1 END,
         t.position ASC,
         t.created_at DESC
       LIMIT ?`,
    )
    .bind(capped)
    .all<TaskRow & { project_name: string }>();
  return (results ?? []).map((row) => ({
    ...rowToTask(row),
    project_name: row.project_name,
  }));
}

export async function softDeleteTask(
  db: D1Database,
  projectId: string,
  id: string,
): Promise<TaskDTO | null> {
  const existing = await db
    .prepare(`SELECT * FROM tasks WHERE id = ? AND project_id = ?`)
    .bind(id, projectId)
    .first<TaskRow>();
  if (!existing) return null;
  const ts = nowIso();
  const expires = trashExpiresFromDeletedAt(ts);
  await db
    .prepare(
      `UPDATE tasks SET deleted_at = ?, trash_expires_at = ? WHERE id = ? AND project_id = ?`,
    )
    .bind(ts, expires, id, projectId)
    .run();
  const row = await db
    .prepare(`SELECT * FROM tasks WHERE id = ? AND project_id = ?`)
    .bind(id, projectId)
    .first<TaskRow>();
  return row ? rowToTask(row) : null;
}

export async function restoreTask(
  db: D1Database,
  projectId: string,
  id: string,
): Promise<TaskDTO | null> {
  await db
    .prepare(
      `UPDATE tasks SET deleted_at = NULL, trash_expires_at = NULL WHERE id = ? AND project_id = ?`,
    )
    .bind(id, projectId)
    .run();
  const row = await db
    .prepare(`SELECT * FROM tasks WHERE id = ? AND project_id = ?`)
    .bind(id, projectId)
    .first<TaskRow>();
  return row ? rowToTask(row) : null;
}

export async function hardDeleteTask(
  db: D1Database,
  projectId: string,
  id: string,
): Promise<boolean> {
  const res = await db
    .prepare(`DELETE FROM tasks WHERE id = ? AND project_id = ?`)
    .bind(id, projectId)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}

export async function listDeletedTasks(db: D1Database): Promise<TaskDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM tasks WHERE deleted_at IS NOT NULL ORDER BY deleted_at DESC LIMIT 200`,
    )
    .all<TaskRow>();
  return (results ?? []).map(rowToTask);
}
