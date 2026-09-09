import type { ActivityEventDTO, ActivityEventType } from "./activity";
import { ACTIVITY_EVENT_TYPES } from "./activity";
import type { Priority } from "./constants";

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

/** Compact emoji icons for timeline rows (decorative; label carries meaning). */
export const ACTIVITY_EVENT_ICONS: Record<ActivityEventType, string> = {
  "project.created": "✨",
  "project.lifecycle_changed": "🔄",
  "project.attention_changed": "⚑",
  "project.next_action_changed": "➜",
  "project.paused": "⏸",
  "project.resumed": "▶",
  "project.closed": "✓",
  "project.reopened": "↩",
  "decision.created": "⚖",
  "decision.superseded": "⇅",
  "note.created": "📝",
  "note.materially_edited": "✎",
  "link.added": "🔗",
  "link.removed": "⛓",
  "checkpoint.created": "◆",
  "task.created": "☐",
  "task.completed": "☑",
  "task.reopened": "↺",
  "task.promoted_to_next_action": "⬆",
};

export const ACTIVITY_FILTER_CHIPS = [
  "All",
  "Project",
  "Tasks",
  "Notes",
  "Decisions",
  "Checkpoints",
] as const;

export type ActivityFilterChip = (typeof ACTIVITY_FILTER_CHIPS)[number];

export type ActivityCategory =
  | "project"
  | "task"
  | "note"
  | "decision"
  | "checkpoint"
  | "link"
  | "other";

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

export function activityIcon(eventType: string): string {
  if (KNOWN.has(eventType)) {
    return ACTIVITY_EVENT_ICONS[eventType as ActivityEventType];
  }
  return "•";
}

export function activityCategory(eventType: string): ActivityCategory {
  const prefix = eventType.split(".")[0] ?? "";
  switch (prefix) {
    case "project":
      return "project";
    case "task":
      return "task";
    case "note":
      return "note";
    case "decision":
      return "decision";
    case "checkpoint":
      return "checkpoint";
    case "link":
      return "link";
    default:
      return "other";
  }
}

/** Filter chip → matching categories (links roll into Project). */
export function categoriesForFilter(
  chip: ActivityFilterChip,
): ActivityCategory[] | null {
  switch (chip) {
    case "All":
      return null;
    case "Project":
      return ["project", "link"];
    case "Tasks":
      return ["task"];
    case "Notes":
      return ["note"];
    case "Decisions":
      return ["decision"];
    case "Checkpoints":
      return ["checkpoint"];
    default:
      return null;
  }
}

export function filterActivityByChip(
  events: ActivityEventDTO[],
  chip: ActivityFilterChip,
): ActivityEventDTO[] {
  const cats = categoriesForFilter(chip);
  if (!cats) return events;
  const set = new Set(cats);
  return events.filter((e) => set.has(activityCategory(e.event_type)));
}

export function isCheckpointEvent(eventType: string): boolean {
  return eventType === "checkpoint.created";
}

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function dayKeyFromDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

/** Local calendar day key YYYY-MM-DD for grouping. */
export function activityDayKey(iso: string, now = new Date()): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return dayKeyFromDate(now);
    return dayKeyFromDate(d);
  } catch {
    return dayKeyFromDate(now);
  }
}

/**
 * Group label: TODAY / YESTERDAY / friendly date (e.g. Sep 8, 2026).
 */
export function activityDayLabel(iso: string, now = new Date()): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const today = startOfLocalDay(now);
    const that = startOfLocalDay(d);
    const diffDays = Math.round(
      (today.getTime() - that.getTime()) / (24 * 60 * 60 * 1000),
    );
    if (diffDays === 0) return "TODAY";
    if (diffDays === 1) return "YESTERDAY";
    const sameYear = that.getFullYear() === today.getFullYear();
    return that.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      ...(sameYear ? {} : { year: "numeric" }),
    });
  } catch {
    return iso;
  }
}

export type ActivityDayGroup = {
  key: string;
  label: string;
  events: ActivityEventDTO[];
};

/** Group newest-first events into day buckets (preserves order). */
export function groupActivityByDay(
  events: ActivityEventDTO[],
  now = new Date(),
): ActivityDayGroup[] {
  const groups: ActivityDayGroup[] = [];
  const index = new Map<string, ActivityDayGroup>();
  for (const e of events) {
    const key = activityDayKey(e.created_at, now);
    let g = index.get(key);
    if (!g) {
      g = { key, label: activityDayLabel(e.created_at, now), events: [] };
      index.set(key, g);
      groups.push(g);
    }
    g.events.push(e);
  }
  return groups;
}

/** Short friendly date: "Sep 10" (year if not current). */
export function formatFriendlyDate(iso: string, now = new Date()): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    const sameYear = d.getFullYear() === now.getFullYear();
    return d.toLocaleDateString(undefined, {
      month: "short",
      day: "numeric",
      ...(sameYear ? {} : { year: "numeric" }),
    });
  } catch {
    return iso;
  }
}

/** e.g. "Updated Sep 10" */
export function formatUpdatedLabel(iso: string, now = new Date()): string {
  return `Updated ${formatFriendlyDate(iso, now)}`;
}

/** Time within a day for timeline rows. */
export function formatActivityTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return iso;
    return d.toLocaleTimeString(undefined, {
      hour: "numeric",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

/** Sentence-case title for UI (alias; never raw event_type / ALL CAPS). */
export function displayTitle(eventType: string): string {
  return activityLabel(eventType);
}

/** Priority for project workspace: "High priority" (never raw HIGH). */
export function formatPriorityLabel(priority: Priority): string {
  switch (priority) {
    case "HIGH":
      return "High priority";
    case "NORMAL":
      return "Normal priority";
    case "LOW":
      return "Low priority";
    default:
      return "Normal priority";
  }
}

/** e.g. "Created Sep 10" */
export function formatCreatedLabel(iso: string, now = new Date()): string {
  return `Created ${formatFriendlyDate(iso, now)}`;
}

/**
 * Updates timeline rows after Latest Update.
 * Newest event is index 0 (Latest); timeline starts at index 1.
 * Single-event lists return [] so Latest is not duplicated.
 */
export function timelineEventsAfterLatest<T>(events: readonly T[]): T[] {
  if (events.length <= 1) return [];
  return events.slice(1);
}

