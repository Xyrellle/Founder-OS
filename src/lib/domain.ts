import type { DecisionStatus, TaskStatus } from "./constants";

/** Validate http/https URLs only (server + client). */
export function isHttpUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

export type DecisionForSupersession = {
  id: string;
  status: DecisionStatus;
  project_id: string;
};

/**
 * Plan creating a CURRENT decision that optionally supersedes another.
 * Does not rewrite old decision text — caller only flips status + inserts new.
 */
export function planDecisionSupersession(args: {
  projectId: string;
  supersedesDecisionId: string | null | undefined;
  target: DecisionForSupersession | null;
}):
  | { ok: true; supersedesId: string | null }
  | { ok: false; error: string } {
  const raw = args.supersedesDecisionId;
  if (raw == null || raw === "") {
    return { ok: true, supersedesId: null };
  }
  if (!args.target) {
    return { ok: false, error: "Superseded decision not found" };
  }
  if (args.target.project_id !== args.projectId) {
    return { ok: false, error: "Superseded decision belongs to another project" };
  }
  if (args.target.status !== "CURRENT") {
    return { ok: false, error: "Can only supersede a CURRENT decision" };
  }
  return { ok: true, supersedesId: args.target.id };
}

export type CheckpointSortable = { checkpoint_at: string; created_at?: string };

/** Newest checkpoint_at first; stable by created_at when equal. */
export function sortCheckpointsNewestFirst<T extends CheckpointSortable>(
  items: T[],
): T[] {
  return [...items].sort((a, b) => {
    if (a.checkpoint_at !== b.checkpoint_at) {
      return a.checkpoint_at < b.checkpoint_at ? 1 : -1;
    }
    const ac = a.created_at ?? "";
    const bc = b.created_at ?? "";
    if (ac === bc) return 0;
    return ac < bc ? 1 : -1;
  });
}

/**
 * Pause: set PAUSED + paused_at (fresh when entering), clear closed_at.
 * Resume: set ACTIVE|PLANNING, clear paused_at; checkpoints are never deleted.
 */
export function pauseResumeTimestamps(args: {
  action: "pause" | "resume";
  now: string;
  existingPausedAt: string | null;
  existingClosedAt: string | null;
}): { paused_at: string | null; closed_at: string | null } {
  if (args.action === "pause") {
    return {
      paused_at: args.now,
      closed_at: null,
    };
  }
  return {
    paused_at: null,
    closed_at: args.existingClosedAt,
  };
}

export function applyTaskStatusTransition(args: {
  currentStatus: TaskStatus;
  nextStatus: TaskStatus;
  now: string;
  existingCompletedAt: string | null;
}): { status: TaskStatus; completed_at: string | null } {
  if (args.nextStatus === "DONE") {
    return {
      status: "DONE",
      completed_at:
        args.currentStatus === "DONE" && args.existingCompletedAt
          ? args.existingCompletedAt
          : args.now,
    };
  }
  return { status: "OPEN", completed_at: null };
}

export type CloseReopenPlan =
  | { ok: true; lifecycle_state: "CLOSED"; paused_at: null; closed_at: string }
  | {
      ok: true;
      lifecycle_state: "ACTIVE" | "PLANNING";
      paused_at: null;
      closed_at: null;
    }
  | { ok: false; error: string };

/** Close: CLOSED + closed_at; clear paused_at; preserve all entities. */
export function planCloseProject(args: {
  currentLifecycle: string;
  now: string;
}): CloseReopenPlan {
  if (args.currentLifecycle === "CLOSED") {
    return { ok: false, error: "Project is already closed" };
  }
  return {
    ok: true,
    lifecycle_state: "CLOSED",
    paused_at: null,
    closed_at: args.now,
  };
}

/** Reopen: PLANNING|ACTIVE; clear closed_at; preserve history. */
export function planReopenProject(args: {
  currentLifecycle: string;
  targetLifecycle: string;
}): CloseReopenPlan {
  if (args.currentLifecycle !== "CLOSED") {
    return { ok: false, error: "Only CLOSED projects can be reopened" };
  }
  if (args.targetLifecycle !== "ACTIVE" && args.targetLifecycle !== "PLANNING") {
    return {
      ok: false,
      error: "Reopen target must be ACTIVE or PLANNING",
    };
  }
  return {
    ok: true,
    lifecycle_state: args.targetLifecycle,
    paused_at: null,
    closed_at: null,
  };
}

/**
 * PATCH /projects/:id must not bypass dedicated pause/close/reopen endpoints.
 * Pure guard used by the Worker route (unit-tested).
 */
export function guardPatchLifecycle(args: {
  requestedLifecycle: string | undefined;
  currentLifecycle: string;
}): { ok: true } | { ok: false; error: string } {
  if (args.requestedLifecycle === "PAUSED") {
    return {
      ok: false,
      error:
        "Use POST /api/projects/:id/pause with checkpoint fields to pause",
    };
  }
  if (args.requestedLifecycle === "CLOSED") {
    return {
      ok: false,
      error: "Use POST /api/projects/:id/close to close a project",
    };
  }
  if (
    args.currentLifecycle === "CLOSED" &&
    args.requestedLifecycle !== undefined
  ) {
    return {
      ok: false,
      error: "Use POST /api/projects/:id/reopen to reopen a closed project",
    };
  }
  return { ok: true };
}

