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
  "prompt_enhance",
  "prompt_generate",
] as const;

export type AiAssistMode = (typeof AI_ASSIST_MODES)[number];

export type AiAssistScope = "project" | "global";

export type AiAssistPreference = "on" | "off";

export const AI_ASSIST_STORAGE_KEY = "founder-os-ai-assist";

/** Ephemeral chat turns bound (client + request payload). ~8–12 messages. */
export const AI_ASSIST_HISTORY_LIMIT = 12;

/** Soft char budget for serialized history (externals clip further). */
export const AI_ASSIST_HISTORY_CHAR_BUDGET = 6_000;

export const AI_ASSIST_CHAT_STORAGE_KEY = "founder-os-ai-chat-v1";

/** Default ON — only exact "off" disables. */
export function parseAiAssistPreference(
  value: string | null | undefined,
): AiAssistPreference {
  return value === "off" ? "off" : "on";
}

type StorageLike = {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem?(key: string): void;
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

/** Extract /projects/:id from a pathname; ignores /projects/new. */
export function projectIdFromPathname(
  pathname: string | null | undefined,
): string | null {
  if (!pathname) return null;
  const m = pathname.match(/^\/projects\/([^/]+)\/?$/);
  if (!m) return null;
  const id = decodeURIComponent(m[1] ?? "").trim();
  if (!id || id === "new") return null;
  return id;
}

export type ProjectAssistRequest = {
  projectId: string;
  mode: AiAssistMode;
  message?: string;
};

export type AssistHistoryTurn = {
  role: "user" | "assistant";
  content: string;
};

export type AssistPageContextPayload = {
  route: string;
  area: string;
  projectId?: string | null;
  projectName?: string | null;
  section?: string | null;
};

export type AssistRequest = {
  scope: AiAssistScope;
  projectId?: string;
  mode: AiAssistMode;
  message?: string;
  stream?: boolean;
  history?: AssistHistoryTurn[];
  /** Current UI page context — must reach the model (not display-only). */
  pageContext?: AssistPageContextPayload | null;
  /** assist = drawer helper; jarvis = dashboard personality + tool cues */
  surface?: "assist" | "jarvis";
};

export type ProjectAssistTaskSuggestion = {
  title: string;
};

export type AiAssistProviderId =
  | "cloudflare"
  | "cloudflare-secondary"
  | "groq"
  | "openrouter"
  | "local";

export type ProjectAssistResponse = {
  mode: AiAssistMode;
  text: string;
  taskSuggestions?: ProjectAssistTaskSuggestion[];
  /** @deprecated Local/router fallbacks replace UNAVAILABLE as normal UX. */
  unavailable?: boolean;
  scope?: AiAssistScope;
  provider?: AiAssistProviderId;
  /** Tiny label after answer for non-primary providers. */
  fallbackLabel?: string;
};

export function isAiAssistMode(value: unknown): value is AiAssistMode {
  return (
    typeof value === "string" &&
    (AI_ASSIST_MODES as readonly string[]).includes(value)
  );
}

async function parseJsonError(res: Response): Promise<never> {
  const data: unknown = await res.json().catch(() => null);
  const message =
    typeof data === "object" &&
    data !== null &&
    "error" in data &&
    typeof (data as { error: unknown }).error === "string"
      ? (data as { error: string }).error
      : `Request failed (${res.status})`;
  const err = new Error(message) as Error & { status?: number };
  err.status = res.status;
  if (res.status === 503 || res.status === 502 || res.status === 504) {
    err.message =
      "AI is briefly overloaded. Tap Retry to try the next free provider — your data is fine.";
  } else if (res.status === 429) {
    err.message =
      "Free AI is rate-limited right now. Tap Retry in a moment — your data is fine.";
  }
  throw err;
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

/** Cautious JSON task extraction — never throws; empty on failure. */
export function parseTaskSuggestions(
  text: string,
): ProjectAssistTaskSuggestion[] {
  const suggestions: ProjectAssistTaskSuggestion[] = [];
  const seen = new Set<string>();

  function pushTitle(raw: string) {
    const title = raw
      .replace(/^[\s\-*•\d.]+/, "")
      .trim()
      .slice(0, 500);
    if (title.length < 1) return;
    const key = title.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    suggestions.push({ title });
  }

  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const jsonCandidates: string[] = [];
  if (fence?.[1]) jsonCandidates.push(fence[1].trim());
  const brace = text.match(/\{[\s\S]*"tasks"[\s\S]*\}/);
  if (brace?.[0]) jsonCandidates.push(brace[0]);

  for (const candidate of jsonCandidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (
        parsed &&
        typeof parsed === "object" &&
        Array.isArray((parsed as { tasks?: unknown }).tasks)
      ) {
        for (const item of (parsed as { tasks: unknown[] }).tasks) {
          if (typeof item === "string") pushTitle(item);
          else if (
            item &&
            typeof item === "object" &&
            typeof (item as { title?: unknown }).title === "string"
          ) {
            pushTitle((item as { title: string }).title);
          }
        }
        if (suggestions.length > 0) return suggestions.slice(0, 12);
      }
    } catch {
      /* try next */
    }
  }

  return suggestions.slice(0, 12);
}


/** Bound recent turns by count then char budget (keeps newest). */
export function boundAssistHistory(
  history: AssistHistoryTurn[],
): AssistHistoryTurn[] {
  const clipped = history
    .slice(-AI_ASSIST_HISTORY_LIMIT)
    .map((h) => ({
      role: h.role,
      content: String(h.content).slice(0, 800),
    }))
    .filter((h) => h.content.trim().length > 0);
  let total = 0;
  const kept: AssistHistoryTurn[] = [];
  for (let i = clipped.length - 1; i >= 0; i -= 1) {
    const turn = clipped[i]!;
    const next = total + turn.content.length;
    if (kept.length > 0 && next > AI_ASSIST_HISTORY_CHAR_BUDGET) break;
    kept.unshift(turn);
    total = next;
  }
  return kept;
}

export type PersistedAssistChat = {
  contextKey: string;
  messages: Array<{
    id: string;
    role: "user" | "assistant";
    content: string;
    mode?: AiAssistMode;
    fallbackLabel?: string;
    taskSuggestions?: ProjectAssistTaskSuggestion[];
  }>;
};

function getSessionStorage(): StorageLike | null {
  try {
    const ss = (globalThis as { sessionStorage?: StorageLike }).sessionStorage;
    return ss ?? null;
  } catch {
    return null;
  }
}

export function assistChatContextKey(projectId: string | null | undefined): string {
  return projectId && projectId.trim() ? `project:${projectId.trim()}` : "global";
}

export function readStoredAssistChat(
  contextKey: string,
): PersistedAssistChat | null {
  const ss = getSessionStorage();
  if (!ss) return null;
  try {
    const raw = ss.getItem(AI_ASSIST_CHAT_STORAGE_KEY);
    if (!raw) return null;
    const parsed: unknown = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const rec = parsed as PersistedAssistChat;
    if (rec.contextKey !== contextKey || !Array.isArray(rec.messages)) return null;
    return rec;
  } catch {
    return null;
  }
}

export function persistAssistChat(chat: PersistedAssistChat): void {
  const ss = getSessionStorage();
  if (!ss) return;
  try {
    const slim: PersistedAssistChat = {
      contextKey: chat.contextKey,
      messages: chat.messages.slice(-AI_ASSIST_HISTORY_LIMIT).map((m) => ({
        id: m.id,
        role: m.role,
        content: String(m.content).slice(0, 2000),
        mode: m.mode,
        fallbackLabel: m.fallbackLabel,
        taskSuggestions: m.taskSuggestions?.slice(0, 12),
      })),
    };
    ss.setItem(AI_ASSIST_CHAT_STORAGE_KEY, JSON.stringify(slim));
  } catch {
    /* private mode / quota */
  }
}

export function clearStoredAssistChat(): void {
  const ss = getSessionStorage();
  if (!ss?.removeItem) return;
  try {
    ss.removeItem(AI_ASSIST_CHAT_STORAGE_KEY);
  } catch {
    /* ignore */
  }
}

function assistBody(input: AssistRequest): Record<string, unknown> {
  const body: Record<string, unknown> = {
    scope: input.scope,
    mode: input.mode,
    stream: Boolean(input.stream),
  };
  if (input.projectId) body.projectId = input.projectId;
  if (input.message != null && input.message !== "") {
    body.message = input.message;
  }
  if (input.history && input.history.length > 0) {
    body.history = boundAssistHistory(input.history);
  }
  if (input.pageContext && typeof input.pageContext === "object") {
    const pc = input.pageContext;
    body.pageContext = {
      route: String(pc.route ?? "").slice(0, 200),
      area: String(pc.area ?? "").slice(0, 40),
      projectId: pc.projectId ? String(pc.projectId).slice(0, 80) : null,
      projectName: pc.projectName ? String(pc.projectName).slice(0, 120) : null,
      section: pc.section ? String(pc.section).slice(0, 80) : null,
    };
  }
  if (input.surface === "jarvis" || input.surface === "assist") {
    body.surface = input.surface;
  }
  return body;
}

/** Explicit user-triggered assist call — never auto-fire. Non-streaming. */
export async function requestProjectAssist(
  input: ProjectAssistRequest,
): Promise<ProjectAssistResponse> {
  return requestAssist({
    scope: "project",
    projectId: input.projectId,
    mode: input.mode,
    message: input.message,
    stream: false,
  });
}

export async function requestAssist(
  input: AssistRequest,
): Promise<ProjectAssistResponse> {
  const res = await fetch("/api/ai/assist", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(assistBody({ ...input, stream: false })),
  });
  return parseJson<ProjectAssistResponse>(res);
}

function extractSseToken(payload: string): string {
  const trimmed = payload.trim();
  if (!trimmed || trimmed === "[DONE]") return "";
  try {
    const parsed: unknown = JSON.parse(trimmed);
    if (typeof parsed === "string") return parsed;
    if (parsed && typeof parsed === "object") {
      const r = parsed as Record<string, unknown>;
      if (typeof r.response === "string") return r.response;
      if (typeof r.text === "string") return r.text;
      if (typeof r.token === "string") return r.token;
      if (
        Array.isArray(r.choices) &&
        r.choices[0] &&
        typeof r.choices[0] === "object"
      ) {
        const choice = r.choices[0] as {
          delta?: { content?: unknown };
          message?: { content?: unknown };
          text?: unknown;
        };
        const delta = choice.delta?.content;
        if (typeof delta === "string") return delta;
        const content = choice.message?.content;
        if (typeof content === "string") return content;
        if (typeof choice.text === "string") return choice.text;
      }
    }
  } catch {
    /* plain text chunk */
    return trimmed;
  }
  return "";
}

/**
 * Stream assist tokens via SSE. Falls back to JSON if the worker returns JSON.
 * Callers should show "✦ Thinking…" immediately before invoking.
 */
export async function streamAssist(
  input: AssistRequest,
  opts: {
    onToken: (chunk: string) => void;
    signal?: AbortSignal;
  },
): Promise<ProjectAssistResponse> {
  const res = await fetch("/api/ai/assist", {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
    body: JSON.stringify(assistBody({ ...input, stream: true })),
    signal: opts.signal,
  });

  if (!res.ok) {
    await parseJsonError(res);
  }

  const providerHeader = res.headers.get("x-ai-provider");
  const fallbackHeader = res.headers.get("x-ai-fallback-label");
  const provider = parseProviderId(providerHeader);
  const fallbackLabel = fallbackHeader
    ? safeDecode(fallbackHeader)
    : undefined;

  const ct = (res.headers.get("content-type") ?? "").toLowerCase();
  if (!ct.includes("text/event-stream") || !res.body) {
    const data = await parseJson<ProjectAssistResponse>(res);
    if (data.text) opts.onToken(data.text);
    return {
      ...data,
      provider: data.provider ?? provider,
      fallbackLabel: data.fallbackLabel ?? fallbackLabel,
    };
  }

  const reader = res.body.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n");
    buffer = parts.pop() ?? "";
    for (const rawLine of parts) {
      const line = rawLine.replace(/\r$/, "");
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trimStart();
      if (payload === "[DONE]") continue;
      const token = extractSseToken(payload);
      if (token) {
        full += token;
        opts.onToken(token);
      }
    }
  }

  if (buffer.trim().startsWith("data:")) {
    const payload = buffer.trim().slice(5).trimStart();
    const token = extractSseToken(payload);
    if (token) {
      full += token;
      opts.onToken(token);
    }
  }

  const textOut = full.trim();
  if (!textOut) {
    // Soft message — not an UNAVAILABLE dead-end card. Retry re-runs the router.
    return {
      mode: input.mode,
      text: "No answer came back. Tap Retry to run the free router again, or continue without AI — your data is fine.",
      scope: input.scope,
      provider: provider ?? "local",
      fallbackLabel: fallbackLabel ?? "Using saved Founder OS data",
    };
  }

  const response: ProjectAssistResponse = {
    mode: input.mode,
    text: textOut,
    scope: input.scope,
    provider,
    fallbackLabel,
  };
  if (input.mode === "tasks") {
    const taskSuggestions = parseTaskSuggestions(textOut);
    if (taskSuggestions.length > 0) {
      response.taskSuggestions = taskSuggestions;
    }
  }
  return response;
}

function parseProviderId(
  value: string | null | undefined,
): AiAssistProviderId | undefined {
  if (
    value === "cloudflare" ||
    value === "cloudflare-secondary" ||
    value === "groq" ||
    value === "openrouter" ||
    value === "local"
  ) {
    return value;
  }
  return undefined;
}

function safeDecode(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}
