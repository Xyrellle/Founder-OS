/**
 * Preflight: validate FINAL native apply payloads with the SAME Zod schemas
 * the API uses. No silent truncation of meaningful content.
 */

import type { ProjectExchangeApplyPlan } from "./projectExchange";
import {
  FIELD_LIMITS,
  createLinkSchema,
  createNoteSchema,
  createProjectSchema,
  createTaskSchema,
  updateProjectSchema,
  updateTaskSchema,
} from "./validation";

export type ImportFieldError = {
  /** Stable path e.g. short_description, tasks[2].title */
  path: string;
  message: string;
};

function trimStr(v: string): string {
  return v.replace(/\r\n/g, "\n").trim();
}

/** Whitespace-normalize string fields on create/update payloads (not truncate). */
export function normalizeCreateProjectPayload<T extends Record<string, unknown>>(
  input: T,
): T {
  const out = { ...input };
  for (const key of [
    "name",
    "objective",
    "short_description",
    "current_state",
    "blocker",
    "next_action",
  ] as const) {
    if (typeof out[key] === "string") {
      (out as Record<string, unknown>)[key] = trimStr(out[key] as string);
    }
  }
  if (typeof out.category === "string") {
    (out as Record<string, unknown>).category = trimStr(out.category as string);
  }
  return out;
}

function exceedMsg(label: string, limit: number, got: number): string {
  return `${label} exceeds ${limit} characters (${got})`;
}

function pushZodFieldErrors(
  errors: ImportFieldError[],
  prefix: string,
  labelPrefix: string,
  fieldErrors: Record<string, string[] | undefined>,
  values?: Record<string, unknown>,
): void {
  for (const [key, msgs] of Object.entries(fieldErrors)) {
    if (!msgs?.length) continue;
    const path = prefix ? `${prefix}.${key}` : key;
    const raw = values?.[key];
    const len = typeof raw === "string" ? raw.length : undefined;
    for (const msg of msgs) {
      const maxMatch = /at most (\d+)/i.exec(msg);
      if (maxMatch && len != null) {
        const limit = Number(maxMatch[1]);
        const label = humanProjectField(key, labelPrefix);
        errors.push({
          path,
          message: exceedMsg(label, limit, len),
        });
      } else {
        errors.push({
          path,
          message: `${humanProjectField(key, labelPrefix)}: ${msg}`,
        });
      }
    }
  }
}

function humanProjectField(key: string, prefix = ""): string {
  const map: Record<string, string> = {
    name: "Name",
    objective: "Goal",
    short_description: "Short Description",
    lifecycle_state: "Status",
    priority: "Priority",
    current_state: "Current State",
    blocker: "Blocker",
    next_action: "Next Step",
    title: "title",
    body: "body",
    url: "URL",
    label: "label",
    kind: "kind",
    status: "status",
  };
  const base = map[key] ?? key;
  if (!prefix) {
    // Capitalize project-level
    return base === "title" ? "Title" : base;
  }
  return `${prefix} ${base}`;
}

/**
 * Validate a create/update apply plan against API schemas.
 * Returns all practical field errors (does not stop at first).
 */
export function validateApplyPlan(
  plan: ProjectExchangeApplyPlan,
): ImportFieldError[] {
  const errors: ImportFieldError[] = [];

  if (plan.mode === "create") {
    const projectCreate = normalizeCreateProjectPayload({
      ...plan.projectCreate,
    });
    // Keep caller payloads in sync when they mutate via returned plan —
    // validation is read-only; callers should normalize before send.
    const parsed = createProjectSchema.safeParse(projectCreate);
    if (!parsed.success) {
      pushZodFieldErrors(
        errors,
        "",
        "",
        parsed.error.flatten().fieldErrors,
        projectCreate as Record<string, unknown>,
      );
      for (const fe of parsed.error.flatten().formErrors) {
        errors.push({ path: "", message: fe });
      }
    }

    plan.createTasks.forEach((t, i) => {
      const title = trimStr(t.title ?? "");
      const body = { ...t, title };
      const r = createTaskSchema.safeParse(body);
      if (!r.success) {
        pushZodFieldErrors(
          errors,
          `tasks[${i}]`,
          `Task ${i + 1}`,
          r.error.flatten().fieldErrors,
          body as Record<string, unknown>,
        );
      }
    });

    plan.createNotes.forEach((n, i) => {
      const body = {
        ...n,
        title:
          n.title == null || n.title === ""
            ? n.title
            : trimStr(String(n.title)),
        body: trimStr(n.body ?? ""),
      };
      const r = createNoteSchema.safeParse(body);
      if (!r.success) {
        pushZodFieldErrors(
          errors,
          `notes[${i}]`,
          `Note ${i + 1}`,
          r.error.flatten().fieldErrors,
          body as Record<string, unknown>,
        );
      }
    });

    plan.createLinks.forEach((l, i) => {
      const body = {
        ...l,
        url: trimStr(l.url ?? ""),
        label:
          l.label == null || l.label === ""
            ? l.label
            : trimStr(String(l.label)),
      };
      const r = createLinkSchema.safeParse(body);
      if (!r.success) {
        pushZodFieldErrors(
          errors,
          `links[${i}]`,
          `Link ${i + 1}`,
          r.error.flatten().fieldErrors,
          body as Record<string, unknown>,
        );
      }
    });

    return dedupeErrors(errors);
  }

  // update mode
  if (plan.projectPatch) {
    const patch = normalizeCreateProjectPayload({ ...plan.projectPatch });
    const r = updateProjectSchema.safeParse(patch);
    if (!r.success) {
      pushZodFieldErrors(
        errors,
        "",
        "",
        r.error.flatten().fieldErrors,
        patch as Record<string, unknown>,
      );
      for (const fe of r.error.flatten().formErrors) {
        errors.push({ path: "", message: fe });
      }
    }
  }

  plan.completeTasks.forEach((t, i) => {
    const r = updateTaskSchema.safeParse(t.patch);
    if (!r.success) {
      pushZodFieldErrors(
        errors,
        `completeTasks[${i}]`,
        `Complete task ${i + 1}`,
        r.error.flatten().fieldErrors,
        t.patch as Record<string, unknown>,
      );
    }
  });

  plan.createTasks.forEach((t, i) => {
    const title = trimStr(t.title ?? "");
    const body = { ...t, title };
    const r = createTaskSchema.safeParse(body);
    if (!r.success) {
      pushZodFieldErrors(
        errors,
        `tasks[${i}]`,
        `Task ${i + 1}`,
        r.error.flatten().fieldErrors,
        body as Record<string, unknown>,
      );
    }
  });

  plan.createNotes.forEach((n, i) => {
    const body = {
      ...n,
      title:
        n.title == null || n.title === "" ? n.title : trimStr(String(n.title)),
      body: trimStr(n.body ?? ""),
    };
    const r = createNoteSchema.safeParse(body);
    if (!r.success) {
      pushZodFieldErrors(
        errors,
        `notes[${i}]`,
        `Note ${i + 1}`,
        r.error.flatten().fieldErrors,
        body as Record<string, unknown>,
      );
    }
  });

  plan.createLinks.forEach((l, i) => {
    const body = {
      ...l,
      url: trimStr(l.url ?? ""),
      label:
        l.label == null || l.label === "" ? l.label : trimStr(String(l.label)),
    };
    const r = createLinkSchema.safeParse(body);
    if (!r.success) {
      pushZodFieldErrors(
        errors,
        `links[${i}]`,
        `Link ${i + 1}`,
        r.error.flatten().fieldErrors,
        body as Record<string, unknown>,
      );
    }
  });

  return dedupeErrors(errors);
}

function dedupeErrors(errors: ImportFieldError[]): ImportFieldError[] {
  const seen = new Set<string>();
  const out: ImportFieldError[] = [];
  for (const e of errors) {
    const k = `${e.path}::${e.message}`;
    if (seen.has(k)) continue;
    seen.add(k);
    out.push(e);
  }
  return out;
}

/** Apply whitespace normalize to a create plan before API calls (mutates copy). */
export function normalizeCreatePlan(
  plan: Extract<ProjectExchangeApplyPlan, { mode: "create" }>,
): Extract<ProjectExchangeApplyPlan, { mode: "create" }> {
  return {
    mode: "create",
    projectCreate: normalizeCreateProjectPayload({ ...plan.projectCreate }),
    createTasks: plan.createTasks.map((t) => ({
      ...t,
      title: trimStr(t.title),
    })),
    createNotes: plan.createNotes.map((n) => ({
      ...n,
      title:
        n.title == null || n.title === ""
          ? n.title
          : trimStr(String(n.title)),
      body: trimStr(n.body),
    })),
    createLinks: plan.createLinks.map((l) => ({
      ...l,
      url: trimStr(l.url),
      label:
        l.label == null || l.label === ""
          ? l.label
          : trimStr(String(l.label)),
    })),
  };
}

export function normalizeUpdatePlan(
  plan: Extract<ProjectExchangeApplyPlan, { mode: "update" }>,
): Extract<ProjectExchangeApplyPlan, { mode: "update" }> {
  return {
    ...plan,
    projectPatch: plan.projectPatch
      ? normalizeCreateProjectPayload({ ...plan.projectPatch })
      : null,
    createTasks: plan.createTasks.map((t) => ({
      ...t,
      title: trimStr(t.title),
    })),
    createNotes: plan.createNotes.map((n) => ({
      ...n,
      title:
        n.title == null || n.title === ""
          ? n.title
          : trimStr(String(n.title)),
      body: trimStr(n.body),
    })),
    createLinks: plan.createLinks.map((l) => ({
      ...l,
      url: trimStr(l.url),
      label:
        l.label == null || l.label === ""
          ? l.label
          : trimStr(String(l.label)),
    })),
  };
}

/** Build AI template instructions from live FIELD_LIMITS (no invented IDs). */
export function buildProjectExchangeJsonInstructions(): string {
  const L = FIELD_LIMITS;
  return [
    "Founder OS project exchange JSON (founder-os-project/1).",
    "Fill project fields, tasks, notes, and links. Leave projectId null to import as a new project.",
    "Set projectId to an existing Founder OS project UUID to preview an UPDATE (never silent).",
    "Do not invent IDs for create-mode — the app assigns them on Apply.",
    "Do not exceed field limits; summarize if the source is longer:",
    `name ≤ ${L.projectName}; short_description ≤ ${L.shortDescription}; goal/objective ≤ ${L.objective};`,
    `current_state ≤ ${L.currentState}; next_step/next_action ≤ ${L.nextAction}; blocker ≤ ${L.blocker};`,
    `task title ≤ ${L.taskTitle}; note title ≤ ${L.noteTitle}; note body ≤ ${L.noteBody};`,
    `link label ≤ ${L.linkLabel}; link url ≤ ${L.linkUrl} (http/https only).`,
    "Absence of a task/note/link does not mean delete. No secrets, tokens, JWTs, or R2 binaries.",
    "The importer ignores this _instructions field.",
  ].join(" ");
}
