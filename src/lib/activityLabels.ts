import type { ActivityEventType } from "./activity";
import { ACTIVITY_EVENT_TYPES } from "./activity";

/** Friendly human labels for activity event_type (raw type stays internal). */
export const ACTIVITY_EVENT_LABELS: Record<ActivityEventType, string> = {
  "project.created": "Project created",
  "project.lifecycle_changed": "Status changed",
  "project.attention_changed": "Attention updated",
  "project.next_action_changed": "Next action updated",
  "project.paused": "Project paused",
  "project.resumed": "Project resumed",
  "project.closed": "Project finished",
  "project.reopened": "Project reopened",
  "decision.created": "Decision recorded",
  "decision.superseded": "Decision superseded",
  "note.created": "Note added",
  "note.materially_edited": "Note updated",
  "link.added": "Link added",
  "link.removed": "Link removed",
  "checkpoint.created": "Checkpoint saved",
  "task.created": "Task added",
  "task.completed": "Task completed",
  "task.reopened": "Task reopened",
  "task.promoted_to_next_action": "Task set as next action",
};

const KNOWN = new Set<string>(ACTIVITY_EVENT_TYPES);

/**
 * Map event_type → short human label for feeds / timeline.
 * Unknown types fall back to a cleaned string (never crash).
 */
export function activityLabel(eventType: string): string {
  if (KNOWN.has(eventType)) {
    return ACTIVITY_EVENT_LABELS[eventType as ActivityEventType];
  }
  const cleaned = eventType
    .replace(/[._]/g, " ")
    .trim()
    .replace(/\s+/g, " ");
  if (!cleaned) return "Activity";
  return cleaned.charAt(0).toUpperCase() + cleaned.slice(1);
}
