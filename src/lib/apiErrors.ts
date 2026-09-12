/**
 * Decode API / Zod validation payloads into readable UI text.
 * Never returns a bare "Validation failed" when field details exist.
 */

type ZodFlatten = {
  formErrors?: string[];
  fieldErrors?: Record<string, string[] | undefined>;
};

const FIELD_LABELS: Record<string, string> = {
  name: "Name",
  objective: "Goal",
  short_description: "Short Description",
  lifecycle_state: "Status",
  priority: "Priority",
  current_state: "Current State",
  blocker: "Blocker",
  next_action: "Next Step",
  needs_attention: "Needs Attention",
  category: "Category",
  title: "Title",
  body: "Body",
  kind: "Kind",
  label: "Label",
  url: "URL",
  status: "Status",
  position: "Position",
};

function labelForField(key: string): string {
  return FIELD_LABELS[key] ?? key.replace(/_/g, " ");
}

/** Turn Zod flatten (or similar) into human lines. */
export function formatValidationDetails(details: unknown): string[] {
  if (details == null) return [];
  if (typeof details === "string" && details.trim()) return [details.trim()];
  if (Array.isArray(details)) {
    return details
      .map((d) => (typeof d === "string" ? d : null))
      .filter((d): d is string => Boolean(d?.trim()));
  }
  if (typeof details !== "object") return [];

  const flat = details as ZodFlatten;
  const lines: string[] = [];

  if (Array.isArray(flat.formErrors)) {
    for (const msg of flat.formErrors) {
      if (typeof msg === "string" && msg.trim()) lines.push(msg.trim());
    }
  }

  if (flat.fieldErrors && typeof flat.fieldErrors === "object") {
    for (const [key, msgs] of Object.entries(flat.fieldErrors)) {
      if (!msgs?.length) continue;
      const label = labelForField(key);
      for (const msg of msgs) {
        if (typeof msg !== "string" || !msg.trim()) continue;
        // Prefer concise "Field exceeds N…" when Zod max message is present
        const maxMatch = /at most (\d+)/i.exec(msg);
        if (maxMatch) {
          lines.push(`${label} exceeds ${maxMatch[1]} characters`);
        } else if (/required|too small|min/i.test(msg)) {
          lines.push(`${label}: ${msg}`);
        } else {
          lines.push(`${label}: ${msg}`);
        }
      }
    }
  }

  // Fallback: nested { error, details } or unknown shapes
  if (!lines.length && "message" in (details as object)) {
    const m = (details as { message?: unknown }).message;
    if (typeof m === "string" && m.trim()) lines.push(m.trim());
  }

  return lines;
}

/**
 * Build Error message from a failed API JSON body.
 * Uses `details` when present so UI never shows only "Validation failed".
 */
export function messageFromApiErrorBody(
  data: unknown,
  fallbackStatus?: number,
): string {
  const fallback =
    fallbackStatus != null
      ? `Request failed (${fallbackStatus})`
      : "Request failed";

  if (typeof data !== "object" || data === null) return fallback;

  const record = data as { error?: unknown; details?: unknown; message?: unknown };
  const top =
    typeof record.error === "string"
      ? record.error
      : typeof record.message === "string"
        ? record.message
        : null;

  const detailLines = formatValidationDetails(record.details);
  if (detailLines.length) {
    // Drop redundant bare "Validation failed" when we have field lines
    if (top && !/^validation failed$/i.test(top.trim())) {
      return `${top}: ${detailLines.join("; ")}`;
    }
    return detailLines.join("; ");
  }

  return top?.trim() || fallback;
}

/** Join preflight field errors for banners (all practical issues together). */
export function joinFieldErrors(errors: Array<{ message: string }>): string {
  return errors.map((e) => e.message).join("; ");
}
