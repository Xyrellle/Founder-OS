/**
 * JARVIS Action Engine — typed allowlisted actions + results.
 * AI text is never proof of mutation. Success only when tool result ok:true.
 */

import {
  ACCENT_PRESETS,
  type AccentMode,
  type AccentPreset,
  normalizeHex,
  parseAccentMode,
} from "./appearance";
import { type ThemePreset } from "./theme";

const NAV_ALLOWLIST: RegExp[] = [
  /^\/$/,
  /^\/projects\/?$/,
  /^\/projects\/new\/?$/,
  /^\/projects\/[^/]+\/?$/,
  /^\/notes\/?$/,
  /^\/tasks\/?$/,
  /^\/search\/?$/,
  /^\/appearance\/?$/,
  /^\/settings\/?$/,
  /^\/profile\/?$/,
  /^\/trash\/?$/,
  /^\/jarvis\/?$/,
  /^\/resume\/?$/,
];

export function isAllowedJarvisPath(path: string): boolean {
  const p = path.trim();
  if (!p.startsWith("/") || p.includes("://") || p.includes("//")) return false;
  if (p.length > 200) return false;
  return NAV_ALLOWLIST.some((re) => re.test(p.split("?")[0] ?? p));
}

export function normalizeJarvisNavPath(path: string): string | null {
  const raw = path.trim();
  if (!isAllowedJarvisPath(raw)) return null;
  const [pathname, qs] = raw.split("?");
  const clean = (pathname ?? "/").replace(/\/+$/, "") || "/";
  return qs ? `${clean}?${qs}` : clean;
}

export type JarvisActionRisk = "auto" | "approval";

export type JarvisNavigateAction = {
  type: "navigate";
  path: string;
  label: string;
};

export type JarvisCreateNoteAction = {
  type: "createNote";
  title?: string;
  body: string;
  kind?: "NOTE" | "IDEA";
  openAfter?: boolean;
};

export type JarvisOpenNoteAction = {
  type: "openNote";
  noteId: string;
  label?: string;
};

export type JarvisCreateTaskAction = {
  type: "createTask";
  title: string;
  projectId?: string;
};

export type JarvisSetAccentAction = {
  type: "setAccent";
  mode?: AccentMode;
  preset?: AccentPreset;
  hex?: string;
};

export type JarvisSetThemeAction = {
  type: "setTheme";
  preset: ThemePreset;
};

export type JarvisSetNeonAction = {
  type: "setNeonEdge";
  value: "on" | "off";
};

export type JarvisAction =
  | JarvisNavigateAction
  | JarvisCreateNoteAction
  | JarvisOpenNoteAction
  | JarvisCreateTaskAction
  | JarvisSetAccentAction
  | JarvisSetThemeAction
  | JarvisSetNeonAction;

export type JarvisActionResult = {
  action: JarvisAction;
  ok: boolean;
  message: string;
  noteId?: string;
  path?: string;
};

const ACTION_TYPES = new Set([
  "navigate",
  "createNote",
  "openNote",
  "createTask",
  "setAccent",
  "setTheme",
  "setNeonEdge",
]);

/** Risk policy — low-risk auto; destructive/ambiguous need approval. */
export function jarvisActionRisk(action: JarvisAction): JarvisActionRisk {
  switch (action.type) {
    case "navigate":
    case "setAccent":
    case "setTheme":
    case "setNeonEdge":
    case "openNote":
      return "auto";
    case "createNote":
      // Title-only (empty body) is valid and low-risk when title is present.
      return action.title?.trim() || action.body.trim() ? "auto" : "approval";
    case "createTask":
      return action.title.trim().length > 0 ? "auto" : "approval";
    default:
      return "approval";
  }
}

export function jarvisActionLabel(action: JarvisAction): string {
  switch (action.type) {
    case "navigate":
      return action.label || defaultNavLabel(action.path);
    case "createNote":
      return action.title?.trim()
        ? `Create note: ${action.title.trim().slice(0, 60)}`
        : "Create note";
    case "openNote":
      return action.label?.trim() || "Open note";
    case "createTask":
      return `Create task: ${action.title.trim().slice(0, 60)}`;
    case "setAccent":
      if (action.preset) return `Accent · ${action.preset}`;
      if (action.hex) return `Accent · ${action.hex}`;
      if (action.mode) return `Accent · ${action.mode}`;
      return "Set accent";
    case "setTheme":
      return `Theme · ${action.preset}`;
    case "setNeonEdge":
      return `Neon edge · ${action.value}`;
    default:
      return "Action";
  }
}

function defaultNavLabel(path: string): string {
  if (path === "/") return "Open Home";
  if (path.startsWith("/projects/") && path !== "/projects" && !path.startsWith("/projects/new"))
    return "Open project";
  if (path.startsWith("/projects")) return "Open Projects";
  if (path.startsWith("/notes")) return "Open Notes";
  if (path.startsWith("/appearance")) return "Open Appearance";
  if (path.startsWith("/settings")) return "Open Settings";
  if (path.startsWith("/tasks")) return "Open Tasks";
  if (path.startsWith("/search")) return "Open Search";
  if (path.startsWith("/jarvis")) return "Open JARVIS";
  if (path.startsWith("/trash")) return "Open Trash";
  return `Open ${path}`;
}

function coerceAction(item: unknown): JarvisAction | null {
  if (!item || typeof item !== "object") return null;
  const type = (item as { type?: unknown }).type;
  if (typeof type !== "string" || !ACTION_TYPES.has(type)) return null;

  if (type === "navigate") {
    const pathRaw = (item as { path?: unknown }).path;
    const labelRaw = (item as { label?: unknown }).label;
    if (typeof pathRaw !== "string") return null;
    const path = normalizeJarvisNavPath(pathRaw);
    if (!path || !isAllowedJarvisPath(path)) return null;
    const label =
      typeof labelRaw === "string" && labelRaw.trim()
        ? labelRaw.trim().slice(0, 80)
        : defaultNavLabel(path);
    return { type: "navigate", path, label };
  }

  if (type === "createNote") {
    const bodyRaw = (item as { body?: unknown }).body;
    const titleRaw = (item as { title?: unknown }).title;
    const kindRaw = (item as { kind?: unknown }).kind;
    const openAfter = (item as { openAfter?: unknown }).openAfter;
    // Body optional/empty allowed. Valid if title OR body is non-empty.
    // Never invent enrichment — only use fields from the action payload.
    const title =
      typeof titleRaw === "string" && titleRaw.trim()
        ? titleRaw.trim().slice(0, 200)
        : "";
    const body =
      typeof bodyRaw === "string" ? bodyRaw.trim().slice(0, 20_000) : "";
    if (!title && !body) return null;
    const kind =
      kindRaw === "IDEA" || kindRaw === "NOTE" ? kindRaw : "NOTE";
    return {
      type: "createNote",
      body,
      title: title || undefined,
      kind,
      openAfter: openAfter === true,
    };
  }

  if (type === "openNote") {
    const noteId = (item as { noteId?: unknown }).noteId;
    const label = (item as { label?: unknown }).label;
    if (typeof noteId !== "string" || !noteId.trim()) return null;
    if (!/^[a-zA-Z0-9_-]{8,80}$/.test(noteId.trim())) return null;
    return {
      type: "openNote",
      noteId: noteId.trim().slice(0, 80),
      label:
        typeof label === "string" && label.trim()
          ? label.trim().slice(0, 80)
          : undefined,
    };
  }

  if (type === "createTask") {
    const titleRaw = (item as { title?: unknown }).title;
    const projectId = (item as { projectId?: unknown }).projectId;
    if (typeof titleRaw !== "string" || !titleRaw.trim()) return null;
    return {
      type: "createTask",
      title: titleRaw.trim().slice(0, 500),
      projectId:
        typeof projectId === "string" && projectId.trim()
          ? projectId.trim().slice(0, 80)
          : undefined,
    };
  }

  if (type === "setAccent") {
    const modeRaw = (item as { mode?: unknown }).mode;
    const presetRaw = (item as { preset?: unknown }).preset;
    const hexRaw = (item as { hex?: unknown }).hex;
    const mode =
      typeof modeRaw === "string" ? parseAccentMode(modeRaw) : undefined;
    const preset =
      typeof presetRaw === "string" &&
      Object.prototype.hasOwnProperty.call(ACCENT_PRESETS, presetRaw)
        ? (presetRaw as AccentPreset)
        : undefined;
    const hex =
      typeof hexRaw === "string" ? normalizeHex(hexRaw) ?? undefined : undefined;
    if (!mode && !preset && !hex) return null;
    return { type: "setAccent", mode, preset, hex };
  }

  if (type === "setTheme") {
    const presetRaw = (item as { preset?: unknown }).preset;
    if (typeof presetRaw !== "string") return null;
    const aliases: Record<string, ThemePreset> = {
      "founder-dark": "founder-dark",
      "founder-soft-light": "founder-soft-light",
      "liquid-fluid": "liquid-fluid",
      matrix: "matrix",
      dark: "founder-dark",
      light: "founder-soft-light",
    };
    const exact = aliases[presetRaw.trim()];
    if (!exact) return null;
    return { type: "setTheme", preset: exact };
  }

  if (type === "setNeonEdge") {
    const value = (item as { value?: unknown }).value;
    if (value !== "on" && value !== "off") return null;
    return { type: "setNeonEdge", value };
  }

  return null;
}

function extractJsonCandidates(text: string): string[] {
  const candidates: string[] = [];
  const fenceRe = /```(?:json)?\s*([\s\S]*?)```/gi;
  let m: RegExpExecArray | null;
  while ((m = fenceRe.exec(text)) !== null) {
    const body = m[1]?.trim();
    if (body) candidates.push(body);
  }
  const brace = text.match(/\{[\s\S]*"actions"[\s\S]*\}/);
  if (brace?.[0]) candidates.push(brace[0]);
  // Also legacy {"tasks":[...]} — not actions, ignored here.
  return candidates;
}

/** Parse allowlisted actions from model text. */
export function parseJarvisActionPipeline(text: string): JarvisAction[] {
  const actions: JarvisAction[] = [];
  const seen = new Set<string>();

  for (const candidate of extractJsonCandidates(text)) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (!parsed || typeof parsed !== "object") continue;
      const list = (parsed as { actions?: unknown }).actions;
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        const action = coerceAction(item);
        if (!action) continue;
        const key = actionKey(action);
        if (seen.has(key)) continue;
        seen.add(key);
        actions.push(action);
      }
    } catch {
      /* try next */
    }
  }
  return actions.slice(0, 8);
}

function actionKey(action: JarvisAction): string {
  switch (action.type) {
    case "navigate":
      return `nav:${action.path}`;
    case "createNote":
      return `note:${action.title ?? ""}:${action.body.slice(0, 40) || "(empty)"}`;
    case "openNote":
      return `open:${action.noteId}`;
    case "createTask":
      return `task:${action.projectId ?? ""}:${action.title}`;
    case "setAccent":
      return `accent:${action.mode ?? ""}:${action.preset ?? ""}:${action.hex ?? ""}`;
    case "setTheme":
      return `theme:${action.preset}`;
    case "setNeonEdge":
      return `neon:${action.value}`;
    default:
      return "unknown";
  }
}

/**
 * Strip internal action / tasks JSON fences from text shown in production chat.
 * Keeps human prose only.
 */
export function stripJarvisActionJson(text: string): string {
  let out = text;
  // Fenced JSON that contains actions or tasks
  out = out.replace(
    /```(?:json)?\s*\{[\s\S]*?(?:"actions"|"tasks")[\s\S]*?\}\s*```/gi,
    "",
  );
  // Bare trailing actions object (best-effort)
  out = out.replace(
    /\n?\s*\{\s*"actions"\s*:\s*\[[\s\S]*?\]\s*\}\s*$/g,
    "",
  );
  // Collapse excess blank lines
  out = out.replace(/\n{3,}/g, "\n\n").trim();
  return out;
}

/**
 * Detect false-success claims — model saying it created/saved without tool ok.
 * Used in tests + optional soft warning; never treat as success.
 */
export function looksLikeFalseMutationClaim(text: string): boolean {
  const lower = text.toLowerCase();
  return (
    /\bi (?:have |just )?(?:created|added|saved|updated|deleted|trashed)\b/.test(
      lower,
    ) ||
    /\b(?:note|task) (?:has been|was) (?:created|added|saved)\b/.test(lower)
  );
}

/** Deterministic quick commands — no LLM. */
export type JarvisQuickCommand = {
  id: string;
  label: string;
  action: JarvisAction;
};

export const JARVIS_APPEARANCE_QUICK_COMMANDS: JarvisQuickCommand[] = [
  {
    id: "theme-dark",
    label: "Dark theme",
    action: { type: "setTheme", preset: "founder-dark" },
  },
  {
    id: "theme-light",
    label: "Soft Light",
    action: { type: "setTheme", preset: "founder-soft-light" },
  },
  {
    id: "accent-emerald",
    label: "Accent emerald",
    action: { type: "setAccent", mode: "custom", preset: "emerald", hex: ACCENT_PRESETS.emerald.hex },
  },
  {
    id: "accent-cyan",
    label: "Accent cyan",
    action: { type: "setAccent", mode: "custom", preset: "cyan", hex: ACCENT_PRESETS.cyan.hex },
  },
  {
    id: "neon-on",
    label: "Neon on",
    action: { type: "setNeonEdge", value: "on" },
  },
  {
    id: "neon-off",
    label: "Neon off",
    action: { type: "setNeonEdge", value: "off" },
  },
];

export function friendlyAssistError(err: unknown, status?: number): string {
  const msg = err instanceof Error ? err.message : String(err);
  const lower = msg.toLowerCase();
  const code = status ?? (err as { status?: number })?.status;
  if (
    code === 503 ||
    code === 502 ||
    code === 504 ||
    lower.includes("503") ||
    lower.includes("502") ||
    lower.includes("504") ||
    lower.includes("overloaded") ||
    lower.includes("capacity") ||
    lower.includes("unavailable")
  ) {
    return "AI is briefly overloaded. Tap Retry to try the next free provider — your data is fine.";
  }
  if (code === 429 || lower.includes("429") || lower.includes("rate")) {
    return "Free AI is rate-limited right now. Tap Retry in a moment — your data is fine.";
  }
  return msg || "JARVIS could not complete that request.";
}
