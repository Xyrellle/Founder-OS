import { z } from "zod";

export const SEARCH_RESULT_TYPES = [
  "project",
  "note",
  "decision",
  "checkpoint",
  "task",
  "link",
] as const;

export type SearchResultType = (typeof SEARCH_RESULT_TYPES)[number];

export type SearchResultDTO = {
  type: SearchResultType;
  projectId: string;
  projectName: string;
  title: string;
  snippet: string;
  href: string;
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
