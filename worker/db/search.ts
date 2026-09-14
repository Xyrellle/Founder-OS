import { sqlExcludeArchivedProjects } from "../../src/lib/archive";
import {
  compareSearchResults,
  escapeLikePattern,
  scoreSearchMatch,
  snippetAround,
  type SearchQueryInput,
  type SearchResultDTO,
  type SearchResultType,
} from "../../src/lib/search";
import { parseTagsJson } from "../../src/lib/prompts";

type NamedRow = {
  id: string;
  project_id: string;
  project_name: string;
  title: string | null;
  body: string | null;
  tags_json?: string | null;
  notes?: string | null;
  collection_name?: string | null;
  recent_at?: string | null;
};

function likeBind(q: string): string {
  return `%${escapeLikePattern(q)}%`;
}

function pushScored(
  out: SearchResultDTO[],
  args: {
    type: SearchResultType;
    projectId: string;
    projectName: string;
    title: string;
    body?: string;
    tags?: string[];
    notes?: string;
    collection?: string;
    recentAt?: string | null;
    query: string;
    href: string;
  },
): void {
  const { score, matchField } = scoreSearchMatch({
    query: args.query,
    title: args.title,
    body: args.body,
    tags: args.tags,
    notes: args.notes,
    collection: args.collection,
    recentAt: args.recentAt,
  });
  if (score <= 0) return;
  const textForSnippet =
    matchField === "title"
      ? args.title
      : matchField === "tags"
        ? (args.tags ?? []).join(", ")
        : matchField === "notes"
          ? args.notes ?? ""
          : matchField === "collection"
            ? args.collection ?? ""
            : `${args.title} ${args.body ?? ""} ${args.notes ?? ""}`;
  out.push({
    type: args.type,
    projectId: args.projectId,
    projectName: args.projectName,
    title: args.title,
    snippet: snippetAround(textForSnippet || args.title, args.query),
    href: args.href,
    score,
    matchField,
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
  // Over-fetch per entity then rank globally.
  const perEntity = Math.min(Math.max(limit * 2, 20), 80);

  async function searchProjects(): Promise<void> {
    if (typeFilter && typeFilter !== "project") return;
    const sql = `
      SELECT id, id AS project_id, name AS project_name, name AS title,
        COALESCE(objective,'') || ' ' || COALESCE(short_description,'') || ' ' ||
        COALESCE(current_state,'') || ' ' || COALESCE(blocker,'') || ' ' ||
        COALESCE(next_action,'') || ' ' || COALESCE(category,'') AS body,
        p.updated_at AS recent_at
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
      ? [pattern, pattern, pattern, pattern, pattern, pattern, pattern, projectFilter, perEntity]
      : [pattern, pattern, pattern, pattern, pattern, pattern, pattern, perEntity];
    const { results: rows } = await db
      .prepare(sql)
      .bind(...binds)
      .all<NamedRow>();
    for (const row of rows ?? []) {
      pushScored(results, {
        type: "project",
        projectId: row.project_id,
        projectName: row.project_name,
        title: row.title ?? row.project_name,
        body: row.body ?? "",
        recentAt: row.recent_at,
        query: query.q,
        href: `/projects/${row.project_id}`,
      });
    }
  }

  async function searchProjectNotes(): Promise<void> {
    if (typeFilter && typeFilter !== "note") return;
    const sql = `
      SELECT n.id, n.project_id, p.name AS project_name, n.title,
        n.body AS body, n.updated_at AS recent_at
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
    const binds = [...[pattern, pattern], ...projectBinds, perEntity];
    const { results: rows } = await db
      .prepare(sql)
      .bind(...binds)
      .all<NamedRow>();
    for (const row of rows ?? []) {
      pushScored(results, {
        type: "note",
        projectId: row.project_id,
        projectName: row.project_name,
        title: row.title || "(untitled note)",
        body: row.body ?? "",
        recentAt: row.recent_at,
        query: query.q,
        href: `/projects/${row.project_id}?tab=Notes`,
      });
    }
  }

  async function searchGlobalNotes(): Promise<void> {
    if (typeFilter && typeFilter !== "note") return;
    // Global notes are not project-scoped; skip when filtering by project.
    if (projectFilter) return;
    const sql = `
      SELECT id, '' AS project_id, 'Notes' AS project_name,
        title, body, updated_at AS recent_at
      FROM global_notes
      WHERE deleted_at IS NULL
        AND archived = 0
        AND (
          IFNULL(title,'') LIKE ? ESCAPE '\\' OR
          body LIKE ? ESCAPE '\\'
        )
      ORDER BY updated_at DESC
      LIMIT ?
    `;
    const { results: rows } = await db
      .prepare(sql)
      .bind(pattern, pattern, perEntity)
      .all<NamedRow>();
    for (const row of rows ?? []) {
      pushScored(results, {
        type: "note",
        projectId: "",
        projectName: "Notes",
        title: row.title || "(untitled note)",
        body: row.body ?? "",
        recentAt: row.recent_at,
        query: query.q,
        href: `/notes?note=${encodeURIComponent(row.id)}`,
      });
    }
  }

  async function searchDecisions(): Promise<void> {
    if (typeFilter && typeFilter !== "decision") return;
    const sql = `
      SELECT d.id, d.project_id, p.name AS project_name, d.title,
        COALESCE(d.decision,'') || ' ' || COALESCE(d.rationale,'') AS body,
        d.decided_at AS recent_at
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
    const binds = [...[pattern, pattern, pattern], ...projectBinds, perEntity];
    const { results: rows } = await db
      .prepare(sql)
      .bind(...binds)
      .all<NamedRow>();
    for (const row of rows ?? []) {
      pushScored(results, {
        type: "decision",
        projectId: row.project_id,
        projectName: row.project_name,
        title: row.title ?? "Decision",
        body: row.body ?? "",
        recentAt: row.recent_at,
        query: query.q,
        href: `/projects/${row.project_id}?tab=Decisions`,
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
        COALESCE(c.exact_next_action,'') AS body,
        c.checkpoint_at AS recent_at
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
      perEntity,
    ];
    const { results: rows } = await db
      .prepare(sql)
      .bind(...binds)
      .all<NamedRow>();
    for (const row of rows ?? []) {
      pushScored(results, {
        type: "checkpoint",
        projectId: row.project_id,
        projectName: row.project_name,
        title: row.title || "Checkpoint",
        body: row.body ?? "",
        recentAt: row.recent_at,
        query: query.q,
        href: `/projects/${row.project_id}?tab=Checkpoints`,
      });
    }
  }

  async function searchTasks(): Promise<void> {
    if (typeFilter && typeFilter !== "task") return;
    const sql = `
      SELECT t.id, t.project_id, p.name AS project_name, t.title, '' AS body,
        t.created_at AS recent_at
      FROM tasks t
      JOIN projects p ON p.id = t.project_id
      WHERE t.deleted_at IS NULL
        AND t.title LIKE ? ESCAPE '\\'
      ${archiveClause} ${projectClause}
      ORDER BY t.created_at DESC
      LIMIT ?
    `;
    const binds = [pattern, ...projectBinds, perEntity];
    const { results: rows } = await db
      .prepare(sql)
      .bind(...binds)
      .all<NamedRow>();
    for (const row of rows ?? []) {
      pushScored(results, {
        type: "task",
        projectId: row.project_id,
        projectName: row.project_name,
        title: row.title ?? "Task",
        body: "",
        recentAt: row.recent_at,
        query: query.q,
        href: `/projects/${row.project_id}?tab=Tasks`,
      });
    }
  }

  async function searchLinks(): Promise<void> {
    if (typeFilter && typeFilter !== "link") return;
    const sql = `
      SELECT l.id, l.project_id, p.name AS project_name,
        COALESCE(NULLIF(l.label,''), l.kind) AS title,
        COALESCE(l.label,'') || ' ' || l.url AS body,
        l.created_at AS recent_at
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
    const binds = [...[pattern, pattern, pattern], ...projectBinds, perEntity];
    const { results: rows } = await db
      .prepare(sql)
      .bind(...binds)
      .all<NamedRow>();
    for (const row of rows ?? []) {
      pushScored(results, {
        type: "link",
        projectId: row.project_id,
        projectName: row.project_name,
        title: row.title ?? "Link",
        body: row.body ?? "",
        recentAt: row.recent_at,
        query: query.q,
        href: `/projects/${row.project_id}?tab=Links`,
      });
    }
  }

  async function searchPrompts(): Promise<void> {
    if (typeFilter && typeFilter !== "prompt") return;
    let hasProjectCol = false;
    try {
      const { results: cols } = await db
        .prepare(`PRAGMA table_info(prompts)`)
        .all<{ name: string }>();
      hasProjectCol = (cols ?? []).some((c) => c.name === "project_id");
    } catch {
      hasProjectCol = false;
    }
    if (projectFilter && !hasProjectCol) return;
    const projectPromptClause =
      hasProjectCol && projectFilter ? "AND pr.project_id = ?" : "";
    const projectIdSelect = hasProjectCol
      ? "IFNULL(pr.project_id,'') AS project_id"
      : "'' AS project_id";
    const projectNameSelect = hasProjectCol
      ? "IFNULL(p.name, 'Prompt Lab') AS project_name"
      : "'Prompt Lab' AS project_name";
    const projectJoin = hasProjectCol
      ? "LEFT JOIN projects p ON p.id = pr.project_id"
      : "";
    const sql = `
      SELECT pr.id, ${projectIdSelect},
        ${projectNameSelect},
        pr.title, pr.body, pr.tags_json, pr.notes,
        c.name AS collection_name,
        COALESCE(pr.last_used_at, pr.last_copied_at, pr.updated_at) AS recent_at
      FROM prompts pr
      ${projectJoin}
      LEFT JOIN prompt_collections c ON c.id = pr.collection_id
      WHERE pr.deleted_at IS NULL
        AND pr.archived = 0
        AND (
          IFNULL(pr.title,'') LIKE ? ESCAPE '\\' OR
          pr.body LIKE ? ESCAPE '\\' OR
          IFNULL(pr.notes,'') LIKE ? ESCAPE '\\' OR
          IFNULL(pr.tags_json,'') LIKE ? ESCAPE '\\' OR
          IFNULL(c.name,'') LIKE ? ESCAPE '\\'
        )
        ${projectPromptClause}
      ORDER BY pr.updated_at DESC
      LIMIT ?
    `;
    const binds = hasProjectCol && projectFilter
      ? [pattern, pattern, pattern, pattern, pattern, projectFilter, perEntity]
      : [pattern, pattern, pattern, pattern, pattern, perEntity];
    const { results: rows } = await db
      .prepare(sql)
      .bind(...binds)
      .all<NamedRow>();
    for (const row of rows ?? []) {
      pushScored(results, {
        type: "prompt",
        projectId: row.project_id || "",
        projectName: row.project_name || "Prompt Lab",
        title: row.title || "(untitled prompt)",
        body: row.body ?? "",
        tags: parseTagsJson(row.tags_json),
        notes: row.notes ?? "",
        collection: row.collection_name ?? "",
        recentAt: row.recent_at,
        query: query.q,
        href: `/prompt-lab?prompt=${encodeURIComponent(row.id)}`,
      });
    }
  }

  await searchProjects();
  await searchTasks();
  await searchProjectNotes();
  await searchGlobalNotes();
  await searchPrompts();
  if (!typeFilter || typeFilter === "link") await searchLinks();
  if (!typeFilter || typeFilter === "decision") await searchDecisions();
  if (!typeFilter || typeFilter === "checkpoint") await searchCheckpoints();

  results.sort(compareSearchResults);
  return results.slice(0, limit);
}
