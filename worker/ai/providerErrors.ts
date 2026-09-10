/** Classify remote AI failures for sequential failover (not answer quality). */

export type FailoverReason =
  | "http_429"
  | "quota"
  | "capacity"
  | "http_5xx"
  | "timeout"
  | "empty"
  | "invalid"
  | "missing_key"
  | "unavailable"
  | "other";

export type ProviderFailure = {
  reason: FailoverReason;
  /** Skip remaining Cloudflare models (daily neuron exhaustion). */
  skipCloudflare?: boolean;
  detail?: string;
  status?: number;
};

export function shouldFailover(reason: FailoverReason): boolean {
  return reason !== "invalid" || true; // all classified remote failures failover
}

export function classifyHttpError(
  status: number,
  bodyText: string,
): ProviderFailure {
  const lower = (bodyText || "").toLowerCase();
  if (status === 429) {
    const neuron = isNeuronExhaustion(lower);
    return {
      reason: "http_429",
      skipCloudflare: neuron,
      detail: bodyText.slice(0, 240),
      status,
    };
  }
  if (status >= 500) {
    return {
      reason: "http_5xx",
      detail: bodyText.slice(0, 240),
      status,
      skipCloudflare: isNeuronExhaustion(lower),
    };
  }
  if (
    lower.includes("quota") ||
    lower.includes("rate limit") ||
    lower.includes("capacity") ||
    lower.includes("overloaded") ||
    lower.includes("neuron")
  ) {
    return {
      reason: lower.includes("capacity") || lower.includes("overloaded")
        ? "capacity"
        : "quota",
      skipCloudflare: isNeuronExhaustion(lower),
      detail: bodyText.slice(0, 240),
      status,
    };
  }
  return {
    reason: "other",
    detail: bodyText.slice(0, 240),
    status,
    skipCloudflare: isNeuronExhaustion(lower),
  };
}

export function classifyThrown(err: unknown): ProviderFailure {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  if (lower.includes("timeout") || lower.includes("aborted")) {
    return { reason: "timeout", detail: msg.slice(0, 240) };
  }
  if (lower.includes("429")) {
    return {
      reason: "http_429",
      skipCloudflare: isNeuronExhaustion(lower),
      detail: msg.slice(0, 240),
      status: 429,
    };
  }
  if (
    lower.includes("503") ||
    lower.includes("502") ||
    lower.includes("500") ||
    lower.includes("504")
  ) {
    return {
      reason: "http_5xx",
      skipCloudflare: isNeuronExhaustion(lower),
      detail: msg.slice(0, 240),
    };
  }
  if (
    lower.includes("quota") ||
    lower.includes("neuron") ||
    lower.includes("capacity") ||
    lower.includes("rate")
  ) {
    return {
      reason: lower.includes("capacity") ? "capacity" : "quota",
      skipCloudflare: isNeuronExhaustion(lower),
      detail: msg.slice(0, 240),
    };
  }
  return {
    reason: "other",
    skipCloudflare: isNeuronExhaustion(lower),
    detail: msg.slice(0, 240),
  };
}

/** Daily Workers AI neuron budget exhausted — skip CF secondary. */
export function isNeuronExhaustion(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    lower.includes("neuron") ||
    lower.includes("daily limit") ||
    lower.includes("neurons per day") ||
    lower.includes("free allocation") ||
    (lower.includes("quota") && lower.includes("ai"))
  );
}
