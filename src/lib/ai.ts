/**
 * Founder OS optional AI Assist — client helpers + single free model constant.
 * Core product works with AI Assist OFF / unavailable.
 */

/** Workers Free–eligible model (do not substitute paid-gated models). */
export const FOUNDER_OS_AI_MODEL = "@cf/zai-org/glm-4.7-flash" as const;

export const AI_ASSIST_MODES = [
  "summary",
  "next",
  "tasks",
  "update",
  "ask",
] as const;

export type AiAssistMode = (typeof AI_ASSIST_MODES)[number];

export type AiAssistPreference = "on" | "off";

export const AI_ASSIST_STORAGE_KEY = "founder-os-ai-assist";

/** Default ON — only exact "off" disables. */
export function parseAiAssistPreference(
  value: string | null | undefined,
): AiAssistPreference {
  return value === "off" ? "off" : "on";
}

type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
};

function getLocalStorage(): StorageLike | null {
  try {
    const ls = (globalThis as { localStorage?: StorageLike }).localStorage;
    return ls ?? null;
  } catch {
    return null;
  }
}

export function readStoredAiAssistPreference(): AiAssistPreference {
  const ls = getLocalStorage();
  if (!ls) return "on";
  try {
    return parseAiAssistPreference(ls.getItem(AI_ASSIST_STORAGE_KEY));
  } catch {
    return "on";
  }
}

export function persistAiAssistPreference(value: AiAssistPreference): void {
  const ls = getLocalStorage();
  if (!ls) return;
  try {
    ls.setItem(AI_ASSIST_STORAGE_KEY, value);
  } catch {
    /* private mode / quota — ignore */
  }
}

export type ProjectAssistRequest = {
  projectId: string;
  mode: AiAssistMode;
  message?: string;
};

export type ProjectAssistTaskSuggestion = {
  title: string;
};

export type ProjectAssistResponse = {
  mode: AiAssistMode;
  text: string;
  taskSuggestions?: ProjectAssistTaskSuggestion[];
  unavailable?: boolean;
};

export function isAiAssistMode(value: unknown): value is AiAssistMode {
  return (
    typeof value === "string" &&
    (AI_ASSIST_MODES as readonly string[]).includes(value)
  );
}

async function parseJson<T>(res: Response): Promise<T> {
  const data: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof (data as { error: unknown }).error === "string"
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

/** Explicit user-triggered assist call — never auto-fire. */
export async function requestProjectAssist(
  input: ProjectAssistRequest,
): Promise<ProjectAssistResponse> {
  const res = await fetch("/api/ai/project-assist", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      projectId: input.projectId,
      mode: input.mode,
      ...(input.message != null && input.message !== ""
        ? { message: input.message }
        : {}),
    }),
  });
  return parseJson<ProjectAssistResponse>(res);
}
