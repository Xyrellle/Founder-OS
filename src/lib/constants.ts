export const LIFECYCLE_STATES = [
  "WAITING",
  "PLANNING",
  "ACTIVE",
  "ONGOING",
  "EXPERIMENTAL",
  "PAUSED",
  "CLOSED",
] as const;

export type LifecycleState = (typeof LIFECYCLE_STATES)[number];

export const PRIORITIES = ["HIGH", "NORMAL", "LOW"] as const;

export type Priority = (typeof PRIORITIES)[number];

export const LIFECYCLE_LABELS: Record<LifecycleState, string> = {
  WAITING: "Blocked",
  PLANNING: "Planned",
  ACTIVE: "Active",
  ONGOING: "Active",
  EXPERIMENTAL: "Active",
  PAUSED: "Paused",
  CLOSED: "Finished",
};

/** Friendly buckets for filters / home sections (labels only). */
export const FRIENDLY_STATUS_FILTERS = [
  "ALL",
  "ACTIVE",
  "PLANNED",
  "PAUSED",
  "FINISHED",
  "BLOCKED",
] as const;
export type FriendlyStatusFilter = (typeof FRIENDLY_STATUS_FILTERS)[number];

export const FRIENDLY_STATUS_FILTER_LABELS: Record<FriendlyStatusFilter, string> = {
  ALL: "All",
  ACTIVE: "Active",
  PLANNED: "Planned",
  PAUSED: "Paused",
  FINISHED: "Finished",
  BLOCKED: "Blocked",
};

export function friendlyStatusLabel(state: LifecycleState): string {
  return LIFECYCLE_LABELS[state];
}

export function lifecycleMatchesFriendlyFilter(
  state: LifecycleState,
  filter: FriendlyStatusFilter,
): boolean {
  if (filter === "ALL") return true;
  if (filter === "ACTIVE") {
    return state === "ACTIVE" || state === "ONGOING" || state === "EXPERIMENTAL";
  }
  if (filter === "PLANNED") return state === "PLANNING";
  if (filter === "PAUSED") return state === "PAUSED";
  if (filter === "FINISHED") return state === "CLOSED";
  if (filter === "BLOCKED") return state === "WAITING";
  return true;
}

export const PRIORITY_LABELS: Record<Priority, string> = {
  HIGH: "High",
  NORMAL: "Normal",
  LOW: "Low",
};

export const DECISION_STATUSES = ["CURRENT", "SUPERSEDED"] as const;
export type DecisionStatus = (typeof DECISION_STATUSES)[number];

export const NOTE_KINDS = ["NOTE", "RESEARCH"] as const;
export type NoteKind = (typeof NOTE_KINDS)[number];

export const NOTE_KIND_LABELS: Record<NoteKind, string> = {
  NOTE: "Note",
  RESEARCH: "Research",
};

export const LINK_KINDS = [
  "CHATGPT_PROJECT",
  "CHATGPT_CONVERSATION",
  "GITHUB_REPOSITORY",
  "GITHUB_PULL_REQUEST",
  "FIGMA",
  "RAILWAY",
  "SUPABASE",
  "DEPLOYMENT",
  "DOCUMENTATION",
  "WEBSITE",
  "OTHER",
] as const;
export type LinkKind = (typeof LINK_KINDS)[number];

export const LINK_KIND_LABELS: Record<LinkKind, string> = {
  CHATGPT_PROJECT: "ChatGPT Project",
  CHATGPT_CONVERSATION: "ChatGPT Conversation",
  GITHUB_REPOSITORY: "GitHub Repository",
  GITHUB_PULL_REQUEST: "GitHub Pull Request",
  FIGMA: "Figma",
  RAILWAY: "Railway",
  SUPABASE: "Supabase",
  DEPLOYMENT: "Deployment",
  DOCUMENTATION: "Documentation",
  WEBSITE: "Website",
  OTHER: "Other",
};
/** Compact link chip labels for Overview. */
export function linkChipLabel(kind: LinkKind): string {
  switch (kind) {
    case "GITHUB_REPOSITORY":
    case "GITHUB_PULL_REQUEST":
      return "GitHub";
    case "WEBSITE":
      return "Website";
    case "FIGMA":
      return "Figma";
    case "RAILWAY":
      return "Railway";
    case "DOCUMENTATION":
      return "Docs";
    default:
      return "Other";
  }
}


export const TASK_STATUSES = ["OPEN", "DONE"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const RESUME_LIFECYCLE_STATES = ["ACTIVE", "PLANNING"] as const;
export type ResumeLifecycleState = (typeof RESUME_LIFECYCLE_STATES)[number];
