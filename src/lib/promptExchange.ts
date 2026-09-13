/**
 * Prompt Lab exchange — `founder-os-prompt/1`
 * Separate from project exchange (`founder-os-project/1`).
 */

import {
  PROMPT_CATEGORIES,
  PROMPT_EXCHANGE_SCHEMA,
  PROMPT_TARGET_AIS,
  type PromptCategory,
  type PromptTargetAi,
} from "./prompts";
import { FIELD_LIMITS, type PromptDTO } from "./validation";

export { PROMPT_EXCHANGE_SCHEMA };

export type PromptExchangePayload = {
  schema: typeof PROMPT_EXCHANGE_SCHEMA;
  promptId: string | null;
  title: string;
  body: string;
  target_ai: PromptTargetAi;
  category: PromptCategory;
  tags: string[];
  notes: string;
  pinned?: boolean;
  archived?: boolean;
  /** AI-facing docs — importer ignores. */
  _instructions?: string;
};

export const PROMPT_EXCHANGE_INSTRUCTIONS = `Founder OS Prompt Lab exchange (${PROMPT_EXCHANGE_SCHEMA}).
- Set schema exactly to "${PROMPT_EXCHANGE_SCHEMA}".
- Create-mode: promptId null (Founder OS assigns IDs on save).
- Update-mode: set promptId to an existing prompt UUID from an export.
- Fields: title, body (required), target_ai, category, tags[], notes.
- target_ai one of: ${PROMPT_TARGET_AIS.join(", ")}.
- category one of: ${PROMPT_CATEGORIES.join(", ")}.
- No secrets / JWTs / API keys.
- Importer ignores _instructions.`;

export function buildBlankPromptExchangeJson(): PromptExchangePayload {
  return {
    schema: PROMPT_EXCHANGE_SCHEMA,
    promptId: null,
    title: "",
    body: "",
    target_ai: "Generic",
    category: "Other",
    tags: [],
    notes: "",
    pinned: false,
    archived: false,
    _instructions: PROMPT_EXCHANGE_INSTRUCTIONS,
  };
}

export function serializePromptExchange(
  prompt: PromptDTO,
  opts?: { includeInstructions?: boolean },
): PromptExchangePayload {
  const payload: PromptExchangePayload = {
    schema: PROMPT_EXCHANGE_SCHEMA,
    promptId: prompt.id,
    title: prompt.title,
    body: prompt.body,
    target_ai: prompt.target_ai,
    category: prompt.category,
    tags: [...prompt.tags],
    notes: prompt.notes,
    pinned: prompt.pinned,
    archived: prompt.archived,
  };
  if (opts?.includeInstructions !== false) {
    payload._instructions = PROMPT_EXCHANGE_INSTRUCTIONS;
  }
  return payload;
}

export function serializePromptExchangeJson(
  prompt: PromptDTO,
  pretty = true,
): string {
  const payload = serializePromptExchange(prompt);
  return pretty ? JSON.stringify(payload, null, 2) : JSON.stringify(payload);
}

export function serializePromptMarkdown(prompt: PromptDTO): string {
  const lines = [
    `# ${prompt.title.trim() || "Untitled prompt"}`,
    "",
    `Schema: ${PROMPT_EXCHANGE_SCHEMA}`,
    `Prompt ID: ${prompt.id}`,
    `Target AI: ${prompt.target_ai}`,
    `Category: ${prompt.category}`,
    `Tags: ${prompt.tags.length ? prompt.tags.join(", ") : "(none)"}`,
    `Pinned: ${prompt.pinned ? "yes" : "no"}`,
    `Archived: ${prompt.archived ? "yes" : "no"}`,
    "",
    "## Body",
    "",
    prompt.body,
  ];
  if (prompt.notes.trim()) {
    lines.push("", "## Notes", "", prompt.notes);
  }
  lines.push(
    "",
    "---",
    "Exchange note: paste into an AI as context, or re-import via Prompt Lab Import.",
  );
  return lines.join("\n");
}

export type PromptExchangeParseResult =
  | { ok: true; payload: PromptExchangePayload; warnings: string[] }
  | { ok: false; error: string; details?: unknown };

function asTargetAi(v: unknown): PromptTargetAi | null {
  if (typeof v !== "string") return null;
  return (PROMPT_TARGET_AIS as readonly string[]).includes(v)
    ? (v as PromptTargetAi)
    : null;
}

function asCategory(v: unknown): PromptCategory | null {
  if (typeof v !== "string") return null;
  return (PROMPT_CATEGORIES as readonly string[]).includes(v)
    ? (v as PromptCategory)
    : null;
}

export function parsePromptExchangeJson(raw: string): PromptExchangeParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "Invalid JSON" };
  }
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    return { ok: false, error: "Expected a JSON object" };
  }
  const rec = parsed as Record<string, unknown>;
  if (rec.schema !== PROMPT_EXCHANGE_SCHEMA) {
    return {
      ok: false,
      error: `Expected schema "${PROMPT_EXCHANGE_SCHEMA}"`,
      details: { schema: rec.schema ?? null },
    };
  }

  const warnings: string[] = [];
  const body = typeof rec.body === "string" ? rec.body : "";
  if (!body.trim()) {
    return { ok: false, error: "body is required", details: { body: "Required" } };
  }
  if (body.length > FIELD_LIMITS.promptBody) {
    return {
      ok: false,
      error: `body exceeds ${FIELD_LIMITS.promptBody} characters`,
      details: { body: `Max ${FIELD_LIMITS.promptBody}` },
    };
  }

  const title = typeof rec.title === "string" ? rec.title.trim() : "";
  if (title.length > FIELD_LIMITS.promptTitle) {
    return {
      ok: false,
      error: `title exceeds ${FIELD_LIMITS.promptTitle} characters`,
      details: { title: `Max ${FIELD_LIMITS.promptTitle}` },
    };
  }

  let target_ai = asTargetAi(rec.target_ai) ?? ("Generic" as PromptTargetAi);
  if (rec.target_ai != null && !asTargetAi(rec.target_ai)) {
    warnings.push(`Unknown target_ai "${String(rec.target_ai)}" → Generic`);
    target_ai = "Generic";
  }

  let category = asCategory(rec.category) ?? ("Other" as PromptCategory);
  if (rec.category != null && !asCategory(rec.category)) {
    warnings.push(`Unknown category "${String(rec.category)}" → Other`);
    category = "Other";
  }

  const tagsRaw = Array.isArray(rec.tags) ? rec.tags : [];
  const tags: string[] = [];
  const seen = new Set<string>();
  for (const item of tagsRaw) {
    if (typeof item !== "string") continue;
    const t = item.trim();
    if (!t) continue;
    if (t.length > FIELD_LIMITS.promptTag) {
      return {
        ok: false,
        error: `tag exceeds ${FIELD_LIMITS.promptTag} characters`,
        details: { tags: t },
      };
    }
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    tags.push(t);
    if (tags.length > FIELD_LIMITS.promptTagsMax) {
      return {
        ok: false,
        error: `at most ${FIELD_LIMITS.promptTagsMax} tags`,
        details: { tags: `Max ${FIELD_LIMITS.promptTagsMax}` },
      };
    }
  }

  const notes = typeof rec.notes === "string" ? rec.notes : "";
  if (notes.length > FIELD_LIMITS.promptNotes) {
    return {
      ok: false,
      error: `notes exceeds ${FIELD_LIMITS.promptNotes} characters`,
      details: { notes: `Max ${FIELD_LIMITS.promptNotes}` },
    };
  }

  let promptId: string | null = null;
  if (rec.promptId === null || rec.promptId === undefined || rec.promptId === "") {
    promptId = null;
  } else if (typeof rec.promptId === "string") {
    promptId = rec.promptId.trim() || null;
  } else {
    return { ok: false, error: "promptId must be string or null" };
  }

  const payload: PromptExchangePayload = {
    schema: PROMPT_EXCHANGE_SCHEMA,
    promptId,
    title,
    body,
    target_ai,
    category,
    tags,
    notes,
    pinned: rec.pinned === true,
    archived: rec.archived === true,
  };

  return { ok: true, payload, warnings };
}

export function promptCopyForAi(prompt: PromptDTO): string {
  return [
    `Target AI: ${prompt.target_ai}`,
    `Category: ${prompt.category}`,
    "",
    prompt.body,
  ].join("\n");
}

export function slugPromptFilename(title: string): string {
  const base = title
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48);
  return `${base || "prompt"}-founder-os-prompt.json`;
}
