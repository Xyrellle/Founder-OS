/**
 * Founder OS free-only AI model lock.
 * ALLOW_PAID_AI is a hard guard — never route to paid CF / non-:free models.
 */

import { FOUNDER_OS_AI_MODEL } from "../../src/lib/ai";

/** Hard guard. Must remain false in this product build. */
export const ALLOW_PAID_AI = false as const;

/** Locked free routing order (sequential; stop on first success). */
export const FREE_AI_MODELS = {
  /** Cloudflare primary — Workers Free eligible. */
  cloudflarePrimary: FOUNDER_OS_AI_MODEL,
  /** Cloudflare secondary — CF docs: Workers Free eligible. */
  cloudflareSecondary: "@cf/google/gemma-4-26b-a4b-it",
  /** Groq Free Plan — OpenAI-compatible. */
  groq: "llama-3.1-8b-instant",
  /**
   * OpenRouter free router ONLY.
   * Never non-:free / paid OpenRouter model ids.
   */
  openrouter: "openrouter/free",
} as const;

export type FreeProviderId =
  | "cloudflare"
  | "cloudflare-secondary"
  | "groq"
  | "openrouter"
  | "local";

/** Timeouts waiting for first useful token (ms). Tunable. */
export const PROVIDER_FIRST_TOKEN_TIMEOUT_MS = {
  cloudflare: 7_000,
  groq: 6_500,
  openrouter: 8_500,
} as const;

/** Max tokens for free remote providers. */
export const FREE_AI_MAX_TOKENS = 700;

/** Smaller context budget for external (non-CF) providers. */
export const EXTERNAL_CONTEXT_MAX_CHARS = 6_000;

/** Substrings that must never appear as selected model ids when ALLOW_PAID_AI is false. */
export const PAID_MODEL_DENYLIST = [
  "kimi-k2.6",
  "kimi-k2.7-code",
  "kimi-k2",
  "glm-5.2",
  "glm-5.3",
  "deepseek-v4",
] as const;

export function assertFreeModelId(modelId: string): void {
  if (ALLOW_PAID_AI) return;
  const lower = modelId.toLowerCase();
  for (const deny of PAID_MODEL_DENYLIST) {
    if (lower.includes(deny)) {
      throw new Error(`Paid model blocked by ALLOW_PAID_AI: ${modelId}`);
    }
  }
  // OpenRouter: only the free router (or explicit :free suffix) is allowed.
  if (lower.startsWith("openrouter/") && lower !== "openrouter/free") {
    if (!lower.endsWith(":free")) {
      throw new Error(`Non-free OpenRouter model blocked: ${modelId}`);
    }
  }
}

export function fallbackLabelFor(provider: FreeProviderId): string | undefined {
  switch (provider) {
    case "cloudflare":
      return undefined; // no label on CF primary success
    case "cloudflare-secondary":
      return "Free fallback · Cloudflare";
    case "groq":
      return "Free fallback · Groq";
    case "openrouter":
      return "Free fallback · OpenRouter";
    case "local":
      return "Using saved Founder OS data";
  }
}

/** Compile-time + runtime sanity: primary matches shared constant. */
export function lockedFreeModelList(): readonly string[] {
  assertFreeModelId(FREE_AI_MODELS.cloudflarePrimary);
  assertFreeModelId(FREE_AI_MODELS.cloudflareSecondary);
  assertFreeModelId(FREE_AI_MODELS.groq);
  assertFreeModelId(FREE_AI_MODELS.openrouter);
  return [
    FREE_AI_MODELS.cloudflarePrimary,
    FREE_AI_MODELS.cloudflareSecondary,
    FREE_AI_MODELS.groq,
    FREE_AI_MODELS.openrouter,
  ];
}
