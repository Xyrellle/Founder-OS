/** Shared SSE helpers for AI Assist streaming. */

const encoder = new TextEncoder();

export function sseData(payload: unknown): Uint8Array {
  return encoder.encode(`data: ${JSON.stringify(payload)}\n\n`);
}

export function sseDone(): Uint8Array {
  return encoder.encode("data: [DONE]\n\n");
}

export function sseTextChunk(text: string): Uint8Array {
  return sseData({ response: text });
}

/** Stream a complete string as a single SSE response chunk + DONE. */
export function textToSseStream(text: string): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      if (text) controller.enqueue(sseTextChunk(text));
      controller.enqueue(sseDone());
      controller.close();
    },
  });
}

/**
 * Read until the first useful token (or timeout / error).
 * Returns a recombined stream that replays buffered bytes + remainder.
 */
export async function awaitFirstUsefulToken(
  source: ReadableStream<Uint8Array>,
  timeoutMs: number,
): Promise<
  | { ok: true; stream: ReadableStream<Uint8Array> }
  | { ok: false; reason: "timeout" | "empty" | "error"; detail?: string }
> {
  const reader = source.getReader();
  const chunks: Uint8Array[] = [];
  const decoder = new TextDecoder();
  let pending = "";
  let useful = false;
  let timedOut = false;

  const timer = setTimeout(() => {
    timedOut = true;
    try {
      void reader.cancel("first-token-timeout");
    } catch {
      /* ignore */
    }
  }, timeoutMs);

  try {
    while (!useful) {
      const { done, value } = await reader.read();
      if (timedOut) {
        return { ok: false, reason: "timeout" };
      }
      if (done) break;
      if (value && value.byteLength > 0) {
        chunks.push(value);
        pending += decoder.decode(value, { stream: true });
        if (pendingHasUsefulToken(pending)) {
          useful = true;
          break;
        }
      }
    }
  } catch (err) {
    clearTimeout(timer);
    if (timedOut) return { ok: false, reason: "timeout" };
    return {
      ok: false,
      reason: "error",
      detail: err instanceof Error ? err.message : String(err),
    };
  }

  clearTimeout(timer);

  if (!useful) {
    return { ok: false, reason: "empty" };
  }

  const replay = concatUint8(chunks);
  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      if (replay.byteLength > 0) controller.enqueue(replay);
      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value && value.byteLength > 0) controller.enqueue(value);
        }
        controller.close();
      } catch (err) {
        try {
          controller.error(err);
        } catch {
          /* ignore */
        }
      } finally {
        try {
          reader.releaseLock();
        } catch {
          /* ignore */
        }
      }
    },
    cancel(reason) {
      void reader.cancel(reason);
    },
  });

  return { ok: true, stream };
}

function pendingHasUsefulToken(pending: string): boolean {
  const lines = pending.split(/\r?\n/);
  for (const line of lines) {
    if (!line.startsWith("data:")) continue;
    const payload = line.slice(5).trim();
    if (!payload || payload === "[DONE]") continue;
    try {
      const parsed: unknown = JSON.parse(payload);
      if (typeof parsed === "string" && parsed.trim()) return true;
      if (parsed && typeof parsed === "object") {
        const r = parsed as Record<string, unknown>;
        if (typeof r.response === "string" && r.response.length > 0) return true;
        if (typeof r.text === "string" && r.text.length > 0) return true;
        if (typeof r.token === "string" && r.token.length > 0) return true;
        if (Array.isArray(r.choices) && r.choices[0]) {
          const c = r.choices[0] as {
            delta?: { content?: unknown };
            message?: { content?: unknown };
            text?: unknown;
          };
          if (typeof c.delta?.content === "string" && c.delta.content.length > 0)
            return true;
          if (
            typeof c.message?.content === "string" &&
            c.message.content.length > 0
          )
            return true;
          if (typeof c.text === "string" && c.text.length > 0) return true;
        }
        // Cloudflare sometimes sends { response: "" } keep-alives — ignore empty.
      }
    } catch {
      if (payload.trim().length > 0) return true;
    }
  }
  return false;
}

function concatUint8(parts: Uint8Array[]): Uint8Array {
  const total = parts.reduce((n, p) => n + p.byteLength, 0);
  const out = new Uint8Array(total);
  let offset = 0;
  for (const p of parts) {
    out.set(p, offset);
    offset += p.byteLength;
  }
  return out;
}

/**
 * Convert OpenAI-compatible SSE (delta.content) into Founder OS
 * `{ response: token }` SSE chunks so the client stays stable.
 */
export function openAiSseToFounderSse(
  source: ReadableStream<Uint8Array>,
): ReadableStream<Uint8Array> {
  const reader = source.getReader();
  const decoder = new TextDecoder();
  let buffer = "";

  return new ReadableStream({
    async pull(controller) {
      while (true) {
        const { done, value } = await reader.read();
        if (done) {
          flushBuffer(controller);
          controller.enqueue(sseDone());
          controller.close();
          return;
        }
        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const raw of lines) {
          const line = raw.replace(/\r$/, "");
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (!payload) continue;
          if (payload === "[DONE]") {
            controller.enqueue(sseDone());
            controller.close();
            try {
              await reader.cancel();
            } catch {
              /* ignore */
            }
            return;
          }
          const token = extractOpenAiDelta(payload);
          if (token) controller.enqueue(sseTextChunk(token));
        }
      }
    },
    cancel(reason) {
      void reader.cancel(reason);
    },
  });

  function flushBuffer(
    controller: ReadableStreamDefaultController<Uint8Array>,
  ) {
    if (!buffer.trim().startsWith("data:")) return;
    const payload = buffer.trim().slice(5).trim();
    const token = extractOpenAiDelta(payload);
    if (token) controller.enqueue(sseTextChunk(token));
    buffer = "";
  }
}

function extractOpenAiDelta(payload: string): string {
  try {
    const parsed: unknown = JSON.parse(payload);
    if (!parsed || typeof parsed !== "object") return "";
    const r = parsed as Record<string, unknown>;
    if (typeof r.response === "string") return r.response;
    if (!Array.isArray(r.choices) || !r.choices[0]) return "";
    const choice = r.choices[0] as {
      delta?: { content?: unknown };
      message?: { content?: unknown };
      text?: unknown;
    };
    if (typeof choice.delta?.content === "string") return choice.delta.content;
    if (typeof choice.message?.content === "string")
      return choice.message.content;
    if (typeof choice.text === "string") return choice.text;
  } catch {
    return "";
  }
  return "";
}

/** Normalize Cloudflare Workers AI stream (already response-shaped) passthrough. */
export function ensureCfSseShape(
  source: ReadableStream<Uint8Array>,
): ReadableStream<Uint8Array> {
  // CF streams are already `data: {"response":...}` — pass through.
  return source;
}
