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

const GROQ_URL = "https://api.groq.com/openai/v1/chat/completions";

export function hasGroqKey(env: Env): boolean {
  return Boolean(env.GROQ_API_KEY && env.GROQ_API_KEY.trim());
}

export async function runGroq(
  env: Env,
  messages: ChatMessage[],
  opts: { stream: boolean },
): Promise<ProviderResult> {
  const key = env.GROQ_API_KEY?.trim();
  if (!key) {
    return {
      ok: false,
      failure: { reason: "missing_key", detail: "GROQ_API_KEY not set" },
    };
  }

  const model = FREE_AI_MODELS.groq;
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

  try {
    const res = await fetch(GROQ_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${key}`,
        "Content-Type": "application/json",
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
        PROVIDER_FIRST_TOKEN_TIMEOUT_MS.groq,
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
      return { ok: true, provider: "groq", stream: first.stream };
    }

    const json: unknown = await Promise.race([
      res.json(),
      sleepReject(PROVIDER_FIRST_TOKEN_TIMEOUT_MS.groq),
    ]);
    const text = extractAiText(json).trim();
    if (!text) return { ok: false, failure: { reason: "empty" } };
    return { ok: true, provider: "groq", stream: textToSseStream(text) };
  } catch (err) {
    return { ok: false, failure: classifyThrown(err) };
  }
}

function sleepReject(ms: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error("timeout")), ms);
  });
}
