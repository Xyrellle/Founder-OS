import { extractAiText } from "../extract";
import {
  assertFreeModelId,
  FREE_AI_MAX_TOKENS,
  FREE_AI_MODELS,
  PROVIDER_FIRST_TOKEN_TIMEOUT_MS,
  type FreeProviderId,
} from "../models";
import { classifyThrown, type ProviderFailure } from "../providerErrors";
import {
  awaitFirstUsefulToken,
  ensureCfSseShape,
  textToSseStream,
} from "../sse";

import type { ChatMessage } from "../types";

export type { ChatMessage };

export type ProviderSuccess = {
  ok: true;
  provider: FreeProviderId;
  stream: ReadableStream<Uint8Array>;
};

export type ProviderResult = ProviderSuccess | { ok: false; failure: ProviderFailure };

export async function runCloudflarePrimary(
  env: Env,
  messages: ChatMessage[],
  opts: { stream: boolean },
): Promise<ProviderResult> {
  return runCloudflareModel(
    env,
    FREE_AI_MODELS.cloudflarePrimary,
    "cloudflare",
    messages,
    opts,
  );
}

export async function runCloudflareSecondary(
  env: Env,
  messages: ChatMessage[],
  opts: { stream: boolean },
): Promise<ProviderResult> {
  return runCloudflareModel(
    env,
    FREE_AI_MODELS.cloudflareSecondary,
    "cloudflare-secondary",
    messages,
    opts,
  );
}

async function runCloudflareModel(
  env: Env,
  model: string,
  provider: FreeProviderId,
  messages: ChatMessage[],
  opts: { stream: boolean },
): Promise<ProviderResult> {
  if (!env.AI) {
    return {
      ok: false,
      failure: { reason: "unavailable", detail: "AI binding missing" },
    };
  }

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
    if (opts.stream) {
      const streamResult = await env.AI.run(model as Parameters<Ai["run"]>[0], {
        messages,
        stream: true,
        max_tokens: FREE_AI_MAX_TOKENS,
      });

      if (
        streamResult &&
        typeof streamResult === "object" &&
        "getReader" in (streamResult as object)
      ) {
        const shaped = ensureCfSseShape(streamResult as unknown as ReadableStream<Uint8Array>);
        const first = await awaitFirstUsefulToken(
          shaped,
          PROVIDER_FIRST_TOKEN_TIMEOUT_MS.cloudflare,
        );
        if (!first.ok) {
          return {
            ok: false,
            failure: {
              reason: first.reason === "timeout" ? "timeout" : "empty",
              detail: first.detail,
              skipCloudflare: false,
            },
          };
        }
        return { ok: true, provider, stream: first.stream };
      }

      const text = extractAiText(streamResult).trim();
      if (!text) {
        return { ok: false, failure: { reason: "empty" } };
      }
      return { ok: true, provider, stream: textToSseStream(text) };
    }

    const result = await Promise.race([
      env.AI.run(model as Parameters<Ai["run"]>[0], {
        messages,
        max_tokens: FREE_AI_MAX_TOKENS,
      }),
      sleepReject(PROVIDER_FIRST_TOKEN_TIMEOUT_MS.cloudflare),
    ]);
    const text = extractAiText(result).trim();
    if (!text) return { ok: false, failure: { reason: "empty" } };
    return { ok: true, provider, stream: textToSseStream(text) };
  } catch (err) {
    return { ok: false, failure: classifyThrown(err) };
  }
}

function sleepReject(ms: number): Promise<never> {
  return new Promise((_, reject) => {
    setTimeout(() => reject(new Error("timeout")), ms);
  });
}
