import {
  assertFreeModelId,
  FREE_AI_MAX_TOKENS,
  FREE_AI_MODELS,
  PROVIDER_FIRST_TOKEN_TIMEOUT_MS,
} from "../models";
import { classifyHttpError, classifyThrown } from "../providerErrors";
import {
  awaitFirstUsefulToken,
  openAiSseToFounderSse,
  textToSseStream,
} from "../sse";
import { extractAiText } from "../extract";
import type { ChatMessage, ProviderResult } from "./cloudflare";

const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";

export function hasOpenRouterKey(env: Env): boolean {
  return Boolean(env.OPENROUTER_API_KEY && env.OPENROUTER_API_KEY.trim());
}

export async function runOpenRouter(
  env: Env,
  messages: ChatMessage[],
  opts: { stream: boolean },
): Promise<ProviderResult> {
  const key = env.OPENROUTER_API_KEY?.trim();
  if (!key) {
    return {
      ok: false,
      failure: { reason: "missing_key", detail: "OPENROUTER_API_KEY not set" },
    };
  }

  const model = FREE_AI_MODELS.openrouter;
  try {
    assertFreeModelId(model);
  } catch (err) {
    return {
      ok: false,
      failure: {
        reason: "invalid",
        detail: err instanceof Error ? err.message : String(err),
      },
    };
  }

  // Hard free-only: locked constant must remain openrouter/free.
  if (model !== "openrouter/free") {
    return {
      ok: false,
      failure: {
        reason: "invalid",
        detail: "OpenRouter paid/non-free model blocked",
      },
    };
  }

  try {
    const res = await fetch(OPENROUTER_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
        "HTTP-Referer": "https://founder-os.local",
        "X-Title": "Founder OS",
      },
      body: JSON.stringify({
        model,
        messages,
        max_tokens: FREE_AI_MAX_TOKENS,
        stream: opts.stream,
        temperature: 0.4,
      }),
    });

    if (!res.ok) {
      const bodyText = await res.text().catch(() => "");
      return { ok: false, failure: classifyHttpError(res.status, bodyText) };
    }

    if (opts.stream && res.body) {
      const converted = openAiSseToFounderSse(res.body);
      const first = await awaitFirstUsefulToken(
        converted,
        PROVIDER_FIRST_TOKEN_TIMEOUT_MS.openrouter,
      );
      if (!first.ok) {
        return {
          ok: false,
          failure: {
            reason: first.reason === "timeout" ? "timeout" : "empty",
            detail: first.detail,
          },
        };
      }
      return { ok: true, provider: "openrouter", stream: first.stream };
    }

    const json: unknown = await Promise.race([
      res.json(),
      sleepReject(PROVIDER_FIRST_TOKEN_TIMEOUT_MS.openrouter),
    ]);
    const text = extractAiText(json).trim();
    if (!text) return { ok: false, failure: { reason: "empty" } };
    return {
      ok: true,
      provider: "openrouter",
      stream: textToSseStream(text),
    };
  } catch (err) {
    return { ok: false, failure: classifyThrown(err) };
  }
}

function sleepReject(ms: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error("timeout")), ms);
  });
}
