import {
  normalizeNoteHex,
  parseNoteAppearance,
} from "../../src/lib/noteAppearance";
import { trashExpiresFromDeletedAt } from "../../src/lib/trash";
import type {
  CreateGlobalNoteParsed,
  GlobalNoteDTO,
  NoteLabelDTO,
  UpdateGlobalNoteParsed,
} from "../../src/lib/validation";
import { generateId, nowIso } from "./ids";
import { labelsForNote, labelsForNotes, setNoteLabels } from "./noteLabels";

export type GlobalNoteRow = {
  id: string;
  title: string;
  body: string;
  tag: string | null;
  kind: "NOTE" | "IDEA";
  pinned: number;
  archived: number;
  project_id: string | null;
  cover_object_key: string | null;
  appearance: string | null;
  appearance_custom_color: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  trash_expires_at: string | null;
};

export function rowToGlobalNote(
  row: GlobalNoteRow,
  labels: NoteLabelDTO[] = [],
): GlobalNoteDTO {
  return {
    id: row.id,
    title: row.title ?? "",
    body: row.body ?? "",
    tag: row.tag ?? null,
    kind: row.kind,
    pinned: row.pinned === 1,
    archived: row.archived === 1,
    project_id: row.project_id ?? null,
    cover_object_key: row.cover_object_key ?? null,
    appearance: parseNoteAppearance(row.appearance),
    appearance_custom_color: row.appearance_custom_color ?? null,
    labels,
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at ?? null,
    trash_expires_at: row.trash_expires_at ?? null,
  };
}

export async function listGlobalNotes(
  db: D1Database,
  opts?: {
    includeArchived?: boolean;
    archivedOnly?: boolean;
    includeDeleted?: boolean;
    deletedOnly?: boolean;
    limit?: number;
    labelId?: string | null;
  },
): Promise<GlobalNoteDTO[]> {
  const archivedOnly = opts?.archivedOnly ?? false;
  const includeArchived = opts?.includeArchived ?? false;
  const deletedOnly = opts?.deletedOnly ?? false;
  const includeDeleted = opts?.includeDeleted ?? false;
  const limit = Math.min(Math.max(opts?.limit ?? 200, 1), 500);
  const labelId = opts?.labelId ?? null;

  const whereParts: string[] = [];
  const binds: unknown[] = [];
  if (deletedOnly) {
    whereParts.push("n.deleted_at IS NOT NULL");
  } else if (!includeDeleted) {
    whereParts.push("n.deleted_at IS NULL");
  }
  if (!deletedOnly) {
    if (archivedOnly) whereParts.push("n.archived = 1");
    else if (!includeArchived) whereParts.push("n.archived = 0");
  }
  if (labelId) {
    whereParts.push(
      `EXISTS (
        SELECT 1 FROM global_note_labels j
        WHERE j.note_id = n.id AND j.label_id = ?
      )`,
    );
    binds.push(labelId);
  }
  const where = whereParts.length ? ` WHERE ${whereParts.join(" AND ")}` : "";
  const order = deletedOnly
    ? "ORDER BY n.deleted_at DESC"
    : archivedOnly
      ? "ORDER BY n.updated_at DESC"
      : "ORDER BY n.pinned DESC, n.updated_at DESC";

  const { results } = await db
    .prepare(
      `SELECT n.* FROM global_notes n${where}
       ${order}
       LIMIT ?`,
    )
    .bind(...binds, limit)
    .all<GlobalNoteRow>();

  const rows = results ?? [];
  const labelMap = await labelsForNotes(
    db,
    rows.map((r) => r.id),
  );
  return rows.map((row) => rowToGlobalNote(row, labelMap.get(row.id) ?? []));
}

export async function getGlobalNote(
  db: D1Database,
  id: string,
): Promise<GlobalNoteDTO | null> {
  const row = await db
    .prepare(`SELECT * FROM global_notes WHERE id = ?`)
    .bind(id)
    .first<GlobalNoteRow>();
  if (!row) return null;
  const labels = await labelsForNote(db, id);
  return rowToGlobalNote(row, labels);
}

export async function createGlobalNote(
  db: D1Database,
  input: CreateGlobalNoteParsed,
): Promise<GlobalNoteDTO> {
  const id = generateId();
  const ts = nowIso();
  const appearance = parseNoteAppearance(input.appearance);
  const custom =
    appearance === "custom"
      ? normalizeNoteHex(input.appearance_custom_color ?? null)
      : null;
  await db
    .prepare(
      `INSERT INTO global_notes (
        id, title, body, tag, kind, pinned, archived, project_id,
        cover_object_key, appearance, appearance_custom_color,
        created_at, updated_at, deleted_at, trash_expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, 0, ?, NULL, ?, ?, ?, ?, NULL, NULL)`,
    )
    .bind(
      id,
      input.title,
      input.body,
      input.tag,
      input.kind,
      input.pinned ? 1 : 0,
      input.project_id,
      appearance,
      custom,
      ts,
      ts,
    )
    .run();
  if (input.label_ids?.length) {
    await setNoteLabels(db, id, input.label_ids);
  }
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
  const appearance =
    input.appearance !== undefined
      ? parseNoteAppearance(input.appearance)
      : parseNoteAppearance(existing.appearance);
  let appearance_custom_color = existing.appearance_custom_color;
  if (input.appearance_custom_color !== undefined) {
    appearance_custom_color = normalizeNoteHex(input.appearance_custom_color);
  }
  if (appearance !== "custom") {
    appearance_custom_color = null;
  }
  const cover_object_key =
    input.cover_object_key !== undefined
      ? input.cover_object_key
      : existing.cover_object_key;

  await db
    .prepare(
      `UPDATE global_notes SET
        title = ?, body = ?, tag = ?, kind = ?, pinned = ?, archived = ?,
        project_id = ?, cover_object_key = ?, appearance = ?,
        appearance_custom_color = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(
      title,
      body,
      tag,
      kind,
      pinned,
      archived,
      project_id,
      cover_object_key,
      appearance,
      appearance_custom_color,
      ts,
      id,
    )
    .run();

  if (input.label_ids !== undefined) {
    await setNoteLabels(db, id, input.label_ids);
  }
  return getGlobalNote(db, id);
}

/** Soft-delete — does not remove R2 cover. */
export async function softDeleteGlobalNote(
  db: D1Database,
  id: string,
): Promise<GlobalNoteDTO | null> {
  const existing = await getGlobalNote(db, id);
  if (!existing) return null;
  if (existing.deleted_at) return existing;
  const ts = nowIso();
  const expires = trashExpiresFromDeletedAt(ts);
  await db
    .prepare(
      `UPDATE global_notes SET deleted_at = ?, trash_expires_at = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(ts, expires, ts, id)
    .run();
  return getGlobalNote(db, id);
}

export async function restoreGlobalNote(
  db: D1Database,
  id: string,
): Promise<GlobalNoteDTO | null> {
  const existing = await getGlobalNote(db, id);
  if (!existing) return null;
  const ts = nowIso();
  await db
    .prepare(
      `UPDATE global_notes SET deleted_at = NULL, trash_expires_at = NULL, updated_at = ?
       WHERE id = ?`,
    )
    .bind(ts, id)
    .run();
  return getGlobalNote(db, id);
}

/** Hard delete — caller may delete R2 separately. */
export async function deleteGlobalNote(
  db: D1Database,
  id: string,
): Promise<boolean> {
  await db
    .prepare(`DELETE FROM global_note_labels WHERE note_id = ?`)
    .bind(id)
    .run();
  const res = await db
    .prepare(`DELETE FROM global_notes WHERE id = ?`)
    .bind(id)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}

export async function setGlobalNoteCoverKey(
  db: D1Database,
  id: string,
  key: string | null,
): Promise<GlobalNoteDTO | null> {
  const existing = await getGlobalNote(db, id);
  if (!existing) return null;
  const ts = nowIso();
  await db
    .prepare(
      `UPDATE global_notes SET cover_object_key = ?, updated_at = ? WHERE id = ?`,
    )
    .bind(key, ts, id)
    .run();
  return getGlobalNote(db, id);
}

/** Lazy purge of expired soft-deleted notes (R2 left to caller). */
export async function listExpiredDeletedNotes(
  db: D1Database,
  nowIsoTs = nowIso(),
): Promise<GlobalNoteDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM global_notes
       WHERE deleted_at IS NOT NULL
         AND trash_expires_at IS NOT NULL
         AND trash_expires_at <= ?
       LIMIT 50`,
    )
    .bind(nowIsoTs)
    .all<GlobalNoteRow>();
  return (results ?? []).map((r) => rowToGlobalNote(r));
}
