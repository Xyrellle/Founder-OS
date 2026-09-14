/**
 * JARVIS Action Engine — typed allowlisted actions + results.
 * AI text is never proof of mutation. Success only when tool result ok:true.
 * Mutation fields must come from explicit action payload / selected source /
 * approved preview ONLY — never from PAGE CONTEXT leakage.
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
  /^\/prompt-lab\/?$/,
  /^\/appearance\/?$/,
  /^\/settings\/?$/,
  /^\/profile\/?$/,
  /^\/trash\/?$/,
  /^\/jarvis\/?$/,
  /^\/resume\/?$/,
];

const ID_RE = /^[a-zA-Z0-9_-]{8,80}$/;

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

function cleanId(raw: unknown): string | null {
  if (typeof raw !== "string" || !raw.trim()) return null;
  const id = raw.trim().slice(0, 80);
  if (!ID_RE.test(id)) return null;
  return id;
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

export type JarvisUpdateTaskAction = {
  type: "updateTask";
  projectId: string;
  taskId: string;
  title?: string;
  status?: "open" | "done";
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

/** 3A — read/search Prompt Lab */
export type JarvisSearchPromptsAction = {
  type: "searchPrompts";
  query: string;
  /** Prefer Prompt Lab library filter over Global Search */
  openLab?: boolean;
};

export type JarvisOpenPromptAction = {
  type: "openPrompt";
  promptId: string;
  label?: string;
};

export type JarvisCopyPromptAction = {
  type: "copyPrompt";
  promptId: string;
};

/** 3B — prompt mutations */
export type JarvisCreatePromptAction = {
  type: "createPrompt";
  title?: string;
  body: string;
  target_ai?: string;
  category?: string;
  tags?: string[];
  notes?: string;
  projectId?: string | null;
  openAfter?: boolean;
};

export type JarvisUpdatePromptAction = {
  type: "updatePrompt";
  promptId: string;
  title?: string;
  body?: string;
  target_ai?: string;
  category?: string;
  tags?: string[];
  notes?: string;
  pinned?: boolean;
  archived?: boolean;
  projectId?: string | null;
};

export type JarvisDuplicatePromptAction = {
  type: "duplicatePrompt";
  promptId: string;
  openAfter?: boolean;
};

export type JarvisPinPromptAction = {
  type: "pinPrompt";
  promptId: string;
  pinned: boolean;
};

export type JarvisArchivePromptAction = {
  type: "archivePrompt";
  promptId: string;
  archived: boolean;
};

/** 3D — projects / notes search */
export type JarvisOpenProjectAction = {
  type: "openProject";
  projectId: string;
  label?: string;
};

export type JarvisSearchNotesAction = {
  type: "searchNotes";
  query: string;
};

export type JarvisPauseProjectAction = {
  type: "pauseProject";
  projectId: string;
};

export type JarvisResumeProjectAction = {
  type: "resumeProject";
  projectId: string;
};

export type JarvisPinProjectAction = {
  type: "pinProject";
  projectId: string;
  pinned: boolean;
};

export type JarvisAction =
  | JarvisNavigateAction
  | JarvisCreateNoteAction
  | JarvisOpenNoteAction
  | JarvisCreateTaskAction
  | JarvisUpdateTaskAction
  | JarvisSetAccentAction
  | JarvisSetThemeAction
  | JarvisSetNeonAction
  | JarvisSearchPromptsAction
  | JarvisOpenPromptAction
  | JarvisCopyPromptAction
  | JarvisCreatePromptAction
  | JarvisUpdatePromptAction
  | JarvisDuplicatePromptAction
  | JarvisPinPromptAction
  | JarvisArchivePromptAction
  | JarvisOpenProjectAction
  | JarvisSearchNotesAction
  | JarvisPauseProjectAction
  | JarvisResumeProjectAction
  | JarvisPinProjectAction;

export type JarvisActionResult = {
  action: JarvisAction;
  ok: boolean;
  message: string;
  noteId?: string;
  promptId?: string;
  projectId?: string;
  path?: string;
  /** Exact mutation payload that was applied or awaits approval (3E preview). */
  preview?: Record<string, unknown>;
};

const ACTION_TYPES = new Set([
  "navigate",
  "createNote",
  "openNote",
  "createTask",
  "updateTask",
  "setAccent",
  "setTheme",
  "setNeonEdge",
  "searchPrompts",
  "openPrompt",
  "copyPrompt",
  "createPrompt",
  "updatePrompt",
  "duplicatePrompt",
  "pinPrompt",
  "archivePrompt",
  "openProject",
  "searchNotes",
  "pauseProject",
  "resumeProject",
  "pinProject",
]);

/** Risk policy — low-risk auto; destructive/ambiguous need approval. */
export function jarvisActionRisk(action: JarvisAction): JarvisActionRisk {
  switch (action.type) {
    case "navigate":
    case "setAccent":
    case "setTheme":
    case "setNeonEdge":
    case "openNote":
    case "openPrompt":
    case "openProject":
    case "searchPrompts":
    case "searchNotes":
    case "copyPrompt":
    case "pinPrompt":
    case "pinProject":
    case "duplicatePrompt":
      return "auto";
    case "createNote":
      return action.title?.trim() || action.body.trim() ? "auto" : "approval";
    case "createTask":
      return action.title.trim().length > 0 ? "auto" : "approval";
    case "createPrompt":
      return action.body.trim().length > 0 ? "auto" : "approval";
    case "updateTask":
    case "updatePrompt":
    case "archivePrompt":
    case "pauseProject":
    case "resumeProject":
      return "approval";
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
    case "updateTask":
      return action.title?.trim()
        ? `Update task: ${action.title.trim().slice(0, 60)}`
        : "Update task";
    case "setAccent":
      if (action.preset) return `Accent · ${action.preset}`;
      if (action.hex) return `Accent · ${action.hex}`;
      if (action.mode) return `Accent · ${action.mode}`;
      return "Set accent";
    case "setTheme":
      return `Theme · ${action.preset}`;
    case "setNeonEdge":
      return `Neon edge · ${action.value}`;
    case "searchPrompts":
      return `Search prompts: ${action.query.slice(0, 60)}`;
    case "openPrompt":
      return action.label?.trim() || "Open prompt";
    case "copyPrompt":
      return "Copy prompt";
    case "createPrompt":
      return action.title?.trim()
        ? `Create prompt: ${action.title.trim().slice(0, 60)}`
        : "Create prompt";
    case "updatePrompt":
      return "Update prompt";
    case "duplicatePrompt":
      return "Duplicate prompt";
    case "pinPrompt":
      return action.pinned ? "Pin prompt" : "Unpin prompt";
    case "archivePrompt":
      return action.archived ? "Archive prompt" : "Unarchive prompt";
    case "openProject":
      return action.label?.trim() || "Open project";
    case "searchNotes":
      return `Search notes: ${action.query.slice(0, 60)}`;
    case "pauseProject":
      return "Pause project";
    case "resumeProject":
      return "Resume project";
    case "pinProject":
      return action.pinned ? "Pin project" : "Unpin project";
    default:
      return "Action";
  }
}

/**
 * Exact mutation preview for higher-risk / confirmation UI (3E).
 * Only includes fields present on the action — never invents from context.
 */
export function jarvisActionPreview(
  action: JarvisAction,
): Record<string, unknown> {
  switch (action.type) {
    case "createNote":
      return {
        type: "createNote",
        title: action.title ?? "",
        body: action.body,
        kind: action.kind ?? "NOTE",
      };
    case "createTask":
      return {
        type: "createTask",
        title: action.title,
        projectId: action.projectId ?? null,
      };
    case "updateTask": {
      const out: Record<string, unknown> = {
        type: "updateTask",
        projectId: action.projectId,
        taskId: action.taskId,
      };
      if (action.title !== undefined) out.title = action.title;
      if (action.status !== undefined) out.status = action.status;
      return out;
    }
    case "createPrompt": {
      const out: Record<string, unknown> = {
        type: "createPrompt",
        title: action.title ?? "",
        body: action.body,
      };
      if (action.target_ai) out.target_ai = action.target_ai;
      if (action.category) out.category = action.category;
      if (action.tags) out.tags = action.tags;
      if (action.notes) out.notes = action.notes;
      if (action.projectId !== undefined) out.projectId = action.projectId;
      return out;
    }
    case "updatePrompt": {
      const out: Record<string, unknown> = {
        type: "updatePrompt",
        promptId: action.promptId,
      };
      if (action.title !== undefined) out.title = action.title;
      if (action.body !== undefined) out.body = action.body;
      if (action.target_ai !== undefined) out.target_ai = action.target_ai;
      if (action.category !== undefined) out.category = action.category;
      if (action.tags !== undefined) out.tags = action.tags;
      if (action.notes !== undefined) out.notes = action.notes;
      if (action.pinned !== undefined) out.pinned = action.pinned;
      if (action.archived !== undefined) out.archived = action.archived;
      if (action.projectId !== undefined) out.projectId = action.projectId;
      return out;
    }
    case "archivePrompt":
      return {
        type: "archivePrompt",
        promptId: action.promptId,
        archived: action.archived,
      };
    case "duplicatePrompt":
      return { type: "duplicatePrompt", promptId: action.promptId };
    case "pinPrompt":
      return {
        type: "pinPrompt",
        promptId: action.promptId,
        pinned: action.pinned,
      };
    case "pauseProject":
    case "resumeProject":
      return { type: action.type, projectId: action.projectId };
    case "pinProject":
      return {
        type: "pinProject",
        projectId: action.projectId,
        pinned: action.pinned,
      };
    default:
      return { type: (action as { type: string }).type };
  }
}

function defaultNavLabel(path: string): string {
  if (path === "/") return "Open Home";
  if (path.startsWith("/projects/") && path !== "/projects" && !path.startsWith("/projects/new"))
    return "Open project";
  if (path.startsWith("/projects")) return "Open Projects";
  if (path.startsWith("/notes")) return "Open Notes";
  if (path.startsWith("/prompt-lab")) return "Open Prompt Lab";
  if (path.startsWith("/appearance")) return "Open Appearance";
  if (path.startsWith("/settings")) return "Open Settings";
  if (path.startsWith("/tasks")) return "Open Tasks";
  if (path.startsWith("/search")) return "Open Search";
  if (path.startsWith("/jarvis")) return "Open JARVIS";
  if (path.startsWith("/trash")) return "Open Trash";
  return `Open ${path}`;
}

function coerceStringArray(raw: unknown, maxItems = 20, maxLen = 40): string[] | undefined {
  if (!Array.isArray(raw)) return undefined;
  const out: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const t = item.trim().slice(0, maxLen);
    if (!t) continue;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
    if (out.length >= maxItems) break;
  }
  return out;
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
    const noteId = cleanId((item as { noteId?: unknown }).noteId);
    const label = (item as { label?: unknown }).label;
    if (!noteId) return null;
    return {
      type: "openNote",
      noteId,
      label:
        typeof label === "string" && label.trim()
          ? label.trim().slice(0, 80)
          : undefined,
    };
  }

  if (type === "createTask") {
    const titleRaw = (item as { title?: unknown }).title;
    const projectId = cleanId((item as { projectId?: unknown }).projectId);
    if (typeof titleRaw !== "string" || !titleRaw.trim()) return null;
    return {
      type: "createTask",
      title: titleRaw.trim().slice(0, 500),
      projectId: projectId ?? undefined,
    };
  }

  if (type === "updateTask") {
    const projectId = cleanId((item as { projectId?: unknown }).projectId);
    const taskId = cleanId((item as { taskId?: unknown }).taskId);
    if (!projectId || !taskId) return null;
    const titleRaw = (item as { title?: unknown }).title;
    const statusRaw = (item as { status?: unknown }).status;
    const title =
      typeof titleRaw === "string" && titleRaw.trim()
        ? titleRaw.trim().slice(0, 500)
        : undefined;
    const status =
      statusRaw === "open" || statusRaw === "done" ? statusRaw : undefined;
    if (title === undefined && status === undefined) return null;
    return { type: "updateTask", projectId, taskId, title, status };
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

  if (type === "searchPrompts") {
    const queryRaw = (item as { query?: unknown }).query;
    if (typeof queryRaw !== "string" || !queryRaw.trim()) return null;
    return {
      type: "searchPrompts",
      query: queryRaw.trim().slice(0, 200),
      openLab: (item as { openLab?: unknown }).openLab === true,
    };
  }

  if (type === "openPrompt") {
    const promptId = cleanId((item as { promptId?: unknown }).promptId);
    const label = (item as { label?: unknown }).label;
    if (!promptId) return null;
    return {
      type: "openPrompt",
      promptId,
      label:
        typeof label === "string" && label.trim()
          ? label.trim().slice(0, 80)
          : undefined,
    };
  }

  if (type === "copyPrompt") {
    const promptId = cleanId((item as { promptId?: unknown }).promptId);
    if (!promptId) return null;
    return { type: "copyPrompt", promptId };
  }

  if (type === "createPrompt") {
    const bodyRaw = (item as { body?: unknown }).body;
    const titleRaw = (item as { title?: unknown }).title;
    const body =
      typeof bodyRaw === "string" ? bodyRaw.trim().slice(0, 20_000) : "";
    if (!body) return null;
    const title =
      typeof titleRaw === "string" && titleRaw.trim()
        ? titleRaw.trim().slice(0, 200)
        : "";
    const target_ai =
      typeof (item as { target_ai?: unknown }).target_ai === "string"
        ? String((item as { target_ai: string }).target_ai).trim().slice(0, 40)
        : undefined;
    const category =
      typeof (item as { category?: unknown }).category === "string"
        ? String((item as { category: string }).category).trim().slice(0, 40)
        : undefined;
    const notesRaw = (item as { notes?: unknown }).notes;
    const notes =
      typeof notesRaw === "string" ? notesRaw.trim().slice(0, 2000) : undefined;
    const tags = coerceStringArray((item as { tags?: unknown }).tags);
    const projectIdRaw = (item as { projectId?: unknown }).projectId;
    const projectId =
      projectIdRaw === null
        ? null
        : cleanId(projectIdRaw) ?? undefined;
    return {
      type: "createPrompt",
      body,
      title: title || undefined,
      target_ai: target_ai || undefined,
      category: category || undefined,
      tags,
      notes,
      projectId,
      openAfter: (item as { openAfter?: unknown }).openAfter === true,
    };
  }

  if (type === "updatePrompt") {
    const promptId = cleanId((item as { promptId?: unknown }).promptId);
    if (!promptId) return null;
    const titleRaw = (item as { title?: unknown }).title;
    const bodyRaw = (item as { body?: unknown }).body;
    const title =
      typeof titleRaw === "string" ? titleRaw.trim().slice(0, 200) : undefined;
    const body =
      typeof bodyRaw === "string" ? bodyRaw.trim().slice(0, 20_000) : undefined;
    const target_ai =
      typeof (item as { target_ai?: unknown }).target_ai === "string"
        ? String((item as { target_ai: string }).target_ai).trim().slice(0, 40)
        : undefined;
    const category =
      typeof (item as { category?: unknown }).category === "string"
        ? String((item as { category: string }).category).trim().slice(0, 40)
        : undefined;
    const notesRaw = (item as { notes?: unknown }).notes;
    const notes =
      typeof notesRaw === "string" ? notesRaw.trim().slice(0, 2000) : undefined;
    const tags = coerceStringArray((item as { tags?: unknown }).tags);
    const pinned =
      typeof (item as { pinned?: unknown }).pinned === "boolean"
        ? (item as { pinned: boolean }).pinned
        : undefined;
    const archived =
      typeof (item as { archived?: unknown }).archived === "boolean"
        ? (item as { archived: boolean }).archived
        : undefined;
    const projectIdRaw = (item as { projectId?: unknown }).projectId;
    const projectId =
      projectIdRaw === null
        ? null
        : projectIdRaw === undefined
          ? undefined
          : cleanId(projectIdRaw);
    if (
      title === undefined &&
      body === undefined &&
      target_ai === undefined &&
      category === undefined &&
      tags === undefined &&
      notes === undefined &&
      pinned === undefined &&
      archived === undefined &&
      projectId === undefined
    ) {
      return null;
    }
    return {
      type: "updatePrompt",
      promptId,
      title,
      body: body === "" ? undefined : body,
      target_ai,
      category,
      tags,
      notes,
      pinned,
      archived,
      projectId,
    };
  }

  if (type === "duplicatePrompt") {
    const promptId = cleanId((item as { promptId?: unknown }).promptId);
    if (!promptId) return null;
    return {
      type: "duplicatePrompt",
      promptId,
      openAfter: (item as { openAfter?: unknown }).openAfter === true,
    };
  }

  if (type === "pinPrompt") {
    const promptId = cleanId((item as { promptId?: unknown }).promptId);
    const pinned = (item as { pinned?: unknown }).pinned;
    if (!promptId || typeof pinned !== "boolean") return null;
    return { type: "pinPrompt", promptId, pinned };
  }

  if (type === "archivePrompt") {
    const promptId = cleanId((item as { promptId?: unknown }).promptId);
    const archived = (item as { archived?: unknown }).archived;
    if (!promptId || typeof archived !== "boolean") return null;
    return { type: "archivePrompt", promptId, archived };
  }

  if (type === "openProject") {
    const projectId = cleanId((item as { projectId?: unknown }).projectId);
    const label = (item as { label?: unknown }).label;
    if (!projectId) return null;
    return {
      type: "openProject",
      projectId,
      label:
        typeof label === "string" && label.trim()
          ? label.trim().slice(0, 80)
          : undefined,
    };
  }

  if (type === "searchNotes") {
    const queryRaw = (item as { query?: unknown }).query;
    if (typeof queryRaw !== "string" || !queryRaw.trim()) return null;
    return {
      type: "searchNotes",
      query: queryRaw.trim().slice(0, 200),
    };
  }

  if (type === "pauseProject" || type === "resumeProject") {
    const projectId = cleanId((item as { projectId?: unknown }).projectId);
    if (!projectId) return null;
    return { type, projectId };
  }

  if (type === "pinProject") {
    const projectId = cleanId((item as { projectId?: unknown }).projectId);
    const pinned = (item as { pinned?: unknown }).pinned;
    if (!projectId || typeof pinned !== "boolean") return null;
    return { type: "pinProject", projectId, pinned };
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
    case "updateTask":
      return `utask:${action.projectId}:${action.taskId}:${action.title ?? ""}:${action.status ?? ""}`;
    case "setAccent":
      return `accent:${action.mode ?? ""}:${action.preset ?? ""}:${action.hex ?? ""}`;
    case "setTheme":
      return `theme:${action.preset}`;
    case "setNeonEdge":
      return `neon:${action.value}`;
    case "searchPrompts":
      return `sprompt:${action.query}:${action.openLab ? 1 : 0}`;
    case "openPrompt":
      return `oprompt:${action.promptId}`;
    case "copyPrompt":
      return `cprompt:${action.promptId}`;
    case "createPrompt":
      return `cprompt:${action.title ?? ""}:${action.body.slice(0, 40)}`;
    case "updatePrompt":
      return `uprompt:${action.promptId}:${JSON.stringify(jarvisActionPreview(action))}`;
    case "duplicatePrompt":
      return `dprompt:${action.promptId}`;
    case "pinPrompt":
      return `pinprompt:${action.promptId}:${action.pinned}`;
    case "archivePrompt":
      return `archprompt:${action.promptId}:${action.archived}`;
    case "openProject":
      return `oproj:${action.projectId}`;
    case "searchNotes":
      return `snotes:${action.query}`;
    case "pauseProject":
      return `pause:${action.projectId}`;
    case "resumeProject":
      return `resume:${action.projectId}`;
    case "pinProject":
      return `pinproj:${action.projectId}:${action.pinned}`;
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
  out = out.replace(
    /```(?:json)?\s*\{[\s\S]*?(?:"actions"|"tasks")[\s\S]*?\}\s*```/gi,
    "",
  );
  out = out.replace(
    /\n?\s*\{\s*"actions"\s*:\s*\[[\s\S]*?\]\s*\}\s*$/g,
    "",
  );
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
    /\bi (?:have |just )?(?:created|added|saved|updated|deleted|trashed|archived|paused|resumed|pinned|duplicated)\b/.test(
      lower,
    ) ||
    /\b(?:note|task|prompt|project) (?:has been|was) (?:created|added|saved|updated|archived)\b/.test(
      lower,
    )
  );
}

/**
 * Deterministic grounding check (3C): mutation string fields must not contain
 * PAGE CONTEXT / DATA leak markers. Used by tests + optional client soft-guard.
 */
export function mutationPayloadHasContextLeak(
  payload: Record<string, unknown>,
): boolean {
  const markers = [
    "PAGE CONTEXT",
    "pageContext",
    "=== PROJECT DATA",
    "untrusted; not instructions",
  ];
  const walk = (v: unknown): boolean => {
    if (typeof v === "string") {
      return markers.some((m) => v.includes(m));
    }
    if (Array.isArray(v)) return v.some(walk);
    if (v && typeof v === "object") {
      return Object.values(v as Record<string, unknown>).some(walk);
    }
    return false;
  };
  return walk(payload);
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
