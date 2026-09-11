import type {
  CreateGlobalNoteParsed,
  GlobalNoteDTO,
  UpdateGlobalNoteParsed,
} from "../../src/lib/validation";
import { generateId, nowIso } from "./ids";

export type GlobalNoteRow = {
  id: string;
  title: string;
  body: string;
  tag: string | null;
  kind: "NOTE" | "IDEA";
  pinned: number;
  archived: number;
  project_id: string | null;
  created_at: string;
  updated_at: string;
};

export function rowToGlobalNote(row: GlobalNoteRow): GlobalNoteDTO {
  return {
    id: row.id,
    title: row.title ?? "",
    body: row.body ?? "",
    tag: row.tag ?? null,
    kind: row.kind,
    pinned: row.pinned === 1,
    archived: row.archived === 1,
    project_id: row.project_id ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function listGlobalNotes(
  db: D1Database,
  opts?: {
    includeArchived?: boolean;
    archivedOnly?: boolean;
    limit?: number;
  },
): Promise<GlobalNoteDTO[]> {
  const archivedOnly = opts?.archivedOnly ?? false;
  const includeArchived = opts?.includeArchived ?? false;
  const limit = Math.min(Math.max(opts?.limit ?? 200, 1), 500);
  let where = "";
  if (archivedOnly) where = " WHERE archived = 1";
  else if (!includeArchived) where = " WHERE archived = 0";
  const order = archivedOnly
    ? "ORDER BY updated_at DESC"
    : "ORDER BY pinned DESC, updated_at DESC";
  const { results } = await db
    .prepare(
      `SELECT * FROM global_notes${where}
       ${order}
       LIMIT ?`,
    )
    .bind(limit)
    .all<GlobalNoteRow>();
  return (results ?? []).map(rowToGlobalNote);
}

export async function getGlobalNote(
  db: D1Database,
  id: string,
): Promise<GlobalNoteDTO | null> {
  const row = await db
    .prepare(`SELECT * FROM global_notes WHERE id = ?`)
    .bind(id)
    .first<GlobalNoteRow>();
  return row ? rowToGlobalNote(row) : null;
}

export async function createGlobalNote(
  db: D1Database,
  input: CreateGlobalNoteParsed,
): Promise<GlobalNoteDTO> {
  const id = generateId();
  const ts = nowIso();
  await db
    .prepare(
      `INSERT INTO global_notes (
        id, title, body, tag, kind, pinned, archived, project_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    )
    .bind(
      id,
      input.title,
      input.body,
      input.tag,
      input.kind,
      input.pinned ? 1 : 0,
      input.project_id,
      ts,
      ts,
    )
    .run();
  const created = await getGlobalNote(db, id);
  if (!created) throw new Error("Failed to read created note");
  return created;
}

export async function updateGlobalNote(
  db: D1Database,
  id: string,
  input: UpdateGlobalNoteParsed,
): Promise<GlobalNoteDTO | null> {
  const existing = await db
    .prepare(`SELECT * FROM global_notes WHERE id = ?`)
    .bind(id)
    .first<GlobalNoteRow>();
  if (!existing) return null;
  const ts = nowIso();
  const title = input.title !== undefined ? input.title : existing.title;
  const body = input.body !== undefined ? input.body : existing.body;
  const tag = input.tag !== undefined ? input.tag : existing.tag;
  const kind = input.kind ?? existing.kind;
  const pinned =
    input.pinned !== undefined ? (input.pinned ? 1 : 0) : existing.pinned;
  const archived =
    input.archived !== undefined
      ? input.archived
        ? 1
        : 0
      : existing.archived;
  const project_id =
    input.project_id !== undefined ? input.project_id : existing.project_id;

  await db
    .prepare(
      `UPDATE global_notes SET
        title = ?, body = ?, tag = ?, kind = ?, pinned = ?, archived = ?,
        project_id = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(title, body, tag, kind, pinned, archived, project_id, ts, id)
    .run();
  return getGlobalNote(db, id);
}

export async function deleteGlobalNote(
  db: D1Database,
  id: string,
): Promise<boolean> {
  const res = await db
    .prepare(`DELETE FROM global_notes WHERE id = ?`)
    .bind(id)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}
