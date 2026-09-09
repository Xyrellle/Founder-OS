import { sqlExcludeArchivedProjects } from "../../src/lib/archive";
import type {
  CreateNoteParsed,
  NoteDTO,
  UpdateNoteInput,
} from "../../src/lib/validation";
import type { NoteKind } from "../../src/lib/constants";
import { generateId, nowIso } from "./ids";

export type NoteRow = {
  id: string;
  project_id: string;
  title: string | null;
  body: string;
  kind: NoteKind;
  created_at: string;
  updated_at: string;
};

export function rowToNote(row: NoteRow): NoteDTO {
  return {
    id: row.id,
    project_id: row.project_id,
    title: row.title,
    body: row.body,
    kind: row.kind,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function listNotes(
  db: D1Database,
  projectId: string,
): Promise<NoteDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM notes WHERE project_id = ? ORDER BY updated_at DESC`,
    )
    .bind(projectId)
    .all<NoteRow>();
  return (results ?? []).map(rowToNote);
}

export async function getNote(
  db: D1Database,
  projectId: string,
  id: string,
): Promise<NoteDTO | null> {
  const row = await db
    .prepare(`SELECT * FROM notes WHERE id = ? AND project_id = ?`)
    .bind(id, projectId)
    .first<NoteRow>();
  return row ? rowToNote(row) : null;
}

export async function createNote(
  db: D1Database,
  projectId: string,
  input: CreateNoteParsed,
): Promise<NoteDTO> {
  const id = generateId();
  const now = nowIso();
  await db
    .prepare(
      `INSERT INTO notes (id, project_id, title, body, kind, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(id, projectId, input.title, input.body, input.kind, now, now)
    .run();
  const created = await getNote(db, projectId, id);
  if (!created) throw new Error("Failed to read created note");
  return created;
}

export async function updateNote(
  db: D1Database,
  projectId: string,
  id: string,
  input: UpdateNoteInput,
): Promise<NoteDTO | null> {
  const existing = await db
    .prepare(`SELECT * FROM notes WHERE id = ? AND project_id = ?`)
    .bind(id, projectId)
    .first<NoteRow>();
  if (!existing) return null;

  const now = nowIso();
  const title = input.title !== undefined ? input.title : existing.title;
  const body = input.body ?? existing.body;
  const kind = input.kind ?? existing.kind;

  await db
    .prepare(
      `UPDATE notes SET title = ?, body = ?, kind = ?, updated_at = ?
       WHERE id = ? AND project_id = ?`,
    )
    .bind(title, body, kind, now, id, projectId)
    .run();

  return getNote(db, projectId, id);
}

export type NoteWithProject = NoteDTO & {
  project_name: string;
};

/** List notes across projects with project name — existing tables only. */
export async function listNotesAcrossProjects(
  db: D1Database,
  limit = 200,
  opts?: { includeArchive?: boolean },
): Promise<NoteWithProject[]> {
  const capped = Math.min(Math.max(1, Math.floor(limit)), 500);
  const includeArchive = opts?.includeArchive ?? false;
  const where = includeArchive
    ? ""
    : ` WHERE ${sqlExcludeArchivedProjects("p")}`;
  const { results } = await db
    .prepare(
      `SELECT n.*, p.name AS project_name
       FROM notes n
       JOIN projects p ON p.id = n.project_id
       ${where}
       ORDER BY n.updated_at DESC
       LIMIT ?`,
    )
    .bind(capped)
    .all<NoteRow & { project_name: string }>();
  return (results ?? []).map((row) => ({
    ...rowToNote(row),
    project_name: row.project_name,
  }));
}
