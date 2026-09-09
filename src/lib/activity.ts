/** Activity event type constants (append-only log; never keystrokes/pageviews/search/auth). */
export const ACTIVITY_EVENT_TYPES = [
  "project.created",
  "project.lifecycle_changed",
  "project.attention_changed",
  "project.next_action_changed",
  "project.paused",
  "project.resumed",
  "project.closed",
  "project.reopened",
  "decision.created",
  "decision.superseded",
  "note.created",
  "note.materially_edited",
  "link.added",
  "link.removed",
  "checkpoint.created",
  "task.created",
  "task.completed",
  "task.reopened",
  "task.promoted_to_next_action",
] as const;

export type ActivityEventType = (typeof ACTIVITY_EVENT_TYPES)[number];

export type ActivityEventDTO = {
  id: string;
  project_id: string | null;
  event_type: string;
  summary: string;
  metadata_json: string | null;
  created_at: string;
  project_name?: string | null;
};

export type PlannedActivityEvent = {
  event_type: ActivityEventType;
  summary: string;
  metadata?: Record<string, unknown>;
};

export type ProjectSnapshot = {
  name: string;
  lifecycle_state: string;
  needs_attention: boolean;
  next_action: string;
};

/** Plan activity events for a successful project PATCH (skip no-op field changes). */
export function planProjectPatchEvents(
  before: ProjectSnapshot,
  after: ProjectSnapshot,
): PlannedActivityEvent[] {
  const events: PlannedActivityEvent[] = [];
  const name = after.name || before.name;

  if (before.lifecycle_state !== after.lifecycle_state) {
    if (after.lifecycle_state === "CLOSED") {
      events.push({
        event_type: "project.closed",
        summary: `Closed project “${name}”`,
        metadata: {
          from: before.lifecycle_state,
          to: after.lifecycle_state,
        },
      });
    } else if (before.lifecycle_state === "CLOSED") {
      events.push({
        event_type: "project.reopened",
        summary: `Reopened project “${name}” as ${after.lifecycle_state}`,
        metadata: {
          from: before.lifecycle_state,
          to: after.lifecycle_state,
        },
      });
    } else {
      events.push({
        event_type: "project.lifecycle_changed",
        summary: `Lifecycle ${before.lifecycle_state} → ${after.lifecycle_state} on “${name}”`,
        metadata: {
          from: before.lifecycle_state,
          to: after.lifecycle_state,
        },
      });
    }
  }

  if (before.needs_attention !== after.needs_attention) {
    events.push({
      event_type: "project.attention_changed",
      summary: after.needs_attention
        ? `Marked “${name}” as needing attention`
        : `Cleared attention flag on “${name}”`,
      metadata: { needs_attention: after.needs_attention },
    });
  }

  if (before.next_action !== after.next_action) {
    events.push({
      event_type: "project.next_action_changed",
      summary: `Next action updated on “${name}”`,
      metadata: {
        from: before.next_action,
        to: after.next_action,
      },
    });
  }

  return events;
}

export function isMaterialNoteEdit(
  before: { title: string | null; body: string; kind: string },
  after: { title: string | null; body: string; kind: string },
): boolean {
  return (
    before.title !== after.title ||
    before.body !== after.body ||
    before.kind !== after.kind
  );
}

export function planTaskStatusEvents(
  beforeStatus: string,
  afterStatus: string,
  title: string,
): PlannedActivityEvent | null {
  if (beforeStatus === afterStatus) return null;
  if (afterStatus === "DONE") {
    return {
      event_type: "task.completed",
      summary: `Completed task “${title}”`,
      metadata: { from: beforeStatus, to: afterStatus },
    };
  }
  if (beforeStatus === "DONE" && afterStatus === "OPEN") {
    return {
      event_type: "task.reopened",
      summary: `Reopened task “${title}”`,
      metadata: { from: beforeStatus, to: afterStatus },
    };
  }
  return null;
}
