/**
 * Prompt Lab exchange — `founder-os-prompt/1`
 * Single prompt OR multi-prompt bundle. Separate from `founder-os-project/1`.
 * Never trust imported IDs for create; never silent overwrite.
 */

import {
  PROMPT_CATEGORIES,
  PROMPT_EXCHANGE_SCHEMA,
  PROMPT_TARGET_AIS,
  type PromptCategory,
  type PromptTargetAi,
} from "./prompts";
import {
  parseVariantsJson,
  serializeVariantsJson,
  type PromptVariantsMap,
} from "./promptVariants";
import { FIELD_LIMITS, type PromptDTO } from "./validation";

export { PROMPT_EXCHANGE_SCHEMA };

export type PromptExchangeItem = {
  promptId: string | null;
  title: string;
  body: string;
  target_ai: PromptTargetAi;
  category: PromptCategory;
  tags: string[];
  notes: string;
  pinned?: boolean;
  archived?: boolean;
  collection_name?: string | null;
  variants?: PromptVariantsMap;
};

export type PromptExchangePayload = PromptExchangeItem & {
  schema: typeof PROMPT_EXCHANGE_SCHEMA;
  /** AI-facing docs — importer ignores. */
  _instructions?: string;
};

export type PromptExchangeBundle = {
  schema: typeof PROMPT_EXCHANGE_SCHEMA;
  bundle: true;
  prompts: PromptExchangeItem[];
  _instructions?: string;
};

export type PromptExchangeAny = PromptExchangePayload | PromptExchangeBundle;

export const PROMPT_EXCHANGE_INSTRUCTIONS = `Founder OS Prompt Lab exchange (${PROMPT_EXCHANGE_SCHEMA}).
- Set schema exactly to "${PROMPT_EXCHANGE_SCHEMA}".
- Single: fields title, body (required), target_ai, category, tags[], notes; promptId null for create.
- Bundle: { schema, bundle: true, prompts: [ ...same fields ] }.
- Create-mode: promptId null (Founder OS assigns IDs on save). Never trust imported IDs for create.
- Update-mode: set promptId to an existing prompt UUID from an export; UI requires explicit Replace.
- Optional variants: object keyed by ChatGPT/Claude/Gemini/Grok/Codex/Image/Video (not Generic).
- Optional collection_name (flat folder name).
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
    collection_name: null,
    variants: {},
    _instructions: PROMPT_EXCHANGE_INSTRUCTIONS,
  };
}

function itemFromPrompt(
  prompt: PromptDTO,
  collectionName?: string | null,
): PromptExchangeItem {
  return {
    promptId: prompt.id,
    title: prompt.title,
    body: prompt.body,
    target_ai: prompt.target_ai,
    category: prompt.category,
    tags: [...prompt.tags],
    notes: prompt.notes,
    pinned: prompt.pinned,
    archived: prompt.archived,
    collection_name: collectionName ?? null,
    variants: { ...prompt.variants },
  };
}

export function serializePromptExchange(
  prompt: PromptDTO,
  opts?: { includeInstructions?: boolean; collectionName?: string | null },
): PromptExchangePayload {
  const payload: PromptExchangePayload = {
    schema: PROMPT_EXCHANGE_SCHEMA,
    ...itemFromPrompt(prompt, opts?.collectionName),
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

export function serializePromptBundle(
  prompts: PromptDTO[],
  opts?: {
    includeInstructions?: boolean;
    collectionNames?: Record<string, string | null | undefined>;
  },
): PromptExchangeBundle {
  const bundle: PromptExchangeBundle = {
    schema: PROMPT_EXCHANGE_SCHEMA,
    bundle: true,
    prompts: prompts.map((p) =>
      itemFromPrompt(p, opts?.collectionNames?.[p.id] ?? null),
    ),
  };
  if (opts?.includeInstructions !== false) {
    bundle._instructions = PROMPT_EXCHANGE_INSTRUCTIONS;
  }
  return bundle;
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
  const variantKeys = Object.keys(prompt.variants ?? {});
  if (variantKeys.length) {
    lines.push("", "## Variants");
    for (const k of variantKeys) {
      lines.push("", `### ${k}`, "", prompt.variants[k as PromptTargetAi] ?? "");
    }
  }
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
  | {
      ok: true;
      kind: "single";
      payload: PromptExchangePayload;
      items: PromptExchangeItem[];
      warnings: string[];
    }
  | {
      ok: true;
      kind: "bundle";
      bundle: PromptExchangeBundle;
      items: PromptExchangeItem[];
      warnings: string[];
    }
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

function parseItem(
  rec: Record<string, unknown>,
  index: number,
): { ok: true; item: PromptExchangeItem; warnings: string[] } | { ok: false; error: string; details?: unknown } {
  const warnings: string[] = [];
  const label = index >= 0 ? `prompts[${index}]` : "prompt";

  const body = typeof rec.body === "string" ? rec.body : "";
  if (!body.trim()) {
    return { ok: false, error: `${label}.body is required`, details: { body: "Required" } };
  }
  if (body.length > FIELD_LIMITS.promptBody) {
    return {
      ok: false,
      error: `${label}.body exceeds ${FIELD_LIMITS.promptBody} characters`,
      details: { body: `Max ${FIELD_LIMITS.promptBody}` },
    };
  }

  const title = typeof rec.title === "string" ? rec.title.trim() : "";
  if (title.length > FIELD_LIMITS.promptTitle) {
    return {
      ok: false,
      error: `${label}.title exceeds ${FIELD_LIMITS.promptTitle} characters`,
      details: { title: `Max ${FIELD_LIMITS.promptTitle}` },
    };
  }

  let target_ai = asTargetAi(rec.target_ai) ?? ("Generic" as PromptTargetAi);
  if (rec.target_ai != null && !asTargetAi(rec.target_ai)) {
    warnings.push(`${label}: unknown target_ai "${String(rec.target_ai)}" → Generic`);
    target_ai = "Generic";
  }

  let category = asCategory(rec.category) ?? ("Other" as PromptCategory);
  if (rec.category != null && !asCategory(rec.category)) {
    warnings.push(`${label}: unknown category "${String(rec.category)}" → Other`);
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
        error: `${label}: tag exceeds ${FIELD_LIMITS.promptTag} characters`,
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
        error: `${label}: at most ${FIELD_LIMITS.promptTagsMax} tags`,
        details: { tags: `Max ${FIELD_LIMITS.promptTagsMax}` },
      };
    }
  }

  const notes = typeof rec.notes === "string" ? rec.notes : "";
  if (notes.length > FIELD_LIMITS.promptNotes) {
    return {
      ok: false,
      error: `${label}.notes exceeds ${FIELD_LIMITS.promptNotes} characters`,
      details: { notes: `Max ${FIELD_LIMITS.promptNotes}` },
    };
  }

  let promptId: string | null = null;
  if (rec.promptId === null || rec.promptId === undefined || rec.promptId === "") {
    promptId = null;
  } else if (typeof rec.promptId === "string") {
    promptId = rec.promptId.trim() || null;
  } else {
    return { ok: false, error: `${label}.promptId must be string or null` };
  }

  let collection_name: string | null = null;
  if (typeof rec.collection_name === "string") {
    collection_name = rec.collection_name.trim().slice(0, 120) || null;
  }

  let variants: PromptVariantsMap = {};
  if (rec.variants != null) {
    if (typeof rec.variants === "string") {
      variants = parseVariantsJson(rec.variants);
    } else if (typeof rec.variants === "object" && !Array.isArray(rec.variants)) {
      variants = parseVariantsJson(JSON.stringify(rec.variants));
    } else {
      warnings.push(`${label}: ignored invalid variants`);
    }
  }

  // Validate variant body lengths
  for (const [k, v] of Object.entries(variants)) {
    if (v && v.length > FIELD_LIMITS.promptBody) {
      return {
        ok: false,
        error: `${label}.variants.${k} exceeds ${FIELD_LIMITS.promptBody} characters`,
      };
    }
  }

  return {
    ok: true,
    item: {
      promptId,
      title,
      body,
      target_ai,
      category,
      tags,
      notes,
      pinned: rec.pinned === true,
      archived: rec.archived === true,
      collection_name,
      variants,
    },
    warnings,
  };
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

  // Bundle
  if (rec.bundle === true) {
    if (!Array.isArray(rec.prompts)) {
      return { ok: false, error: "bundle.prompts must be an array" };
    }
    if (rec.prompts.length === 0) {
      return { ok: false, error: "bundle.prompts is empty" };
    }
    if (rec.prompts.length > 50) {
      return { ok: false, error: "bundle supports at most 50 prompts" };
    }
    const items: PromptExchangeItem[] = [];
    const warnings: string[] = [];
    for (let i = 0; i < rec.prompts.length; i++) {
      const entry = rec.prompts[i];
      if (!entry || typeof entry !== "object" || Array.isArray(entry)) {
        return { ok: false, error: `prompts[${i}] must be an object` };
      }
      const one = parseItem(entry as Record<string, unknown>, i);
      if (!one.ok) return one;
      items.push(one.item);
      warnings.push(...one.warnings);
    }
    // Duplicate detection by title+body hash (preview helper)
    const seenKeys = new Map<string, number>();
    items.forEach((it, idx) => {
      const key = `${it.title.trim().toLowerCase()}::${it.body.trim()}`;
      if (seenKeys.has(key)) {
        warnings.push(
          `Possible duplicate in bundle: prompts[${seenKeys.get(key)}] and prompts[${idx}] share title+body`,
        );
      } else {
        seenKeys.set(key, idx);
      }
    });
    return {
      ok: true,
      kind: "bundle",
      bundle: {
        schema: PROMPT_EXCHANGE_SCHEMA,
        bundle: true,
        prompts: items,
      },
      items,
      warnings,
    };
  }

  // Single
  const one = parseItem(rec, -1);
  if (!one.ok) return one;
  const payload: PromptExchangePayload = {
    schema: PROMPT_EXCHANGE_SCHEMA,
    ...one.item,
  };
  return {
    ok: true,
    kind: "single",
    payload,
    items: [one.item],
    warnings: one.warnings,
  };
}

export type ImportDuplicateHint = {
  index: number;
  reason: "same_id" | "same_title_body";
  existingId?: string;
};

export function detectImportDuplicates(
  items: PromptExchangeItem[],
  existing: PromptDTO[],
): ImportDuplicateHint[] {
  const hints: ImportDuplicateHint[] = [];
  const byId = new Map(existing.map((p) => [p.id, p]));
  const byTitleBody = new Map(
    existing.map((p) => [
      `${p.title.trim().toLowerCase()}::${p.body.trim()}`,
      p,
    ]),
  );
  items.forEach((it, index) => {
    if (it.promptId && byId.has(it.promptId)) {
      hints.push({
        index,
        reason: "same_id",
        existingId: it.promptId,
      });
    }
    const key = `${it.title.trim().toLowerCase()}::${it.body.trim()}`;
    const match = byTitleBody.get(key);
    if (match && match.id !== it.promptId) {
      hints.push({
        index,
        reason: "same_title_body",
        existingId: match.id,
      });
    }
  });
  return hints;
}

export function promptCopyForAi(prompt: PromptDTO, target?: PromptTargetAi): string {
  const body =
    target && target !== "Generic" && prompt.variants?.[target]
      ? prompt.variants[target]!
      : prompt.body;
  return [
    `Target AI: ${target ?? prompt.target_ai}`,
    `Category: ${prompt.category}`,
    "",
    body,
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

export function variantsToExchangeJson(variants: PromptVariantsMap): string {
  return serializeVariantsJson(variants);
}
