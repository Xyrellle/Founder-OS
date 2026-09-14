import { z } from "zod";

export const SEARCH_RESULT_TYPES = [
  "project",
  "note",
  "decision",
  "checkpoint",
  "task",
  "link",
  "prompt",
] as const;

export type SearchResultType = (typeof SEARCH_RESULT_TYPES)[number];

/** UI scopes for Premium Search / Global Search (3F). */
export const SEARCH_SCOPES = ["", "project", "task", "note", "prompt"] as const;
export type SearchScope = (typeof SEARCH_SCOPES)[number];

export type SearchResultDTO = {
  type: SearchResultType;
  projectId: string;
  projectName: string;
  title: string;
  snippet: string;
  href: string;
  /** Ranking score (higher = better). Optional for backward compat. */
  score?: number;
  /** Matched field hint for highlight (title|tags|body|notes|collection). */
  matchField?: "title" | "tags" | "body" | "notes" | "collection" | "other";
};

/** Escape LIKE wildcards so user input is matched literally. */
export function escapeLikePattern(raw: string): string {
  return raw.replace(/\\/g, "\\\\").replace(/%/g, "\\%").replace(/_/g, "\\_");
}

export const searchQuerySchema = z.object({
  q: z.string().trim(),
  type: z.enum(SEARCH_RESULT_TYPES).optional(),
  projectId: z.string().uuid().optional(),
  limit: z.coerce.number().int().min(1).max(50).optional().default(25),
});

export type SearchQueryInput = z.infer<typeof searchQuerySchema>;

export function parseSearchParams(
  params: URLSearchParams,
):
  | { ok: true; data: SearchQueryInput }
  | { ok: false; error: string; details?: unknown } {
  const raw = {
    q: params.get("q") ?? "",
    type: params.get("type") || undefined,
    projectId: params.get("projectId") || undefined,
    limit: params.get("limit") ?? undefined,
  };
  const parsed = searchQuerySchema.safeParse(raw);
  if (!parsed.success) {
    return {
      ok: false,
      error: "Validation failed",
      details: parsed.error.flatten(),
    };
  }
  if (parsed.data.q.length === 0) {
    return { ok: false, error: "Query q is required and must be non-empty" };
  }
  return { ok: true, data: parsed.data };
}

export function snippetAround(
  text: string,
  query: string,
  radius = 80,
): string {
  const hay = text.replace(/\s+/g, " ").trim();
  if (!hay) return "";
  const idx = hay.toLowerCase().indexOf(query.toLowerCase());
  if (idx < 0) {
    return hay.length <= radius * 2 ? hay : `${hay.slice(0, radius * 2)}…`;
  }
  const start = Math.max(0, idx - radius);
  const end = Math.min(hay.length, idx + query.length + radius);
  const prefix = start > 0 ? "…" : "";
  const suffix = end < hay.length ? "…" : "";
  return `${prefix}${hay.slice(start, end)}${suffix}`;
}

/**
 * Ranking (3F): exact title → strong title → tags → body → light recent usage.
 * Returns score 0–110 and which field matched strongest.
 */
export function scoreSearchMatch(input: {
  query: string;
  title: string;
  body?: string;
  tags?: string[];
  notes?: string;
  collection?: string;
  /** ISO timestamp — light recency bonus */
  recentAt?: string | null;
}): { score: number; matchField: SearchResultDTO["matchField"] } {
  const q = input.query.trim().toLowerCase();
  if (!q) return { score: 0, matchField: "other" };

  const title = (input.title ?? "").trim();
  const titleLower = title.toLowerCase();
  let score = 0;
  let matchField: SearchResultDTO["matchField"] = "other";

  if (titleLower === q) {
    score = 100;
    matchField = "title";
  } else if (titleLower.startsWith(q)) {
    score = 80;
    matchField = "title";
  } else if (titleLower.includes(q)) {
    score = 60;
    matchField = "title";
  }

  const tags = input.tags ?? [];
  if (tags.some((t) => t.toLowerCase().includes(q))) {
    if (score < 45) {
      score = 45;
      matchField = "tags";
    } else {
      score += 5;
    }
  }

  const collection = (input.collection ?? "").toLowerCase();
  if (collection && collection.includes(q)) {
    if (score < 42) {
      score = 42;
      matchField = "collection";
    } else {
      score += 3;
    }
  }

  const notes = (input.notes ?? "").toLowerCase();
  if (notes.includes(q)) {
    if (score < 35) {
      score = 35;
      matchField = "notes";
    } else {
      score += 2;
    }
  }

  const body = (input.body ?? "").toLowerCase();
  if (body.includes(q)) {
    if (score < 30) {
      score = 30;
      matchField = "body";
    } else {
      score += 2;
    }
  }

  // Light recent usage bonus (0–10)
  if (input.recentAt) {
    const t = Date.parse(input.recentAt);
    if (Number.isFinite(t)) {
      const days = (Date.now() - t) / (1000 * 60 * 60 * 24);
      if (days < 1) score += 10;
      else if (days < 7) score += 6;
      else if (days < 30) score += 3;
      else if (days < 90) score += 1;
    }
  }

  return { score, matchField };
}

/** Highlight query occurrences in plain text (safe for React text nodes). */
export function highlightSegments(
  text: string,
  query: string,
): { text: string; hit: boolean }[] {
  const q = query.trim();
  if (!q || !text) return [{ text, hit: false }];
  const lower = text.toLowerCase();
  const needle = q.toLowerCase();
  const parts: { text: string; hit: boolean }[] = [];
  let i = 0;
  while (i < text.length) {
    const idx = lower.indexOf(needle, i);
    if (idx < 0) {
      parts.push({ text: text.slice(i), hit: false });
      break;
    }
    if (idx > i) parts.push({ text: text.slice(i, idx), hit: false });
    parts.push({ text: text.slice(idx, idx + q.length), hit: true });
    i = idx + q.length;
  }
  return parts.length ? parts : [{ text, hit: false }];
}

export function compareSearchResults(
  a: SearchResultDTO,
  b: SearchResultDTO,
): number {
  const sa = a.score ?? 0;
  const sb = b.score ?? 0;
  if (sb !== sa) return sb - sa;
  return (a.title || "").localeCompare(b.title || "");
}
