import type {
  CreateLinkParsed,
  ProjectLinkDTO,
  UpdateLinkInput,
} from "../../src/lib/validation";
import type { LinkKind } from "../../src/lib/constants";
import { generateId, nowIso } from "./ids";

export type LinkRow = {
  id: string;
  project_id: string;
  kind: LinkKind;
  label: string | null;
  url: string;
  position: number;
  created_at: string;
};

export function rowToLink(row: LinkRow): ProjectLinkDTO {
  return {
    id: row.id,
    project_id: row.project_id,
    kind: row.kind,
    label: row.label,
    url: row.url,
    position: row.position,
    created_at: row.created_at,
  };
}

export async function listLinks(
  db: D1Database,
  projectId: string,
): Promise<ProjectLinkDTO[]> {
  const { results } = await db
    .prepare(
      `SELECT * FROM project_links
       WHERE project_id = ?
       ORDER BY position ASC, created_at ASC`,
    )
    .bind(projectId)
    .all<LinkRow>();
  return (results ?? []).map(rowToLink);
}

export async function getLink(
  db: D1Database,
  projectId: string,
  id: string,
): Promise<ProjectLinkDTO | null> {
  const row = await db
    .prepare(`SELECT * FROM project_links WHERE id = ? AND project_id = ?`)
    .bind(id, projectId)
    .first<LinkRow>();
  return row ? rowToLink(row) : null;
}

export async function createLink(
  db: D1Database,
  projectId: string,
  input: CreateLinkParsed,
): Promise<ProjectLinkDTO> {
  const id = generateId();
  const now = nowIso();
  await db
    .prepare(
      `INSERT INTO project_links (id, project_id, kind, label, url, position, created_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      id,
      projectId,
      input.kind,
      input.label,
      input.url,
      input.position,
      now,
    )
    .run();
  const created = await getLink(db, projectId, id);
  if (!created) throw new Error("Failed to read created link");
  return created;
}

export async function updateLink(
  db: D1Database,
  projectId: string,
  id: string,
  input: UpdateLinkInput,
): Promise<ProjectLinkDTO | null> {
  const existing = await db
    .prepare(`SELECT * FROM project_links WHERE id = ? AND project_id = ?`)
    .bind(id, projectId)
    .first<LinkRow>();
  if (!existing) return null;

  const kind = input.kind ?? existing.kind;
  const label = input.label !== undefined ? input.label : existing.label;
  const url = input.url ?? existing.url;
  const position = input.position ?? existing.position;

  await db
    .prepare(
      `UPDATE project_links SET kind = ?, label = ?, url = ?, position = ?
       WHERE id = ? AND project_id = ?`,
    )
    .bind(kind, label, url, position, id, projectId)
    .run();

  return getLink(db, projectId, id);
}

export async function deleteLink(
  db: D1Database,
  projectId: string,
  id: string,
): Promise<boolean> {
  const result = await db
    .prepare(`DELETE FROM project_links WHERE id = ? AND project_id = ?`)
    .bind(id, projectId)
    .run();
  return (result.meta?.changes ?? 0) > 0;
}
