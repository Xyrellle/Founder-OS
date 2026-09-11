import type {
  CreateInboxItemParsed,
  InboxItemDTO,
  UpdateInboxItemParsed,
} from "../../src/lib/validation";
import { generateId, nowIso } from "./ids";

export type InboxItemRow = {
  id: string;
  title: string;
  status: "OPEN" | "DONE";
  project_id: string | null;
  created_at: string;
  completed_at: string | null;
};

export function rowToInboxItem(row: InboxItemRow): InboxItemDTO {
  return {
    id: row.id,
    title: row.title,
    status: row.status,
    project_id: row.project_id ?? null,
    created_at: row.created_at,
    completed_at: row.completed_at ?? null,
  };
}

export async function listInboxItems(
  db: D1Database,
  opts?: { status?: "OPEN" | "DONE"; limit?: number },
): Promise<InboxItemDTO[]> {
  const limit = Math.min(Math.max(opts?.limit ?? 100, 1), 500);
  if (opts?.status) {
    const { results } = await db
      .prepare(
        `SELECT * FROM inbox_items WHERE status = ?
         ORDER BY created_at DESC LIMIT ?`,
      )
      .bind(opts.status, limit)
      .all<InboxItemRow>();
    return (results ?? []).map(rowToInboxItem);
  }
  const { results } = await db
    .prepare(
      `SELECT * FROM inbox_items
       ORDER BY CASE status WHEN 'OPEN' THEN 0 ELSE 1 END, created_at DESC
       LIMIT ?`,
    )
    .bind(limit)
    .all<InboxItemRow>();
  return (results ?? []).map(rowToInboxItem);
}

export async function getInboxItem(
  db: D1Database,
  id: string,
): Promise<InboxItemDTO | null> {
  const row = await db
    .prepare(`SELECT * FROM inbox_items WHERE id = ?`)
    .bind(id)
    .first<InboxItemRow>();
  return row ? rowToInboxItem(row) : null;
}

export async function createInboxItem(
  db: D1Database,
  input: CreateInboxItemParsed,
): Promise<InboxItemDTO> {
  const id = generateId();
  const ts = nowIso();
  await db
    .prepare(
      `INSERT INTO inbox_items (id, title, status, project_id, created_at, completed_at)
       VALUES (?, ?, 'OPEN', ?, ?, NULL)`,
    )
    .bind(id, input.title, input.project_id, ts)
    .run();
  const created = await getInboxItem(db, id);
  if (!created) throw new Error("Failed to read created inbox item");
  return created;
}

export async function updateInboxItem(
  db: D1Database,
  id: string,
  input: UpdateInboxItemParsed,
): Promise<InboxItemDTO | null> {
  const existing = await db
    .prepare(`SELECT * FROM inbox_items WHERE id = ?`)
    .bind(id)
    .first<InboxItemRow>();
  if (!existing) return null;
  const title = input.title ?? existing.title;
  const status = input.status ?? existing.status;
  let completed_at = existing.completed_at;
  if (status === "DONE" && existing.status !== "DONE") {
    completed_at = nowIso();
  } else if (status === "OPEN") {
    completed_at = null;
  }
  const project_id =
    input.project_id !== undefined ? input.project_id : existing.project_id;

  await db
    .prepare(
      `UPDATE inbox_items SET title = ?, status = ?, project_id = ?, completed_at = ?
       WHERE id = ?`,
    )
    .bind(title, status, project_id, completed_at, id)
    .run();
  return getInboxItem(db, id);
}

export async function deleteInboxItem(
  db: D1Database,
  id: string,
): Promise<boolean> {
  const res = await db
    .prepare(`DELETE FROM inbox_items WHERE id = ?`)
    .bind(id)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}
