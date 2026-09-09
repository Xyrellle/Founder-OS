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
  CLOSED: "Closed",
};

export const PRIORITY_LABELS: Record<Priority, string> = {
  HIGH: "High",
  NORMAL: "Normal",
  LOW: "Low",
};
