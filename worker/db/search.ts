import { sqlExcludeArchivedProjects } from "../../src/lib/archive";
import {
  escapeLikePattern,
  snippetAround,
  type SearchQueryInput,
  type SearchResultDTO,
  type SearchResultType,
} from "../../src/lib/search";

type NamedRow = {
  id: string;
  project_id: string;
  project_name: string;
  title: string | null;
  body: string | null;
};

function likeBind(q: string): string {
  return `%${escapeLikePattern(q)}%`;
}

function pushResult(
  out: SearchResultDTO[],
  args: {
    type: SearchResultType;
    projectId: string;
    projectName: string;
    title: string;
    text: string;
    query: string;
    href: string;
    limit: number;
  },
): void {
  if (out.length >= args.limit) return;
  out.push({
    type: args.type,
    projectId: args.projectId,
    projectName: args.projectName,
    title: args.title,
    snippet: snippetAround(args.text, args.query),
    href: args.href,
  });
}

export async function runSearch(
  db: D1Database,
  query: SearchQueryInput,
  opts?: { includeArchive?: boolean },
): Promise<SearchResultDTO[]> {
  const results: SearchResultDTO[] = [];
  const pattern = likeBind(query.q);
  const typeFilter = query.type;
  const projectFilter = query.projectId;
  const limit = query.limit;
  const includeArchive = opts?.includeArchive ?? false;
  const archiveClause = includeArchive
    ? ""
    : `AND ${sqlExcludeArchivedProjects("p")}`;

  const projectClause = projectFilter ? "AND p.id = ?" : "";
  const projectBinds = projectFilter ? [projectFilter] : [];

  async function searchProjects(): Promise<void> {
    if (typeFilter && typeFilter !== "project") return;
    const sql = `
      SELECT id, id AS project_id, name AS project_name, name AS title,
        COALESCE(objective,'') || ' ' || COALESCE(short_description,'') || ' ' ||
        COALESCE(current_state,'') || ' ' || COALESCE(blocker,'') || ' ' ||
        COALESCE(next_action,'') || ' ' || COALESCE(category,'') AS body
      FROM projects p
      WHERE (
        p.name LIKE ? ESCAPE '\\' OR
        p.objective LIKE ? ESCAPE '\\' OR
        p.short_description LIKE ? ESCAPE '\\' OR
        p.current_state LIKE ? ESCAPE '\\' OR
        p.blocker LIKE ? ESCAPE '\\' OR
        p.next_action LIKE ? ESCAPE '\\' OR
        IFNULL(p.category,'') LIKE ? ESCAPE '\\'
      )
      ${archiveClause}
      ${projectFilter ? "AND p.id = ?" : ""}
      ORDER BY p.updated_at DESC
      LIMIT ?
    `;
    const binds = projectFilter
      ? [pattern, pattern, pattern, pattern, pattern, pattern, pattern, projectFilter, limit]
      : [pattern, pattern, pattern, pattern, pattern, pattern, pattern, limit];
    const { results: rows } = await db
      .prepare(sql)
      .bind(...binds)
      .all<NamedRow>();
    for (const row of rows ?? []) {
      pushResult(results, {
        type: "project",
        projectId: row.project_id,
        projectName: row.project_name,
        title: row.title ?? row.project_name,
        text: `${row.title ?? ""} ${row.body ?? ""}`,
        query: query.q,
        href: `/projects/${row.project_id}`,
        limit,
      });
    }
  }

  async function searchNotes(): Promise<void> {
    if (typeFilter && typeFilter !== "note") return;
    const sql = `
      SELECT n.id, n.project_id, p.name AS project_name, n.title,
        n.body AS body
      FROM notes n
      JOIN projects p ON p.id = n.project_id
      WHERE (
        IFNULL(n.title,'') LIKE ? ESCAPE '\\' OR
        n.body LIKE ? ESCAPE '\\'
      )
      ${archiveClause} ${projectClause}
      ORDER BY n.updated_at DESC
      LIMIT ?
    `;
    const binds = [...[pattern, pattern], ...projectBinds, limit];
    const { results: rows } = await db
      .prepare(sql)
      .bind(...binds)
      .all<NamedRow>();
    for (const row of rows ?? []) {
      pushResult(results, {
        type: "note",
        projectId: row.project_id,
        projectName: row.project_name,
        title: row.title || "(untitled note)",
        text: `${row.title ?? ""} ${row.body ?? ""}`,
        query: query.q,
        href: `/projects/${row.project_id}?tab=Notes`,
        limit,
      });
    }
  }

  async function searchDecisions(): Promise<void> {
    if (typeFilter && typeFilter !== "decision") return;
    const sql = `
      SELECT d.id, d.project_id, p.name AS project_name, d.title,
        COALESCE(d.decision,'') || ' ' || COALESCE(d.rationale,'') AS body
      FROM decisions d
      JOIN projects p ON p.id = d.project_id
      WHERE (
        d.title LIKE ? ESCAPE '\\' OR
        d.decision LIKE ? ESCAPE '\\' OR
        d.rationale LIKE ? ESCAPE '\\'
      )
      ${archiveClause} ${projectClause}
      ORDER BY d.decided_at DESC
      LIMIT ?
    `;
    const binds = [...[pattern, pattern, pattern], ...projectBinds, limit];
    const { results: rows } = await db
      .prepare(sql)
      .bind(...binds)
      .all<NamedRow>();
    for (const row of rows ?? []) {
      pushResult(results, {
        type: "decision",
        projectId: row.project_id,
        projectName: row.project_name,
        title: row.title ?? "Decision",
        text: `${row.title ?? ""} ${row.body ?? ""}`,
        query: query.q,
        href: `/projects/${row.project_id}?tab=Decisions`,
        limit,
      });
    }
  }

  async function searchCheckpoints(): Promise<void> {
    if (typeFilter && typeFilter !== "checkpoint") return;
    const sql = `
      SELECT c.id, c.project_id, p.name AS project_name,
        CASE WHEN TRIM(c.summary) = '' THEN 'Checkpoint' ELSE c.summary END AS title,
        COALESCE(c.summary,'') || ' ' || COALESCE(c.last_verified_state,'') || ' ' ||
        COALESCE(c.current_decision_summary,'') || ' ' || COALESCE(c.unresolved_items,'') || ' ' ||
        COALESCE(c.exact_next_action,'') AS body
      FROM checkpoints c
      JOIN projects p ON p.id = c.project_id
      WHERE (
        c.summary LIKE ? ESCAPE '\\' OR
        c.last_verified_state LIKE ? ESCAPE '\\' OR
        c.current_decision_summary LIKE ? ESCAPE '\\' OR
        c.unresolved_items LIKE ? ESCAPE '\\' OR
        c.exact_next_action LIKE ? ESCAPE '\\'
      )
      ${archiveClause} ${projectClause}
      ORDER BY c.checkpoint_at DESC
      LIMIT ?
    `;
    const binds = [
      ...[pattern, pattern, pattern, pattern, pattern],
      ...projectBinds,
      limit,
    ];
    const { results: rows } = await db
      .prepare(sql)
      .bind(...binds)
      .all<NamedRow>();
    for (const row of rows ?? []) {
      pushResult(results, {
        type: "checkpoint",
        projectId: row.project_id,
        projectName: row.project_name,
        title: row.title || "Checkpoint",
        text: `${row.title ?? ""} ${row.body ?? ""}`,
        query: query.q,
        href: `/projects/${row.project_id}?tab=Checkpoints`,
        limit,
      });
    }
  }

  async function searchTasks(): Promise<void> {
    if (typeFilter && typeFilter !== "task") return;
    const sql = `
      SELECT t.id, t.project_id, p.name AS project_name, t.title, '' AS body
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      WHERE t.title LIKE ? ESCAPE '\\'
      ${archiveClause} ${projectClause}
      ORDER BY t.created_at DESC
      LIMIT ?
    `;
    const binds = [pattern, ...projectBinds, limit];
    const { results: rows } = await db
      .prepare(sql)
      .bind(...binds)
      .all<NamedRow>();
    for (const row of rows ?? []) {
      pushResult(results, {
        type: "task",
        projectId: row.project_id,
        projectName: row.project_name,
        title: row.title ?? "Task",
        text: row.title ?? "",
        query: query.q,
        href: `/projects/${row.project_id}?tab=Tasks`,
        limit,
      });
    }
  }

  async function searchLinks(): Promise<void> {
    if (typeFilter && typeFilter !== "link") return;
    const sql = `
      SELECT l.id, l.project_id, p.name AS project_name,
        COALESCE(NULLIF(l.label,''), l.kind) AS title,
        COALESCE(l.label,'') || ' ' || l.url AS body
      FROM project_links l
      JOIN projects p ON p.id = l.project_id
      WHERE (
        IFNULL(l.label,'') LIKE ? ESCAPE '\\' OR
        l.url LIKE ? ESCAPE '\\' OR
        l.kind LIKE ? ESCAPE '\\'
      )
      ${archiveClause} ${projectClause}
      ORDER BY l.created_at DESC
      LIMIT ?
    `;
    const binds = [...[pattern, pattern, pattern], ...projectBinds, limit];
    const { results: rows } = await db
      .prepare(sql)
      .bind(...binds)
      .all<NamedRow>();
    for (const row of rows ?? []) {
      pushResult(results, {
        type: "link",
        projectId: row.project_id,
        projectName: row.project_name,
        title: row.title ?? "Link",
        text: `${row.title ?? ""} ${row.body ?? ""}`,
        query: query.q,
        href: `/projects/${row.project_id}?tab=Links`,
        limit,
      });
    }
  }

  // Run entity searches; stop early if limit reached to keep queries bounded.
  await searchProjects();
  if (results.length < limit) await searchNotes();
  if (results.length < limit) await searchDecisions();
  if (results.length < limit) await searchCheckpoints();
  if (results.length < limit) await searchTasks();
  if (results.length < limit) await searchLinks();

  return results.slice(0, limit);
}
