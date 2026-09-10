/**
 * Sequential free-only AI router.
 * Order: CF primary → CF secondary → Groq → OpenRouter → local D1.
 * Stop on first success. Never blast providers in parallel.
 */

import {
  ALLOW_PAID_AI,
  EXTERNAL_CONTEXT_MAX_CHARS,
  fallbackLabelFor,
  lockedFreeModelList,
  type FreeProviderId,
} from "./models";
import { buildLocalFallbackText } from "./localFallback";
import {
  runCloudflarePrimary,
  runCloudflareSecondary,
  type ProviderResult,
} from "./providers/cloudflare";
import { hasGroqKey, runGroq } from "./providers/groq";
import { hasOpenRouterKey, runOpenRouter } from "./providers/openrouter";
import { textToSseStream } from "./sse";
import type { ChatMessage, RouterRequest, RouterSuccess } from "./types";

if (ALLOW_PAID_AI !== false) {
  throw new Error("ALLOW_PAID_AI must be false");
}

/** Ensure locked free models are valid at module load. */
lockedFreeModelList();

export type { RouterRequest, RouterSuccess };

/**
 * Route an assist request through free providers, then local fallback.
 * Always returns a success stream (local fallback is last resort).
 */
export async function routeAssist(
  req: RouterRequest,
): Promise<RouterSuccess> {
  const cfMessages = req.messages;
  const externalMessages = minimizeMessagesForExternal(req.messages);

  let skipCloudflare = false;

  // Temporary probe flag: force CF skip so Groq/OpenRouter failover can be verified.
  // Set FOUNDER_OS_AI_FORCE_SKIP_CF=1 only for short probes; leave unset/0 in normal prod.
  if (req.env.FOUNDER_OS_AI_FORCE_SKIP_CF === "1") {
    skipCloudflare = true;
  }

  // 1) Cloudflare primary
  if (req.env.AI && !skipCloudflare) {
    const result = await runCloudflarePrimary(req.env, cfMessages, {
      stream: req.stream,
    });
    const handled = handleProvider(result);
    if (handled.ok) return handled;
    if (handled.skipCloudflare) skipCloudflare = true;
  }

  // 2) Cloudflare secondary (skip if daily neuron exhaustion)
  if (req.env.AI && !skipCloudflare) {
    const result = await runCloudflareSecondary(req.env, cfMessages, {
      stream: req.stream,
    });
    const handled = handleProvider(result);
    if (handled.ok) return handled;
    if (handled.skipCloudflare) skipCloudflare = true;
  }

  // 3) Groq (skip silently if secret missing)
  if (hasGroqKey(req.env)) {
    const result = await runGroq(req.env, externalMessages, {
      stream: req.stream,
    });
    const handled = handleProvider(result);
    if (handled.ok) return handled;
  }

  // 4) OpenRouter free only
  if (hasOpenRouterKey(req.env)) {
    const result = await runOpenRouter(req.env, externalMessages, {
      stream: req.stream,
    });
    const handled = handleProvider(result);
    if (handled.ok) return handled;
  }

  // 5) Local deterministic D1 fallback — always useful when data loaded
  const text = buildLocalFallbackText({
    scope: req.scope,
    mode: req.mode,
    message: req.message,
    history: req.history,
    project: req.projectBundle,
    globalProjects: req.globalProjects,
  });
  return {
    ok: true,
    provider: "local",
    stream: textToSseStream(text),
    fallbackLabel: fallbackLabelFor("local"),
  };
}

function handleProvider(
  result: ProviderResult,
): RouterSuccess | { ok: false; skipCloudflare?: boolean } {
  if (result.ok) {
    return {
      ok: true,
      provider: result.provider,
      stream: result.stream,
      fallbackLabel: fallbackLabelFor(result.provider),
    };
  }
  return {
    ok: false,
    skipCloudflare: Boolean(result.failure.skipCloudflare),
  };
}

/** Shrink system+user context for external providers; never include secrets. */
export function minimizeMessagesForExternal(
  messages: ChatMessage[],
): ChatMessage[] {
  return messages.map((m, idx) => {
    // Keep system short; trim the last user data block hardest.
    if (m.role === "system") {
      return { ...m, content: clip(m.content, 2_500) };
    }
    if (m.role === "user" && idx === messages.length - 1) {
      return { ...m, content: clip(m.content, EXTERNAL_CONTEXT_MAX_CHARS) };
    }
    return { ...m, content: clip(m.content, 800) };
  });
}

function clip(text: string, max: number): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max)}\n…[truncated for external provider]`;
}

/** Test helper: which remote steps would run given env secrets / AI binding. */
export function listEligibleProviders(env: Env): FreeProviderId[] {
  const out: FreeProviderId[] = [];
  const skipCf = env.FOUNDER_OS_AI_FORCE_SKIP_CF === "1";
  if (env.AI && !skipCf) {
    out.push("cloudflare", "cloudflare-secondary");
  }
  if (hasGroqKey(env)) out.push("groq");
  if (hasOpenRouterKey(env)) out.push("openrouter");
  out.push("local");
  return out;
}
