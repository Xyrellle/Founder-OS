import type {
  CreateNoteLabelParsed,
  NoteLabelDTO,
  UpdateNoteLabelParsed,
} from "../../src/lib/validation";
import { generateId, nowIso } from "./ids";

export type NoteLabelRow = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

export function rowToNoteLabel(row: NoteLabelRow): NoteLabelDTO {
  return {
    id: row.id,
    name: row.name,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

export async function listNoteLabels(db: D1Database): Promise<NoteLabelDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM note_labels ORDER BY name COLLATE NOCASE ASC`,
    )
    .all<NoteLabelRow>();
  return (results ?? []).map(rowToNoteLabel);
}

export async function getNoteLabel(
  db: D1Database,
  id: string,
): Promise<NoteLabelDTO | null> {
  const row = await db
    .prepare(`SELECT * FROM note_labels WHERE id = ?`)
    .bind(id)
    .first<NoteLabelRow>();
  return row ? rowToNoteLabel(row) : null;
}

export async function createNoteLabel(
  db: D1Database,
  input: CreateNoteLabelParsed,
): Promise<NoteLabelDTO> {
  const id = generateId();
  const ts = nowIso();
  await db
    .prepare(
      `INSERT INTO note_labels (id, name, created_at, updated_at)
       VALUES (?, ?, ?, ?)`,
    )
    .bind(id, input.name, ts, ts)
    .run();
  const created = await getNoteLabel(db, id);
  if (!created) throw new Error("Failed to read created label");
  return created;
}

export async function updateNoteLabel(
  db: D1Database,
  id: string,
  input: UpdateNoteLabelParsed,
): Promise<NoteLabelDTO | null> {
  const existing = await getNoteLabel(db, id);
  if (!existing) return null;
  const ts = nowIso();
  await db
    .prepare(
      `UPDATE note_labels SET name = ?, updated_at = ? WHERE id = ?`,
    )
    .bind(input.name, ts, id)
    .run();
  return getNoteLabel(db, id);
}

/**
 * Delete a label and its join relationships only — never deletes notes.
 */
export async function deleteNoteLabel(
  db: D1Database,
  id: string,
): Promise<boolean> {
  await db
    .prepare(`DELETE FROM global_note_labels WHERE label_id = ?`)
    .bind(id)
    .run();
  const res = await db
    .prepare(`DELETE FROM note_labels WHERE id = ?`)
    .bind(id)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}

export async function labelsForNote(
  db: D1Database,
  noteId: string,
): Promise<NoteLabelDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT l.* FROM note_labels l
       INNER JOIN global_note_labels j ON j.label_id = l.id
       WHERE j.note_id = ?
       ORDER BY l.name COLLATE NOCASE ASC`,
    )
    .bind(noteId)
    .all<NoteLabelRow>();
  return (results ?? []).map(rowToNoteLabel);
}

export async function labelsForNotes(
  db: D1Database,
  noteIds: string[],
): Promise<Map<string, NoteLabelDTO[]>> {
  const map = new Map<string, NoteLabelDTO[]>();
  for (const id of noteIds) map.set(id, []);
  if (noteIds.length === 0) return map;

  const placeholders = noteIds.map(() => "?").join(", ");
  const { results } = await db
    .prepare(
      `SELECT j.note_id AS note_id, l.id AS id, l.name AS name,
              l.created_at AS created_at, l.updated_at AS updated_at
       FROM global_note_labels j
       INNER JOIN note_labels l ON l.id = j.label_id
       WHERE j.note_id IN (${placeholders})
       ORDER BY l.name COLLATE NOCASE ASC`,
    )
    .bind(...noteIds)
    .all<NoteLabelRow & { note_id: string }>();

  for (const row of results ?? []) {
    const list = map.get(row.note_id) ?? [];
    list.push(rowToNoteLabel(row));
    map.set(row.note_id, list);
  }
  return map;
}

export async function setNoteLabels(
  db: D1Database,
  noteId: string,
  labelIds: string[],
): Promise<NoteLabelDTO[]> {
  const unique = [...new Set(labelIds)];
  await db
    .prepare(`DELETE FROM global_note_labels WHERE note_id = ?`)
    .bind(noteId)
    .run();
  const ts = nowIso();
  for (const labelId of unique) {
    const exists = await getNoteLabel(db, labelId);
    if (!exists) continue;
    await db
      .prepare(
        `INSERT OR IGNORE INTO global_note_labels (note_id, label_id, created_at)
         VALUES (?, ?, ?)`,
      )
      .bind(noteId, labelId, ts)
      .run();
  }
  return labelsForNote(db, noteId);
}
