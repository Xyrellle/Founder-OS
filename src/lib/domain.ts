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
