import { trashExpiresFromDeletedAt } from "../../src/lib/trash";
import {
  parseTagsJson,
  serializeTagsJson,
  type PromptCategory,
  type PromptTargetAi,
} from "../../src/lib/prompts";
import {
  parseVariantsJson,
  serializeVariantsJson,
} from "../../src/lib/promptVariants";
import type {
  BulkPromptsParsed,
  CreatePromptCollectionParsed,
  CreatePromptParsed,
  PromptCollectionDTO,
  PromptDTO,
  PromptVersionDTO,
  UpdatePromptCollectionParsed,
  UpdatePromptParsed,
} from "../../src/lib/validation";
import { generateId, nowIso } from "./ids";

let _promptsProjectIdColumn: boolean | null = null;

/** True when migration 0012 has been applied (prompts.project_id exists). */
export async function promptsHasProjectIdColumn(db: D1Database): Promise<boolean> {
  if (_promptsProjectIdColumn != null) return _promptsProjectIdColumn;
  try {
    const { results } = await db
      .prepare(`PRAGMA table_info(prompts)`)
      .all<{ name: string }>();
    _promptsProjectIdColumn = (results ?? []).some((r) => r.name === "project_id");
  } catch {
    _promptsProjectIdColumn = false;
  }
  return _promptsProjectIdColumn;
}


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
  collection_id: string | null;
  project_id: string | null;
  use_count: number | null;
  last_used_at: string | null;
  last_copied_at: string | null;
  variants_json: string | null;
  created_at: string;
  updated_at: string;
  deleted_at: string | null;
  trash_expires_at: string | null;
};

type CollectionRow = {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
};

type VersionRow = {
  id: string;
  prompt_id: string;
  version_number: number;
  title: string;
  body: string;
  target_ai: string;
  category: string;
  tags_json: string;
  notes: string;
  variants_json: string;
  source: string;
  created_at: string;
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
    collection_id: row.collection_id ?? null,
    project_id: row.project_id ?? null,
    use_count: row.use_count ?? 0,
    last_used_at: row.last_used_at ?? null,
    last_copied_at: row.last_copied_at ?? null,
    variants: parseVariantsJson(row.variants_json ?? "{}") as Record<
      string,
      string
    >,
    created_at: row.created_at,
    updated_at: row.updated_at,
    deleted_at: row.deleted_at ?? null,
    trash_expires_at: row.trash_expires_at ?? null,
  };
}

function mapCollection(row: CollectionRow): PromptCollectionDTO {
  return {
    id: row.id,
    name: row.name,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapVersion(row: VersionRow): PromptVersionDTO {
  return {
    id: row.id,
    prompt_id: row.prompt_id,
    version_number: row.version_number,
    title: row.title ?? "",
    body: row.body ?? "",
    target_ai: (row.target_ai || "Generic") as PromptTargetAi,
    category: (row.category || "Other") as PromptCategory,
    tags: parseTagsJson(row.tags_json),
    notes: row.notes ?? "",
    variants: parseVariantsJson(row.variants_json) as Record<string, string>,
    source: row.source || "manual",
    created_at: row.created_at,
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
  /** Multi-tag AND filter (normalized lower). */
  tags?: string[] | null;
  collectionId?: string | null;
  /** uncategorized = collection_id IS NULL */
  uncategorized?: boolean;
  /** Optional project link filter (Batch 3). */
  projectId?: string | null;
  /** project_id IS NULL */
  unlinked?: boolean;
  q?: string | null;
  sort?: "updated" | "recent" | "most_used" | "title";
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
  if (opts.collectionId) {
    whereParts.push("collection_id = ?");
    binds.push(opts.collectionId);
  } else if (opts.uncategorized) {
    whereParts.push("collection_id IS NULL");
  }
  const hasProjectCol = await promptsHasProjectIdColumn(db);
  if (hasProjectCol && opts.projectId) {
    whereParts.push("project_id = ?");
    binds.push(opts.projectId);
  } else if (hasProjectCol && opts.unlinked) {
    whereParts.push("project_id IS NULL");
  }
  if (opts.tag) {
    whereParts.push("lower(tags_json) LIKE ?");
    binds.push(`%${opts.tag.toLowerCase().replace(/%/g, "")}%`);
  }
  if (opts.tags && opts.tags.length) {
    for (const t of opts.tags.slice(0, 10)) {
      whereParts.push("lower(tags_json) LIKE ?");
      binds.push(`%${t.toLowerCase().replace(/%/g, "")}%`);
    }
  }
  if (opts.q && opts.q.trim()) {
    const like = `%${opts.q.trim().toLowerCase().replace(/%/g, "")}%`;
    whereParts.push(
      "(lower(title) LIKE ? OR lower(body) LIKE ? OR lower(notes) LIKE ? OR lower(tags_json) LIKE ?)",
    );
    binds.push(like, like, like, like);
  }

  const limit = Math.min(Math.max(opts.limit ?? 200, 1), 500);
  let order = "ORDER BY pinned DESC, updated_at DESC";
  if (opts.deletedOnly) order = "ORDER BY deleted_at DESC";
  else if (opts.sort === "recent")
    order =
      "ORDER BY pinned DESC, COALESCE(last_used_at, last_copied_at, updated_at) DESC";
  else if (opts.sort === "most_used")
    order = "ORDER BY use_count DESC, updated_at DESC";
  else if (opts.sort === "title")
    order = "ORDER BY pinned DESC, lower(title) ASC";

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
  const variantsJson = serializeVariantsJson(
    (input.variants ?? {}) as Parameters<typeof serializeVariantsJson>[0],
  );
  const hasProjectCol = await promptsHasProjectIdColumn(db);
  if (hasProjectCol) {
    await db
      .prepare(
        `INSERT INTO prompts (
          id, title, body, target_ai, category, tags_json, notes,
          pinned, archived, collection_id, project_id, use_count, last_used_at, last_copied_at,
          variants_json, created_at, updated_at, deleted_at, trash_expires_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, ?, ?, ?, NULL, NULL)`,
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
        input.collection_id ?? null,
        input.project_id ?? null,
        variantsJson,
        ts,
        ts,
      )
      .run();
  } else {
    await db
      .prepare(
        `INSERT INTO prompts (
          id, title, body, target_ai, category, tags_json, notes,
          pinned, archived, collection_id, use_count, last_used_at, last_copied_at,
          variants_json, created_at, updated_at, deleted_at, trash_expires_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, NULL, NULL, ?, ?, ?, NULL, NULL)`,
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
        input.collection_id ?? null,
        variantsJson,
        ts,
        ts,
      )
      .run();
  }
  // Snapshot v1
  await insertVersionSnapshot(db, id, "manual");
  const created = await getPrompt(db, id);
  if (!created) throw new Error("Failed to create prompt");
  return created;
}

export async function updatePrompt(
  db: D1Database,
  id: string,
  input: UpdatePromptParsed,
  opts?: { snapshot?: boolean; source?: string },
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
  const collection_id =
    input.collection_id !== undefined
      ? input.collection_id
      : existing.collection_id;
  const project_id =
    input.project_id !== undefined
      ? input.project_id
      : existing.project_id;
  const variants =
    input.variants !== undefined ? input.variants : existing.variants;

  const contentChanged =
    title !== existing.title ||
    body !== existing.body ||
    target_ai !== existing.target_ai ||
    category !== existing.category ||
    JSON.stringify(tags) !== JSON.stringify(existing.tags) ||
    notes !== existing.notes ||
    JSON.stringify(variants) !== JSON.stringify(existing.variants);

  const hasProjectCol = await promptsHasProjectIdColumn(db);
  if (hasProjectCol) {
    await db
      .prepare(
        `UPDATE prompts SET
          title = ?, body = ?, target_ai = ?, category = ?, tags_json = ?,
          notes = ?, pinned = ?, archived = ?, collection_id = ?, project_id = ?, variants_json = ?,
          updated_at = ?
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
        collection_id,
        project_id,
        serializeVariantsJson(
          variants as Parameters<typeof serializeVariantsJson>[0],
        ),
        ts,
        id,
      )
      .run();
  } else {
    await db
      .prepare(
        `UPDATE prompts SET
          title = ?, body = ?, target_ai = ?, category = ?, tags_json = ?,
          notes = ?, pinned = ?, archived = ?, collection_id = ?, variants_json = ?,
          updated_at = ?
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
        collection_id,
        serializeVariantsJson(
          variants as Parameters<typeof serializeVariantsJson>[0],
        ),
        ts,
        id,
      )
      .run();
  }

  if (opts?.snapshot !== false && contentChanged) {
    await insertVersionSnapshot(db, id, opts?.source ?? "manual");
  }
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
  await db
    .prepare(`DELETE FROM prompt_versions WHERE prompt_id = ?`)
    .bind(id)
    .run();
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
    collection_id: existing.collection_id,
    project_id: existing.project_id,
    variants: existing.variants,
  });
}

export async function recordPromptUse(
  db: D1Database,
  id: string,
  kind: "use" | "copy",
): Promise<PromptDTO | null> {
  const existing = await getPrompt(db, id);
  if (!existing || existing.deleted_at) return null;
  const ts = nowIso();
  if (kind === "copy") {
    await db
      .prepare(
        `UPDATE prompts SET use_count = use_count + 1, last_copied_at = ?, last_used_at = ?, updated_at = updated_at
         WHERE id = ? AND deleted_at IS NULL`,
      )
      .bind(ts, ts, id)
      .run();
  } else {
    await db
      .prepare(
        `UPDATE prompts SET use_count = use_count + 1, last_used_at = ?, updated_at = updated_at
         WHERE id = ? AND deleted_at IS NULL`,
      )
      .bind(ts, id)
      .run();
  }
  return getPrompt(db, id);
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

/* ---- Collections ---- */

export async function listCollections(
  db: D1Database,
): Promise<PromptCollectionDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM prompt_collections ORDER BY lower(name) ASC LIMIT 200`,
    )
    .all<CollectionRow>();
  return (results ?? []).map(mapCollection);
}

export async function getCollection(
  db: D1Database,
  id: string,
): Promise<PromptCollectionDTO | null> {
  const row = await db
    .prepare(`SELECT * FROM prompt_collections WHERE id = ?`)
    .bind(id)
    .first<CollectionRow>();
  return row ? mapCollection(row) : null;
}

export async function createCollection(
  db: D1Database,
  input: CreatePromptCollectionParsed,
): Promise<PromptCollectionDTO> {
  const id = generateId();
  const ts = nowIso();
  await db
    .prepare(
      `INSERT INTO prompt_collections (id, name, created_at, updated_at)
       VALUES (?, ?, ?, ?)`,
    )
    .bind(id, input.name.trim(), ts, ts)
    .run();
  const created = await getCollection(db, id);
  if (!created) throw new Error("Failed to create collection");
  return created;
}

export async function updateCollection(
  db: D1Database,
  id: string,
  input: UpdatePromptCollectionParsed,
): Promise<PromptCollectionDTO | null> {
  const existing = await getCollection(db, id);
  if (!existing) return null;
  const ts = nowIso();
  await db
    .prepare(
      `UPDATE prompt_collections SET name = ?, updated_at = ? WHERE id = ?`,
    )
    .bind(input.name.trim(), ts, id)
    .run();
  return getCollection(db, id);
}

export async function deleteCollection(
  db: D1Database,
  id: string,
): Promise<boolean> {
  // Unassign prompts (do not delete them)
  await db
    .prepare(
      `UPDATE prompts SET collection_id = NULL WHERE collection_id = ?`,
    )
    .bind(id)
    .run();
  const res = await db
    .prepare(`DELETE FROM prompt_collections WHERE id = ?`)
    .bind(id)
    .run();
  return (res.meta?.changes ?? 0) > 0;
}

export async function findOrCreateCollectionByName(
  db: D1Database,
  name: string,
): Promise<PromptCollectionDTO> {
  const trimmed = name.trim();
  const row = await db
    .prepare(
      `SELECT * FROM prompt_collections WHERE lower(name) = lower(?) LIMIT 1`,
    )
    .bind(trimmed)
    .first<CollectionRow>();
  if (row) return mapCollection(row);
  return createCollection(db, { name: trimmed });
}

/* ---- Versions ---- */

async function nextVersionNumber(
  db: D1Database,
  promptId: string,
): Promise<number> {
  const row = await db
    .prepare(
      `SELECT MAX(version_number) AS max_v FROM prompt_versions WHERE prompt_id = ?`,
    )
    .bind(promptId)
    .first<{ max_v: number | null }>();
  return (row?.max_v ?? 0) + 1;
}

export async function insertVersionSnapshot(
  db: D1Database,
  promptId: string,
  source = "manual",
): Promise<PromptVersionDTO | null> {
  const prompt = await getPrompt(db, promptId);
  if (!prompt) return null;
  const version_number = await nextVersionNumber(db, promptId);
  const id = generateId();
  const ts = nowIso();
  await db
    .prepare(
      `INSERT INTO prompt_versions (
        id, prompt_id, version_number, title, body, target_ai, category,
        tags_json, notes, variants_json, source, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      promptId,
      version_number,
      prompt.title,
      prompt.body,
      prompt.target_ai,
      prompt.category,
      serializeTagsJson(prompt.tags),
      prompt.notes,
      serializeVariantsJson(
        prompt.variants as Parameters<typeof serializeVariantsJson>[0],
      ),
      source,
      ts,
    )
    .run();
  return getVersion(db, id);
}

export async function listVersions(
  db: D1Database,
  promptId: string,
): Promise<PromptVersionDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM prompt_versions WHERE prompt_id = ?
       ORDER BY version_number DESC LIMIT 100`,
    )
    .bind(promptId)
    .all<VersionRow>();
  return (results ?? []).map(mapVersion);
}

export async function getVersion(
  db: D1Database,
  id: string,
): Promise<PromptVersionDTO | null> {
  const row = await db
    .prepare(`SELECT * FROM prompt_versions WHERE id = ?`)
    .bind(id)
    .first<VersionRow>();
  return row ? mapVersion(row) : null;
}

/** Restore a version onto the live prompt (explicit). Snapshots current first. */
export async function restoreVersion(
  db: D1Database,
  promptId: string,
  versionId: string,
): Promise<PromptDTO | null> {
  const version = await getVersion(db, versionId);
  if (!version || version.prompt_id !== promptId) return null;
  // Snapshot current before restore
  await insertVersionSnapshot(db, promptId, "pre_restore");
  return updatePrompt(
    db,
    promptId,
    {
      title: version.title,
      body: version.body,
      target_ai: version.target_ai,
      category: version.category,
      tags: version.tags,
      notes: version.notes,
      variants: version.variants,
    },
    { snapshot: true, source: "restore" },
  );
}

/* ---- Bulk ---- */

export async function bulkPrompts(
  db: D1Database,
  input: BulkPromptsParsed,
): Promise<{ affected: number }> {
  let affected = 0;
  for (const id of input.ids) {
    const existing = await getPrompt(db, id);
    if (!existing) continue;
    switch (input.action) {
      case "archive": {
        if (!existing.deleted_at) {
          await updatePrompt(db, id, { archived: true }, { snapshot: false });
          affected++;
        }
        break;
      }
      case "unarchive": {
        if (!existing.deleted_at) {
          await updatePrompt(db, id, { archived: false }, { snapshot: false });
          affected++;
        }
        break;
      }
      case "trash": {
        if (!existing.deleted_at) {
          await softDeletePrompt(db, id);
          affected++;
        }
        break;
      }
      case "restore": {
        if (existing.deleted_at) {
          await restorePrompt(db, id);
          affected++;
        }
        break;
      }
      case "tag_add": {
        if (existing.deleted_at) break;
        const add = input.tags ?? [];
        const merged = [...existing.tags];
        const seen = new Set(merged.map((t) => t.toLowerCase()));
        for (const t of add) {
          const key = t.toLowerCase();
          if (seen.has(key)) continue;
          seen.add(key);
          merged.push(t);
        }
        await updatePrompt(db, id, { tags: merged.slice(0, 20) }, { snapshot: false });
        affected++;
        break;
      }
      case "tag_remove": {
        if (existing.deleted_at) break;
        const remove = new Set((input.tags ?? []).map((t) => t.toLowerCase()));
        const next = existing.tags.filter((t) => !remove.has(t.toLowerCase()));
        await updatePrompt(db, id, { tags: next }, { snapshot: false });
        affected++;
        break;
      }
      case "move_collection": {
        if (existing.deleted_at) break;
        await updatePrompt(
          db,
          id,
          { collection_id: input.collection_id ?? null },
          { snapshot: false },
        );
        affected++;
        break;
      }
    }
  }
  return { affected };
}

/** All distinct tags across non-deleted prompts (for autocomplete). */
export async function listAllPromptTags(db: D1Database): Promise<string[]> {
  const { results } = await db
    .prepare(
      `SELECT tags_json FROM prompts WHERE deleted_at IS NULL LIMIT 500`,
    )
    .all<{ tags_json: string }>();
  const seen = new Set<string>();
  const out: string[] = [];
  for (const row of results ?? []) {
    for (const t of parseTagsJson(row.tags_json)) {
      const key = t.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      out.push(t);
    }
  }
  out.sort((a, b) => a.localeCompare(b));
  return out;
}
