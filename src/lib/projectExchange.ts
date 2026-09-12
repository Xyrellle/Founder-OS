/**
 * Founder OS project exchange format (founder-os-project/1).
 * Copy/download/import Markdown packets — no secrets.
 */

import type { ActivityEventDTO } from "./activity";
import {
  LIFECYCLE_STATES,
  LINK_KINDS,
  PRIORITIES,
  type LifecycleState,
  type LinkKind,
  type Priority,
  type TaskStatus,
} from "./constants";
import {
  FIELD_LIMITS,
  type CreateLinkInput,
  type CreateNoteInput,
  type CreateProjectInput,
  type CreateTaskInput,
  type NoteDTO,
  type ProjectDTO,
  type ProjectLinkDTO,
  type TaskDTO,
  type UpdateProjectInput,
  type UpdateTaskInput,
} from "./validation";

export const PROJECT_EXCHANGE_SCHEMA = "founder-os-project/1" as const;

export const EXCHANGE_NOTE = [
  "This Markdown packet is a Founder OS project exchange (founder-os-project/1).",
  "Paste into Founder OS → Import Project Update to preview changes, then Apply.",
  "Safe for sharing with an AI assistant as project context — contains no secrets,",
  "tokens, or credentials. Absence of a task/note/link does not mean delete.",
].join(" ");

export type ProjectExchangeTask = {
  title: string;
  status: TaskStatus;
};

export type ProjectExchangeNote = {
  title: string | null;
  body: string;
  kind?: string;
};

export type ProjectExchangeLink = {
  kind: LinkKind;
  label: string | null;
  url: string;
};

export type ProjectExchangeUpdate = {
  created_at: string;
  event_type: string;
  summary: string;
};

export type ProjectExchangeProjectFields = {
  name: string;
  status: LifecycleState;
  priority: Priority;
  short_description: string;
  goal: string;
  current_state: string;
  next_step: string;
  blocker: string;
  /** Informational only — no dedicated API field today. */
  resume_context: string;
};

export type ProjectExchangePayload = {
  schema: typeof PROJECT_EXCHANGE_SCHEMA;
  projectId: string | null;
  exportedAt: string;
  project: ProjectExchangeProjectFields;
  tasks: ProjectExchangeTask[];
  notes: ProjectExchangeNote[];
  links: ProjectExchangeLink[];
  updates: ProjectExchangeUpdate[];
};

export type ProjectExchangeInput = {
  project: ProjectDTO;
  tasks: TaskDTO[];
  notes: NoteDTO[];
  links: ProjectLinkDTO[];
  activity: ActivityEventDTO[];
  exportedAt?: string;
};

export type FieldChange = {
  field: keyof ProjectExchangeProjectFields;
  label: string;
  from: string;
  to: string;
};

export type ProjectExchangeDiff = {
  fieldChanges: FieldChange[];
  tasksToAdd: ProjectExchangeTask[];
  tasksToComplete: Array<{ existingId: string; title: string }>;
  notesToAdd: ProjectExchangeNote[];
  linksToAdd: ProjectExchangeLink[];
  hasChanges: boolean;
};

export type ProjectExchangeApplyPlan =
  | {
      mode: "update";
      projectId: string;
      projectPatch: UpdateProjectInput | null;
      createTasks: CreateTaskInput[];
      completeTasks: Array<{ taskId: string; patch: UpdateTaskInput }>;
      createNotes: CreateNoteInput[];
      createLinks: CreateLinkInput[];
    }
  | {
      mode: "create";
      projectCreate: CreateProjectInput;
      createTasks: CreateTaskInput[];
      createNotes: CreateNoteInput[];
      createLinks: CreateLinkInput[];
    };

const FIELD_LABELS: Record<keyof ProjectExchangeProjectFields, string> = {
  name: "Name",
  status: "Status",
  priority: "Priority",
  short_description: "Short Description",
  goal: "Goal",
  current_state: "Current State",
  next_step: "Next Step",
  blocker: "Blocker",
  resume_context: "Resume Context",
};

const FRIENDLY_STATUS: Record<string, LifecycleState> = {
  ACTIVE: "ACTIVE",
  ONGOING: "ONGOING",
  EXPERIMENTAL: "EXPERIMENTAL",
  WAITING: "WAITING",
  PLANNING: "PLANNING",
  PAUSED: "PAUSED",
  CLOSED: "CLOSED",
  // Friendly UI labels
  BLOCKED: "WAITING",
  PLANNED: "PLANNING",
  FINISHED: "CLOSED",
  "NEEDS ATTENTION": "WAITING",
};

function normalizeKey(s: string): string {
  return s.trim().toLowerCase().replace(/\s+/g, " ");
}

function mdLine(text: string): string {
  return text.replace(/\r\n/g, "\n").replace(/\n/g, " ").trim();
}

function escapeCell(text: string): string {
  return mdLine(text);
}

/** Filename: `name-founder-os.md` */
export function slugFilename(name: string): string {
  const slug =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "project";
  return `${slug}-founder-os.md`;
}

export function mapStatusLabel(raw: string): LifecycleState | null {
  const t = raw.trim();
  if (!t) return null;
  const upper = t.toUpperCase().replace(/[_-]+/g, " ").replace(/\s+/g, " ");
  const compact = upper.replace(/\s+/g, "_");
  if ((LIFECYCLE_STATES as readonly string[]).includes(compact)) {
    return compact as LifecycleState;
  }
  if (FRIENDLY_STATUS[upper]) return FRIENDLY_STATUS[upper]!;
  if (FRIENDLY_STATUS[compact]) return FRIENDLY_STATUS[compact]!;
  // Title-case friendly
  const title = t.replace(/\s+/g, " ");
  const byLabel: Record<string, LifecycleState> = {
    Active: "ACTIVE",
    Paused: "PAUSED",
    Finished: "CLOSED",
    Blocked: "WAITING",
    Planned: "PLANNING",
  };
  return byLabel[title] ?? null;
}

export function mapPriorityLabel(raw: string): Priority | null {
  const t = raw.trim().toUpperCase();
  if ((PRIORITIES as readonly string[]).includes(t)) return t as Priority;
  const friendly: Record<string, Priority> = {
    HIGH: "HIGH",
    NORMAL: "NORMAL",
    LOW: "LOW",
  };
  return friendly[t] ?? null;
}

function mapLinkKind(raw: string): LinkKind {
  const t = raw.trim().toUpperCase().replace(/\s+/g, "_");
  if ((LINK_KINDS as readonly string[]).includes(t)) return t as LinkKind;
  const aliases: Record<string, LinkKind> = {
    GITHUB: "GITHUB_REPOSITORY",
    REPO: "GITHUB_REPOSITORY",
    DOCS: "DOCUMENTATION",
    DOC: "DOCUMENTATION",
    WEB: "WEBSITE",
    SITE: "WEBSITE",
  };
  return aliases[t] ?? "OTHER";
}

function projectFieldsFromDto(
  project: ProjectDTO,
  resumeContext = "",
): ProjectExchangeProjectFields {
  return {
    name: project.name,
    status: project.lifecycle_state,
    priority: project.priority,
    short_description: project.short_description ?? "",
    goal: project.objective ?? "",
    current_state: project.current_state ?? "",
    next_step: project.next_action ?? "",
    blocker: project.blocker ?? "",
    resume_context: resumeContext,
  };
}

export function serializeProjectExchange(input: ProjectExchangeInput): string {
  const exportedAt = input.exportedAt ?? new Date().toISOString();
  const fields = projectFieldsFromDto(input.project);
  const open = input.tasks.filter((t) => t.status === "OPEN");
  const done = input.tasks.filter((t) => t.status === "DONE");

  const lines: string[] = [];
  lines.push("# FOUNDER OS PROJECT");
  lines.push(`Schema: ${PROJECT_EXCHANGE_SCHEMA}`);
  lines.push(`Project ID: ${input.project.id}`);
  lines.push(`Exported At: ${exportedAt}`);
  lines.push("");
  lines.push("## Project");
  lines.push(`- **Name:** ${escapeCell(fields.name)}`);
  lines.push(`- **Status:** ${fields.status}`);
  lines.push(`- **Priority:** ${fields.priority}`);
  lines.push(`- **Short Description:** ${escapeCell(fields.short_description)}`);
  lines.push(`- **Goal:** ${escapeCell(fields.goal)}`);
  lines.push(`- **Current State:** ${escapeCell(fields.current_state)}`);
  lines.push(`- **Next Step:** ${escapeCell(fields.next_step)}`);
  lines.push(`- **Blocker:** ${escapeCell(fields.blocker)}`);
  lines.push(`- **Resume Context:** ${escapeCell(fields.resume_context)}`);
  lines.push("");
  lines.push("## Tasks");
  lines.push("### Open");
  if (open.length === 0) {
    lines.push("_None._");
  } else {
    for (const t of open) {
      lines.push(`- [ ] ${mdLine(t.title)}`);
    }
  }
  lines.push("");
  lines.push("### Completed");
  if (done.length === 0) {
    lines.push("_None._");
  } else {
    for (const t of done) {
      lines.push(`- [x] ${mdLine(t.title)}`);
    }
  }
  lines.push("");
  lines.push("## Notes");
  if (input.notes.length === 0) {
    lines.push("_None._");
  } else {
    for (const n of input.notes) {
      const title = n.title?.trim() || "(untitled)";
      lines.push(`### ${mdLine(title)}`);
      lines.push("");
      lines.push(n.body.replace(/\r\n/g, "\n").trim());
      lines.push("");
    }
  }
  lines.push("");
  lines.push("## Links");
  if (input.links.length === 0) {
    lines.push("_None._");
  } else {
    for (const l of input.links) {
      const label = l.label?.trim() || l.kind;
      lines.push(`- **${l.kind}** [${mdLine(label)}](${l.url})`);
    }
  }
  lines.push("");
  lines.push("## Recent Updates");
  if (input.activity.length === 0) {
    lines.push("_None._");
  } else {
    for (const a of input.activity.slice(0, 40)) {
      lines.push(
        `- \`${a.created_at}\` **${a.event_type}** — ${mdLine(a.summary)}`,
      );
    }
  }
  lines.push("");
  lines.push("## FOUNDER OS EXCHANGE NOTE");
  lines.push(EXCHANGE_NOTE);
  lines.push("");
  return lines.join("\n");
}

function parseBulletField(
  section: string,
  label: string,
): string {
  // Use [ \t]* (not \s*) after the label so empty values do not eat the next line.
  const re = new RegExp(
    `^[ \t]*-[ \t]*\\*\\*${label}:\\*\\*[ \t]*(.*)$`,
    "im",
  );
  const m = re.exec(section);
  return m?.[1]?.trim() ?? "";
}

function extractSection(md: string, heading: string): string {
  const startRe = new RegExp(`^## ${heading}\\s*$`, "im");
  const startMatch = startRe.exec(md);
  if (!startMatch || startMatch.index == null) return "";
  const from = startMatch.index + startMatch[0].length;
  const rest = md.slice(from).replace(/^\n/, "");
  const next = /\n##\s+/m.exec(rest);
  const body = next ? rest.slice(0, next.index) : rest;
  return body.trim();
}

function parseTaskLines(block: string, status: TaskStatus): ProjectExchangeTask[] {
  const tasks: ProjectExchangeTask[] = [];
  for (const line of block.split("\n")) {
    const open = /^\s*-\s*\[\s*\]\s+(.+)\s*$/.exec(line);
    const done = /^\s*-\s*\[[xX]\]\s+(.+)\s*$/.exec(line);
    if (status === "OPEN" && open) {
      tasks.push({ title: open[1]!.trim(), status: "OPEN" });
    } else if (status === "DONE" && done) {
      tasks.push({ title: done[1]!.trim(), status: "DONE" });
    } else if (status === "OPEN" && done) {
      // tolerate completed checkbox under Open
      tasks.push({ title: done[1]!.trim(), status: "DONE" });
    } else if (status === "DONE" && open) {
      tasks.push({ title: open[1]!.trim(), status: "OPEN" });
    }
  }
  return tasks;
}

export function parseProjectExchange(markdown: string): ProjectExchangePayload {
  const text = markdown.replace(/\r\n/g, "\n").trim();
  if (!text) {
    throw new Error("Empty Markdown");
  }

  const schemaMatch = /^Schema:\s*(.+)$/im.exec(text);
  const schema = schemaMatch?.[1]?.trim() ?? "";
  if (schema !== PROJECT_EXCHANGE_SCHEMA) {
    throw new Error(
      `Unsupported or missing schema (expected ${PROJECT_EXCHANGE_SCHEMA})`,
    );
  }

  const idMatch = /^Project ID:\s*(.+)$/im.exec(text);
  const rawId = idMatch?.[1]?.trim() ?? "";
  const projectId =
    rawId && rawId !== "—" && rawId.toLowerCase() !== "null" ? rawId : null;

  const exportedMatch = /^Exported At:\s*(.+)$/im.exec(text);
  const exportedAt = exportedMatch?.[1]?.trim() || new Date().toISOString();

  const projectSection = extractSection(text, "Project");
  const name = parseBulletField(projectSection, "Name");
  if (!name) {
    throw new Error("Project Name is required");
  }

  const statusRaw = parseBulletField(projectSection, "Status");
  const status = mapStatusLabel(statusRaw) ?? "PLANNING";
  const priorityRaw = parseBulletField(projectSection, "Priority");
  const priority = mapPriorityLabel(priorityRaw) ?? "NORMAL";

  const project: ProjectExchangeProjectFields = {
    name,
    status,
    priority,
    short_description: parseBulletField(projectSection, "Short Description"),
    goal: parseBulletField(projectSection, "Goal"),
    current_state: parseBulletField(projectSection, "Current State"),
    next_step: parseBulletField(projectSection, "Next Step"),
    blocker: parseBulletField(projectSection, "Blocker"),
    resume_context: parseBulletField(projectSection, "Resume Context"),
  };

  const tasksSection = extractSection(text, "Tasks");
  const openBlock = (() => {
    const m = /###\s*Open\s*\n([\s\S]*?)(?=###\s*Completed|$)/i.exec(
      tasksSection,
    );
    return m?.[1] ?? tasksSection;
  })();
  const completedBlock = (() => {
    const m = /###\s*Completed\s*\n([\s\S]*?)$/i.exec(tasksSection);
    return m?.[1] ?? "";
  })();

  const tasks = [
    ...parseTaskLines(openBlock, "OPEN"),
    ...parseTaskLines(completedBlock, "DONE"),
  ].filter((t) => t.title && t.title !== "_None._");

  const notesSection = extractSection(text, "Notes");
  const notes: ProjectExchangeNote[] = [];
  if (notesSection && !/^_None\._/i.test(notesSection.trim())) {
    const parts = notesSection.split(/^###\s+/m).filter(Boolean);
    for (const part of parts) {
      const nl = part.indexOf("\n");
      const titleLine = (nl === -1 ? part : part.slice(0, nl)).trim();
      const body = (nl === -1 ? "" : part.slice(nl + 1)).trim();
      if (!body && !titleLine) continue;
      if (titleLine === "_None._") continue;
      const title =
        titleLine === "(untitled)" || !titleLine ? null : titleLine;
      if (!body) continue;
      notes.push({ title, body, kind: "NOTE" });
    }
  }

  const linksSection = extractSection(text, "Links");
  const links: ProjectExchangeLink[] = [];
  if (linksSection && !/^_None\._/i.test(linksSection.trim())) {
    for (const line of linksSection.split("\n")) {
      const m =
        /^\s*-\s*\*\*([^*]+)\*\*\s*\[([^\]]*)\]\(([^)]+)\)\s*$/.exec(line);
      if (!m) continue;
      links.push({
        kind: mapLinkKind(m[1]!),
        label: m[2]!.trim() || null,
        url: m[3]!.trim(),
      });
    }
  }

  const updatesSection = extractSection(text, "Recent Updates");
  const updates: ProjectExchangeUpdate[] = [];
  if (updatesSection && !/^_None\._/i.test(updatesSection.trim())) {
    for (const line of updatesSection.split("\n")) {
      const m =
        /^\s*-\s*`([^`]+)`\s*\*\*([^*]+)\*\*\s*—\s*(.+)\s*$/.exec(line);
      if (!m) continue;
      updates.push({
        created_at: m[1]!.trim(),
        event_type: m[2]!.trim(),
        summary: m[3]!.trim(),
      });
    }
  }

  return {
    schema: PROJECT_EXCHANGE_SCHEMA,
    projectId,
    exportedAt,
    project,
    tasks,
    notes,
    links,
    updates,
  };
}

export function existingToExchangeFields(
  project: ProjectDTO,
): ProjectExchangeProjectFields {
  return projectFieldsFromDto(project);
}

export function diffProjectExchange(
  existing: {
    project: ProjectDTO;
    tasks: TaskDTO[];
    notes: NoteDTO[];
    links: ProjectLinkDTO[];
  },
  parsed: ProjectExchangePayload,
): ProjectExchangeDiff {
  const current = projectFieldsFromDto(existing.project);
  const fieldChanges: FieldChange[] = [];

  (Object.keys(FIELD_LABELS) as Array<keyof ProjectExchangeProjectFields>).forEach(
    (key) => {
      if (key === "resume_context") {
        // Informational only — never drives an apply patch.
        return;
      }
      const from = current[key] ?? "";
      const to = parsed.project[key] ?? "";
      if (String(from) !== String(to)) {
        fieldChanges.push({
          field: key,
          label: FIELD_LABELS[key],
          from: String(from),
          to: String(to),
        });
      }
    },
  );

  const existingOpenByTitle = new Map<string, TaskDTO>();
  const existingAnyTitles = new Set<string>();
  for (const t of existing.tasks) {
    const k = normalizeKey(t.title);
    existingAnyTitles.add(k);
    if (t.status === "OPEN") existingOpenByTitle.set(k, t);
  }

  const tasksToAdd: ProjectExchangeTask[] = [];
  const tasksToComplete: Array<{ existingId: string; title: string }> = [];
  const seenAdd = new Set<string>();

  for (const t of parsed.tasks) {
    const k = normalizeKey(t.title);
    if (!k) continue;
    if (t.status === "DONE") {
      const open = existingOpenByTitle.get(k);
      if (open) {
        tasksToComplete.push({ existingId: open.id, title: open.title });
      } else if (!existingAnyTitles.has(k) && !seenAdd.has(k)) {
        tasksToAdd.push(t);
        seenAdd.add(k);
      }
    } else {
      if (!existingAnyTitles.has(k) && !seenAdd.has(k)) {
        tasksToAdd.push(t);
        seenAdd.add(k);
      }
    }
  }

  const existingNoteKeys = new Set(
    existing.notes.map(
      (n) => `${normalizeKey(n.title ?? "")}::${normalizeKey(n.body)}`,
    ),
  );
  const notesToAdd = parsed.notes.filter((n) => {
    const key = `${normalizeKey(n.title ?? "")}::${normalizeKey(n.body)}`;
    return n.body.trim() && !existingNoteKeys.has(key);
  });

  const existingUrls = new Set(
    existing.links.map((l) => normalizeKey(l.url)),
  );
  const linksToAdd = parsed.links.filter(
    (l) => l.url.trim() && !existingUrls.has(normalizeKey(l.url)),
  );

  const hasChanges =
    fieldChanges.length > 0 ||
    tasksToAdd.length > 0 ||
    tasksToComplete.length > 0 ||
    notesToAdd.length > 0 ||
    linksToAdd.length > 0;

  return {
    fieldChanges,
    tasksToAdd,
    tasksToComplete,
    notesToAdd,
    linksToAdd,
    hasChanges,
  };
}

/** Build API patch plan from a diff (client executes via existing endpoints). */
export function buildApplyPlanFromDiff(args: {
  mode: "update" | "create";
  projectId?: string;
  parsed: ProjectExchangePayload;
  diff: ProjectExchangeDiff;
}): ProjectExchangeApplyPlan {
  const { parsed, diff } = args;

  const createTasks: CreateTaskInput[] = diff.tasksToAdd.map((t) => ({
    title: t.title,
    status: t.status,
  }));
  const createNotes: CreateNoteInput[] = diff.notesToAdd.map((n) => ({
    title: n.title,
    body: n.body,
    kind: "NOTE" as const,
  }));
  const createLinks: CreateLinkInput[] = diff.linksToAdd.map((l) => ({
    kind: l.kind,
    label: l.label,
    url: l.url,
  }));

  if (args.mode === "create") {
    const projectCreate: CreateProjectInput = {
      name: parsed.project.name,
      objective: parsed.project.goal,
      short_description: parsed.project.short_description,
      lifecycle_state: parsed.project.status,
      priority: parsed.project.priority,
      current_state: parsed.project.current_state,
      blocker: parsed.project.blocker,
      next_action: parsed.project.next_step,
      needs_attention: false,
      category: null,
    };
    return {
      mode: "create",
      projectCreate,
      createTasks: parsed.tasks.map((t) => ({
        title: t.title,
        status: t.status,
      })),
      createNotes: parsed.notes.map((n) => ({
        title: n.title,
        body: n.body,
        kind: "NOTE" as const,
      })),
      createLinks: parsed.links.map((l) => ({
        kind: l.kind,
        label: l.label,
        url: l.url,
      })),
    };
  }

  const patch: UpdateProjectInput = {};
  for (const change of diff.fieldChanges) {
    switch (change.field) {
      case "name":
        patch.name = parsed.project.name;
        break;
      case "status":
        patch.lifecycle_state = parsed.project.status;
        break;
      case "priority":
        patch.priority = parsed.project.priority;
        break;
      case "short_description":
        patch.short_description = parsed.project.short_description;
        break;
      case "goal":
        patch.objective = parsed.project.goal;
        break;
      case "current_state":
        patch.current_state = parsed.project.current_state;
        break;
      case "next_step":
        patch.next_action = parsed.project.next_step;
        break;
      case "blocker":
        patch.blocker = parsed.project.blocker;
        break;
      default:
        break;
    }
  }

  return {
    mode: "update",
    projectId: args.projectId!,
    projectPatch: Object.keys(patch).length ? patch : null,
    createTasks,
    completeTasks: diff.tasksToComplete.map((t) => ({
      taskId: t.existingId,
      patch: { status: "DONE" as const },
    })),
    createNotes,
    createLinks,
  };
}

export function shortExchangeFooter(): string {
  return EXCHANGE_NOTE;
}

/* —— JSON exchange (founder-os-project/1) — round-trip companion to Markdown —— */

export const PROJECT_EXCHANGE_TEMPLATE_FILENAME =
  "founder-os-project-template.json" as const;

export const PROJECT_EXCHANGE_JSON_INSTRUCTIONS = [
  "Founder OS project exchange JSON (founder-os-project/1).",
  "Fill project fields, tasks, notes, and links. Leave projectId null to import as a new project.",
  "Set projectId to an existing Founder OS project UUID to preview an UPDATE (never silent).",
  "Do not invent IDs for create-mode — the app assigns them on Apply.",
  "Do not exceed field limits; summarize if the source is longer:",
  `name ≤ ${FIELD_LIMITS.projectName}; short_description ≤ ${FIELD_LIMITS.shortDescription}; goal/objective ≤ ${FIELD_LIMITS.objective};`,
  `current_state ≤ ${FIELD_LIMITS.currentState}; next_step/next_action ≤ ${FIELD_LIMITS.nextAction}; blocker ≤ ${FIELD_LIMITS.blocker};`,
  `task title ≤ ${FIELD_LIMITS.taskTitle}; note title ≤ ${FIELD_LIMITS.noteTitle}; note body ≤ ${FIELD_LIMITS.noteBody};`,
  `link label ≤ ${FIELD_LIMITS.linkLabel}; link url ≤ ${FIELD_LIMITS.linkUrl} (http/https only).`,
  "Absence of a task/note/link does not mean delete. No secrets, tokens, JWTs, or R2 binaries.",
  "The importer ignores this _instructions field.",
].join(" ");

export type ProjectExchangeJsonDocument = {
  schema: typeof PROJECT_EXCHANGE_SCHEMA;
  projectId: string | null;
  exportedAt: string;
  project: ProjectExchangeProjectFields;
  tasks: ProjectExchangeTask[];
  notes: ProjectExchangeNote[];
  links: ProjectExchangeLink[];
  updates?: ProjectExchangeUpdate[];
  /** AI-friendly; ignored by importer. */
  _instructions?: string;
};

function isPlainObject(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function asString(v: unknown, fallback = ""): string {
  if (typeof v === "string") return v;
  if (v == null) return fallback;
  return String(v);
}

function normalizeJsonProjectFields(
  raw: Record<string, unknown>,
): ProjectExchangeProjectFields {
  const name = asString(raw.name).trim();
  if (!name) throw new Error("Project Name is required");
  const status =
    mapStatusLabel(asString(raw.status) || asString(raw.lifecycle_state)) ??
    "PLANNING";
  const priority = mapPriorityLabel(asString(raw.priority)) ?? "NORMAL";
  return {
    name,
    status,
    priority,
    short_description: asString(raw.short_description),
    goal: asString(raw.goal ?? raw.objective),
    current_state: asString(raw.current_state),
    next_step: asString(raw.next_step ?? raw.next_action),
    blocker: asString(raw.blocker),
    resume_context: asString(raw.resume_context),
  };
}

function normalizeJsonTasks(raw: unknown): ProjectExchangeTask[] {
  if (!Array.isArray(raw)) return [];
  const out: ProjectExchangeTask[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const title = asString(item.title).trim();
    if (!title) continue;
    const statusRaw = asString(item.status, "OPEN").toUpperCase();
    const status: TaskStatus = statusRaw === "DONE" ? "DONE" : "OPEN";
    out.push({ title, status });
  }
  return out;
}

function normalizeJsonNotes(raw: unknown): ProjectExchangeNote[] {
  if (!Array.isArray(raw)) return [];
  const out: ProjectExchangeNote[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const body = asString(item.body).trim();
    if (!body) continue;
    const titleRaw = asString(item.title).trim();
    out.push({
      title: titleRaw && titleRaw !== "(untitled)" ? titleRaw : null,
      body,
      kind: asString(item.kind) || "NOTE",
    });
  }
  return out;
}

function normalizeJsonLinks(raw: unknown): ProjectExchangeLink[] {
  if (!Array.isArray(raw)) return [];
  const out: ProjectExchangeLink[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const url = asString(item.url).trim();
    if (!url) continue;
    const labelRaw = asString(item.label).trim();
    out.push({
      kind: mapLinkKind(asString(item.kind) || "OTHER"),
      label: labelRaw || null,
      url,
    });
  }
  return out;
}

function normalizeJsonUpdates(raw: unknown): ProjectExchangeUpdate[] {
  if (!Array.isArray(raw)) return [];
  const out: ProjectExchangeUpdate[] = [];
  for (const item of raw) {
    if (!isPlainObject(item)) continue;
    const summary = asString(item.summary).trim();
    if (!summary) continue;
    out.push({
      created_at: asString(item.created_at) || new Date().toISOString(),
      event_type: asString(item.event_type) || "NOTE",
      summary,
    });
  }
  return out;
}

/** Build blank AI-friendly template (create-mode; projectId null — no fabricated IDs). */
export function buildBlankProjectExchangeJson(
  exportedAt = new Date().toISOString(),
): ProjectExchangeJsonDocument {
  return {
    schema: PROJECT_EXCHANGE_SCHEMA,
    projectId: null,
    exportedAt,
    project: {
      name: "New Project",
      status: "PLANNING",
      priority: "NORMAL",
      short_description: "",
      goal: "",
      current_state: "",
      next_step: "",
      blocker: "",
      resume_context: "",
    },
    tasks: [{ title: "First open task", status: "OPEN" }],
    notes: [],
    links: [],
    updates: [],
    _instructions: PROJECT_EXCHANGE_JSON_INSTRUCTIONS,
  };
}

export function serializeProjectExchangeJson(
  input: ProjectExchangeInput,
): string {
  const exportedAt = input.exportedAt ?? new Date().toISOString();
  const doc: ProjectExchangeJsonDocument = {
    schema: PROJECT_EXCHANGE_SCHEMA,
    projectId: input.project.id,
    exportedAt,
    project: projectFieldsFromDto(input.project),
    tasks: input.tasks.map((t) => ({
      title: t.title,
      status: t.status === "DONE" ? "DONE" : "OPEN",
    })),
    notes: input.notes.map((n) => ({
      title: n.title,
      body: n.body,
      kind: n.kind,
    })),
    links: input.links.map((l) => ({
      kind: l.kind,
      label: l.label,
      url: l.url,
    })),
    updates: input.activity.slice(0, 40).map((a) => ({
      created_at: a.created_at,
      event_type: a.event_type,
      summary: a.summary,
    })),
    _instructions: PROJECT_EXCHANGE_JSON_INSTRUCTIONS,
  };
  return `${JSON.stringify(doc, null, 2)}\n`;
}

export function slugJsonFilename(name: string): string {
  const slug =
    name
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "")
      .slice(0, 60) || "project";
  return `${slug}-founder-os.json`;
}

/**
 * Parse JSON exchange. Never eval. Strips `_instructions`.
 * Also accepts a string that is Markdown (delegates) when it does not look like JSON.
 */
export function parseProjectExchangeJson(raw: string): ProjectExchangePayload {
  const text = raw.replace(/^\uFEFF/, "").trim();
  if (!text) throw new Error("Empty JSON");

  let data: unknown;
  try {
    data = JSON.parse(text) as unknown;
  } catch {
    throw new Error("Invalid JSON — could not parse");
  }
  if (!isPlainObject(data)) {
    throw new Error("JSON root must be an object");
  }

  // Ignore AI instructions / unknown companion keys
  const {
    _instructions: _ignored,
    schema: schemaRaw,
    projectId: idRaw,
    exportedAt: exportedRaw,
    project: projectRaw,
    tasks: tasksRaw,
    notes: notesRaw,
    links: linksRaw,
    updates: updatesRaw,
  } = data;

  void _ignored;

  const schema = asString(schemaRaw).trim();
  if (schema !== PROJECT_EXCHANGE_SCHEMA) {
    throw new Error(
      `Unsupported or missing schema (expected ${PROJECT_EXCHANGE_SCHEMA})`,
    );
  }

  if (!isPlainObject(projectRaw)) {
    throw new Error("Missing project object");
  }

  const rawId = asString(idRaw).trim();
  const projectId =
    rawId && rawId !== "—" && rawId.toLowerCase() !== "null" ? rawId : null;

  return {
    schema: PROJECT_EXCHANGE_SCHEMA,
    projectId,
    exportedAt: asString(exportedRaw) || new Date().toISOString(),
    project: normalizeJsonProjectFields(projectRaw),
    tasks: normalizeJsonTasks(tasksRaw),
    notes: normalizeJsonNotes(notesRaw),
    links: normalizeJsonLinks(linksRaw),
    updates: normalizeJsonUpdates(updatesRaw),
  };
}

/**
 * Auto-detect Markdown vs JSON exchange packets.
 * Untrusted input — validate only; never eval.
 */
export function parseProjectExchangeAuto(raw: string): ProjectExchangePayload {
  const text = raw.replace(/^\uFEFF/, "").trim();
  if (!text) throw new Error("Empty packet");
  if (text.startsWith("{") || text.startsWith("[")) {
    return parseProjectExchangeJson(text);
  }
  return parseProjectExchange(text);
}

