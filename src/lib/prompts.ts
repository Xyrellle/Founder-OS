/**
 * Prompt Lab — shared constants, target AI / category catalogs, enhancer modes.
 * Separate from project exchange (`founder-os-project/1`).
 */

export const PROMPT_EXCHANGE_SCHEMA = "founder-os-prompt/1" as const;

export const PROMPT_TARGET_AIS = [
  "Generic",
  "ChatGPT",
  "Claude",
  "Gemini",
  "Grok",
  "Codex",
  "Image",
  "Video",
  "Other",
] as const;

export type PromptTargetAi = (typeof PROMPT_TARGET_AIS)[number];

export const PROMPT_CATEGORIES = [
  "Coding",
  "Research",
  "Writing",
  "Business",
  "Image",
  "Video",
  "Agent",
  "System",
  "Productivity",
  "Other",
] as const;

export type PromptCategory = (typeof PROMPT_CATEGORIES)[number];

/** Enhancer modes — client + server prompt instructions. */
export const PROMPT_ENHANCE_MODES = [
  "clarity",
  "detailed",
  "concise",
  "structure",
  "constraints",
  "output_format",
  "coding",
  "research",
  "image",
  "agent_system",
] as const;

export type PromptEnhanceMode = (typeof PROMPT_ENHANCE_MODES)[number];

export const PROMPT_ENHANCE_MODE_LABELS: Record<PromptEnhanceMode, string> = {
  clarity: "Clarity",
  detailed: "Detailed",
  concise: "Concise",
  structure: "Structure",
  constraints: "Constraints",
  output_format: "Output format",
  coding: "Coding",
  research: "Research",
  image: "Image",
  agent_system: "Agent / system",
};

export function isPromptTargetAi(v: unknown): v is PromptTargetAi {
  return (
    typeof v === "string" &&
    (PROMPT_TARGET_AIS as readonly string[]).includes(v)
  );
}

export function isPromptCategory(v: unknown): v is PromptCategory {
  return (
    typeof v === "string" &&
    (PROMPT_CATEGORIES as readonly string[]).includes(v)
  );
}

export function isPromptEnhanceMode(v: unknown): v is PromptEnhanceMode {
  return (
    typeof v === "string" &&
    (PROMPT_ENHANCE_MODES as readonly string[]).includes(v)
  );
}

/** Normalize freeform tags: trim, drop empties, dedupe case-insensitive, cap count. */
export function normalizePromptTags(
  raw: unknown,
  maxTags = 20,
  maxLen = 40,
): string[] {
  if (!Array.isArray(raw)) return [];
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const t = item.trim().slice(0, maxLen);
    if (!t) continue;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
    if (out.length >= maxTags) break;
  }
  return out;
}

export function parseTagsJson(raw: string | null | undefined): string[] {
  if (!raw || !raw.trim()) return [];
  try {
    return normalizePromptTags(JSON.parse(raw) as unknown);
  } catch {
    return [];
  }
}

export function serializeTagsJson(tags: string[]): string {
  return JSON.stringify(normalizePromptTags(tags));
}

/** Build the /api/ai/assist message for Prompt Enhancer (no project inventory). */
export function buildPromptEnhanceMessage(input: {
  mode: PromptEnhanceMode;
  targetAi: PromptTargetAi | string;
  original: string;
  optionalContext?: string;
}): string {
  const parts = [
    `ENHANCE MODE: ${input.mode}`,
    `TARGET AI: ${input.targetAi}`,
    "",
    "ORIGINAL PROMPT:",
    input.original.trim(),
  ];
  const ctx = input.optionalContext?.trim();
  if (ctx) {
    parts.push("", "OPTIONAL CONTEXT:", ctx);
  }
  return parts.join("\n");
}

/** Enhancer V2 — multi-improvement selection + options. */
export const PROMPT_ENHANCE_OPTIONS = [
  "preserve_exact_wording",
  "add_suggestions",
  "explain_changes",
] as const;

export type PromptEnhanceOption = (typeof PROMPT_ENHANCE_OPTIONS)[number];

export function isPromptEnhanceOption(v: unknown): v is PromptEnhanceOption {
  return (
    typeof v === "string" &&
    (PROMPT_ENHANCE_OPTIONS as readonly string[]).includes(v)
  );
}

/** Build Enhancer V2 message (multi-mode + options). Backward-compatible with single mode. */
export function buildPromptEnhanceV2Message(input: {
  modes: PromptEnhanceMode[];
  targetAi: PromptTargetAi | string;
  original: string;
  optionalContext?: string;
  preserveExactWording?: boolean;
  addSuggestions?: boolean;
  explainChanges?: boolean;
}): string {
  const modes =
    input.modes.length > 0 ? input.modes : (["clarity"] as PromptEnhanceMode[]);
  const parts = [
    `ENHANCE MODES: ${modes.join(", ")}`,
    `TARGET AI: ${input.targetAi}`,
    `PRESERVE_EXACT_WORDING: ${input.preserveExactWording ? "yes" : "no"}`,
    `ADD_SUGGESTIONS: ${input.addSuggestions ? "yes" : "no"}`,
    `EXPLAIN_CHANGES: ${input.explainChanges ? "yes" : "no"}`,
    "",
    "RULES:",
    "- Never invent facts, credentials, API keys, or Founder OS project state.",
    "- Do not silently drop requirements from the original.",
    input.preserveExactWording
      ? "- Preserve exact wording where possible; only restructure/clarify around it."
      : "- You may rephrase for clarity while preserving intent.",
    input.explainChanges
      ? "- After the enhanced prompt, add a short section titled EXPLAIN CHANGES with bullet reasons."
      : "- Output the enhanced prompt only (no preamble), unless ADD_SUGGESTIONS is yes.",
    input.addSuggestions
      ? "- After the enhanced prompt (and explain section if any), add OPTIONAL SUGGESTIONS bullets the founder may accept or ignore."
      : "",
    "",
    "ORIGINAL PROMPT:",
    input.original.trim(),
  ].filter((line, idx, arr) => !(line === "" && arr[idx - 1] === ""));
  const ctx = input.optionalContext?.trim();
  if (ctx) {
    parts.push("", "OPTIONAL CONTEXT:", ctx);
  }
  return parts.join("\n");
}

/** Prompt Generator — goal → full prompt (distinct from Enhancer). */
export function buildPromptGenerateMessage(input: {
  goal: string;
  targetAi: PromptTargetAi | string;
  category?: PromptCategory | string;
  optionalContext?: string;
}): string {
  const parts = [
    `GENERATOR MODE: from_goal`,
    `TARGET AI: ${input.targetAi}`,
    `CATEGORY: ${input.category?.trim() || "Other"}`,
    "",
    "RULES:",
    "- Produce a complete, ready-to-use prompt (not tips about prompting).",
    "- Never invent credentials, secrets, or Founder OS project inventory/state.",
    "- If details are missing, use clearly marked placeholders like {{variable_name}}.",
    "- Output ONLY the generated prompt text (no preamble).",
    "",
    "GOAL:",
    input.goal.trim(),
  ];
  const ctx = input.optionalContext?.trim();
  if (ctx) {
    parts.push("", "OPTIONAL CONTEXT:", ctx);
  }
  return parts.join("\n");
}
