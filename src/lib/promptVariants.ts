/**
 * AI-specific variants as additive overlays on a single prompt record.
 * Base/generic body stays in `body`; variants_json holds per-target overrides.
 * Prefer overlays over duplicating full independent records.
 */

import {
  PROMPT_TARGET_AIS,
  type PromptTargetAi,
} from "./prompts";

export type PromptVariantsMap = Partial<Record<PromptTargetAi, string>>;

const VARIANT_TARGETS = PROMPT_TARGET_AIS.filter((t) => t !== "Generic");

export function parseVariantsJson(
  raw: string | null | undefined,
): PromptVariantsMap {
  if (!raw || !raw.trim()) return {};
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
      return {};
    }
    const out: PromptVariantsMap = {};
    for (const key of Object.keys(parsed as object)) {
      if (!(PROMPT_TARGET_AIS as readonly string[]).includes(key)) continue;
      if (key === "Generic") continue;
      const val = (parsed as Record<string, unknown>)[key];
      if (typeof val === "string" && val.trim()) {
        out[key as PromptTargetAi] = val;
      }
    }
    return out;
  } catch {
    return {};
  }
}

export function serializeVariantsJson(map: PromptVariantsMap): string {
  const clean: Record<string, string> = {};
  for (const key of VARIANT_TARGETS) {
    const v = map[key];
    if (typeof v === "string" && v.trim()) clean[key] = v;
  }
  return JSON.stringify(clean);
}

/** Effective body for a target: variant overlay if present, else base body. */
export function resolveVariantBody(
  baseBody: string,
  variants: PromptVariantsMap,
  target: PromptTargetAi | string,
): string {
  if (target === "Generic" || !(target in variants)) return baseBody;
  const overlay = variants[target as PromptTargetAi];
  return overlay && overlay.trim() ? overlay : baseBody;
}

export function listVariantTargets(
  variants: PromptVariantsMap,
): PromptTargetAi[] {
  return VARIANT_TARGETS.filter((t) => {
    const v = variants[t];
    return typeof v === "string" && v.trim().length > 0;
  });
}

export { VARIANT_TARGETS };
