import { trashExpiresFromDeletedAt } from "../../src/lib/trash";
import {
  parseTagsJson,
  serializeTagsJson,
  type PromptCategory,
  type PromptTargetAi,
} from "../../src/lib/prompts";
import type {
  CreatePromptParsed,
  PromptDTO,
  UpdatePromptParsed,
} from "../../src/lib/validation";
import { generateId, nowIso } from "./ids";

type PromptRow = {
  id: string;
  title: string;
  body: string;
  target_ai: string;
  category: string;
  tags_json: string;
  notes: string;
  pinned: number;
  archived: number;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  trash_expires_at: string | null;
};

function mapRow(row: PromptRow): PromptDTO {
  return {
    id: row.id,
    title: row.title ?? "",
    body: row.body ?? "",
    target_ai: (row.target_ai || "Generic") as PromptTargetAi,
    category: (row.category || "Other") as PromptCategory,
    tags: parseTagsJson(row.tags_json),
    notes: row.notes ?? "",
    pinned: Boolean(row.pinned),
    archived: Boolean(row.archived),
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at ?? null,
    trash_expires_at: row.trash_expires_at ?? null,
  };
}

export type ListPromptsOpts = {
  includeArchived?: boolean;
  archivedOnly?: boolean;
  deletedOnly?: boolean;
  pinned?: boolean;
  targetAi?: string | null;
  category?: string | null;
  tag?: string | null;
  q?: string | null;
  limit?: number;
};

export async function listPrompts(
  db: D1Database,
  opts: ListPromptsOpts = {},
): Promise<PromptDTO[]> {
  const whereParts: string[] = [];
  const binds: unknown[] = [];

  if (opts.deletedOnly) {
    whereParts.push("deleted_at IS NOT NULL");
  } else {
    whereParts.push("deleted_at IS NULL");
    if (opts.archivedOnly) {
      whereParts.push("archived = 1");
    } else if (!opts.includeArchived) {
      whereParts.push("archived = 0");
    }
  }

  if (opts.pinned) {
    whereParts.push("pinned = 1");
  }
  if (opts.targetAi) {
    whereParts.push("target_ai = ?");
    binds.push(opts.targetAi);
  }
  if (opts.category) {
    whereParts.push("category = ?");
    binds.push(opts.category);
  }
  if (opts.tag) {
    whereParts.push("lower(tags_json) LIKE ?");
    binds.push(`%${opts.tag.toLowerCase().replace(/%/g, "")}%`);
  }
  if (opts.q && opts.q.trim()) {
    const like = `%${opts.q.trim().toLowerCase().replace(/%/g, "")}%`;
    whereParts.push(
      "(lower(title) LIKE ? OR lower(body) LIKE ? OR lower(notes) LIKE ? OR lower(tags_json) LIKE ?)",
    );
    binds.push(like, like, like, like);
  }

  const limit = Math.min(Math.max(opts.limit ?? 200, 1), 500);
  const order = opts.deletedOnly
    ? "ORDER BY deleted_at DESC"
    : "ORDER BY pinned DESC, updated_at DESC";
  const where = whereParts.length ? `WHERE ${whereParts.join(" AND ")}` : "";
  const { results } = await db
    .prepare(`SELECT * FROM prompts ${where} ${order} LIMIT ?`)
    .bind(...binds, limit)
    .all<PromptRow>();
  return (results ?? []).map(mapRow);
}

export async function getPrompt(
  db: D1Database,
  id: string,
): Promise<PromptDTO | null> {
  const row = await db
    .prepare(`SELECT * FROM prompts WHERE id = ?`)
    .bind(id)
    .first<PromptRow>();
  return row ? mapRow(row) : null;
}

export async function createPrompt(
  db: D1Database,
  input: CreatePromptParsed,
): Promise<PromptDTO> {
  const id = generateId();
  const ts = nowIso();
  await db
    .prepare(
      `INSERT INTO prompts (
        id, title, body, target_ai, category, tags_json, notes,
        pinned, archived, created_at, updated_at, deleted_at, trash_expires_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL, NULL)`,
    )
    .bind(
      id,
      input.title,
      input.body,
      input.target_ai,
      input.category,
      serializeTagsJson(input.tags),
      input.notes,
      input.pinned ? 1 : 0,
      input.archived ? 1 : 0,
      ts,
      ts,
    )
    .run();
  const created = await getPrompt(db, id);
  if (!created) throw new Error("Failed to create prompt");
  return created;
}

export async function updatePrompt(
  db: D1Database,
  id: string,
  input: UpdatePromptParsed,
): Promise<PromptDTO | null> {
  const existing = await getPrompt(db, id);
  if (!existing || existing.deleted_at) return null;
  const ts = nowIso();
  const title = input.title !== undefined ? input.title : existing.title;
  const body = input.body !== undefined ? input.body : existing.body;
  const target_ai =
    input.target_ai !== undefined ? input.target_ai : existing.target_ai;
  const category =
    input.category !== undefined ? input.category : existing.category;
  const tags = input.tags !== undefined ? input.tags : existing.tags;
  const notes = input.notes !== undefined ? input.notes : existing.notes;
  const pinned =
    input.pinned !== undefined ? input.pinned : existing.pinned;
  const archived =
    input.archived !== undefined ? input.archived : existing.archived;
  await db
    .prepare(
      `UPDATE prompts SET
        title = ?, body = ?, target_ai = ?, category = ?, tags_json = ?,
        notes = ?, pinned = ?, archived = ?, updated_at = ?
       WHERE id = ? AND deleted_at IS NULL`,
    )
    .bind(
      title,
      body,
      target_ai,
      category,
      serializeTagsJson(tags),
      notes,
      pinned ? 1 : 0,
      archived ? 1 : 0,
      ts,
      id,
    )
    .run();
  return getPrompt(db, id);
}

export async function softDeletePrompt(
  db: D1Database,
  id: string,
): Promise<PromptDTO | null> {
  const existing = await getPrompt(db, id);
  if (!existing) return null;
  if (existing.deleted_at) return existing;
  const ts = nowIso();
  const expires = trashExpiresFromDeletedAt(ts);
  await db
    .prepare(
      `UPDATE prompts SET deleted_at = ?, trash_expires_at = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(ts, expires, ts, id)
    .run();
  return getPrompt(db, id);
}

export async function restorePrompt(
  db: D1Database,
  id: string,
): Promise<PromptDTO | null> {
  const existing = await getPrompt(db, id);
  if (!existing) return null;
  const ts = nowIso();
  await db
    .prepare(
      `UPDATE prompts SET deleted_at = NULL, trash_expires_at = NULL, updated_at = ?
       WHERE id = ?`,
    )
    .bind(ts, id)
    .run();
  return getPrompt(db, id);
}

export async function hardDeletePrompt(
  db: D1Database,
  id: string,
): Promise<boolean> {
  const res = await db
    .prepare(`DELETE FROM prompts WHERE id = ?`)
    .bind(id)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}

export async function duplicatePrompt(
  db: D1Database,
  id: string,
): Promise<PromptDTO | null> {
  const existing = await getPrompt(db, id);
  if (!existing || existing.deleted_at) return null;
  return createPrompt(db, {
    title: existing.title ? `${existing.title} (copy)` : "Untitled (copy)",
    body: existing.body,
    target_ai: existing.target_ai,
    category: existing.category,
    tags: existing.tags,
    notes: existing.notes,
    pinned: false,
    archived: false,
  });
}

export async function listExpiredDeletedPrompts(
  db: D1Database,
  nowIsoTs = nowIso(),
): Promise<PromptDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM prompts
       WHERE deleted_at IS NOT NULL
         AND trash_expires_at IS NOT NULL
         AND trash_expires_at <= ?`,
    )
    .bind(nowIsoTs)
    .all<PromptRow>();
  return (results ?? []).map(mapRow);
}

export async function listDeletedPrompts(db: D1Database): Promise<PromptDTO[]> {
  return listPrompts(db, { deletedOnly: true, limit: 200 });
}
