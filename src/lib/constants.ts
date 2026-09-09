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
  WAITING: "Waiting",
  PLANNING: "Planning",
  ACTIVE: "Active",
  ONGOING: "Ongoing",
  EXPERIMENTAL: "Experimental",
  PAUSED: "Paused",
  CLOSED: "Finished",
};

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

export const TASK_STATUSES = ["OPEN", "DONE"] as const;
export type TaskStatus = (typeof TASK_STATUSES)[number];

export const RESUME_LIFECYCLE_STATES = ["ACTIVE", "PLANNING"] as const;
export type ResumeLifecycleState = (typeof RESUME_LIFECYCLE_STATES)[number];
