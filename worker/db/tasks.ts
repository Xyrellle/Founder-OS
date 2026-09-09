import { applyTaskStatusTransition } from "../../src/lib/domain";
import type {
  CreateTaskParsed,
  TaskDTO,
  UpdateTaskInput,
} from "../../src/lib/validation";
import type { TaskStatus } from "../../src/lib/constants";
import { getProject } from "./projects";
import { generateId, nowIso } from "./ids";

export type TaskRow = {
  id: string;
  project_id: string;
  title: string;
  status: TaskStatus;
  position: number;
  created_at: string;
  completed_at: string | null;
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
  };
}

export async function listTasks(
  db: D1Database,
  projectId: string,
): Promise<TaskDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM tasks
       WHERE project_id = ?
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
