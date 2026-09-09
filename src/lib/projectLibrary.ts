import type { LifecycleState, Priority } from "./constants";
import { filterOutArchived } from "./archive";
import { LIFECYCLE_LABELS, PRIORITY_LABELS } from "./constants";
import type { ProjectDTO } from "./validation";

/** Guided create defaults (Phase 6). */
export const CREATE_PROJECT_DEFAULTS = {
  lifecycle_state: "PLANNING" as const,
  priority: "NORMAL" as const,
  needs_attention: false as const,
};

export const LIBRARY_LIFECYCLE_FILTERS = [
  "ALL",
  "ACTIVE",
  "ONGOING",
  "PLANNING",
  "WAITING",
  "EXPERIMENTAL",
  "PAUSED",
  "CLOSED",
] as const;

export type LibraryLifecycleFilter =
  (typeof LIBRARY_LIFECYCLE_FILTERS)[number];

export const LIBRARY_ATTENTION_FILTERS = ["ALL", "NEEDS_ATTENTION"] as const;
export type LibraryAttentionFilter =
  (typeof LIBRARY_ATTENTION_FILTERS)[number];

export const LIBRARY_PRIORITY_FILTERS = [
  "ALL",
  "HIGH",
  "NORMAL",
  "LOW",
] as const;
export type LibraryPriorityFilter = (typeof LIBRARY_PRIORITY_FILTERS)[number];

export const LIBRARY_SORTS = [
  "updated_desc",
  "updated_asc",
  "name_asc",
  "priority",
] as const;
export type LibrarySort = (typeof LIBRARY_SORTS)[number];

export const LIBRARY_SORT_LABELS: Record<LibrarySort, string> = {
  updated_desc: "Recently Updated",
  updated_asc: "Oldest Updated",
  name_asc: "Name A–Z",
  priority: "Priority",
};

export const LIBRARY_LIFECYCLE_FILTER_LABELS: Record<
  LibraryLifecycleFilter,
  string
> = {
  ALL: "All",
  ACTIVE: LIFECYCLE_LABELS.ACTIVE,
  ONGOING: LIFECYCLE_LABELS.ONGOING,
  PLANNING: LIFECYCLE_LABELS.PLANNING,
  WAITING: LIFECYCLE_LABELS.WAITING,
  EXPERIMENTAL: LIFECYCLE_LABELS.EXPERIMENTAL,
  PAUSED: LIFECYCLE_LABELS.PAUSED,
  CLOSED: LIFECYCLE_LABELS.CLOSED,
};

export const LIBRARY_ATTENTION_FILTER_LABELS: Record<
  LibraryAttentionFilter,
  string
> = {
  ALL: "All",
  NEEDS_ATTENTION: "Needs Attention",
};

export const LIBRARY_PRIORITY_FILTER_LABELS: Record<
  LibraryPriorityFilter,
  string
> = {
  ALL: "All",
  HIGH: PRIORITY_LABELS.HIGH,
  NORMAL: PRIORITY_LABELS.NORMAL,
  LOW: PRIORITY_LABELS.LOW,
};

export type ProjectLibraryFilters = {
  lifecycle: LibraryLifecycleFilter;
  attention: LibraryAttentionFilter;
  priority: LibraryPriorityFilter;
  query: string;
  /** When false (default), hide soft-archived / probe projects. */
  includeArchive: boolean;
};

export const DEFAULT_LIBRARY_FILTERS: ProjectLibraryFilters = {
  lifecycle: "ALL",
  attention: "ALL",
  priority: "ALL",
  query: "",
  includeArchive: false,
};

const PRIORITY_RANK: Record<Priority, number> = {
  HIGH: 0,
  NORMAL: 1,
  LOW: 2,
};

const SEARCH_FIELDS: (keyof ProjectDTO)[] = [
  "name",
  "objective",
  "short_description",
  "category",
  "current_state",
  "next_action",
  "blocker",
];

function normalizeQuery(q: string): string {
  return q.trim().toLowerCase();
}

function projectMatchesQuery(project: ProjectDTO, q: string): boolean {
  if (!q) return true;
  for (const field of SEARCH_FIELDS) {
    const raw = project[field];
    if (typeof raw === "string" && raw.toLowerCase().includes(q)) return true;
    if (raw == null && field === "category") continue;
  }
  return false;
}

export function filterProjects(
  projects: ProjectDTO[],
  filters: ProjectLibraryFilters,
): ProjectDTO[] {
  const q = normalizeQuery(filters.query);
  const scoped = filterOutArchived(projects, filters.includeArchive);
  return scoped.filter((p) => {
    if (
      filters.lifecycle !== "ALL" &&
      p.lifecycle_state !== filters.lifecycle
    ) {
      return false;
    }
    if (filters.attention === "NEEDS_ATTENTION" && !p.needs_attention) {
      return false;
    }
    if (filters.priority !== "ALL" && p.priority !== filters.priority) {
      return false;
    }
    return projectMatchesQuery(p, q);
  });
}

/** Deterministic secondary: name A–Z, then id. */
function compareNameThenId(a: ProjectDTO, b: ProjectDTO): number {
  const byName = a.name.localeCompare(b.name);
  if (byName !== 0) return byName;
  return a.id.localeCompare(b.id);
}

export function sortProjects(
  projects: ProjectDTO[],
  sort: LibrarySort = "updated_desc",
): ProjectDTO[] {
  const list = [...projects];
  list.sort((a, b) => {
    switch (sort) {
      case "updated_desc": {
        if (a.updated_at !== b.updated_at) {
          return a.updated_at < b.updated_at ? 1 : -1;
        }
        return compareNameThenId(a, b);
      }
      case "updated_asc": {
        if (a.updated_at !== b.updated_at) {
          return a.updated_at < b.updated_at ? -1 : 1;
        }
        return compareNameThenId(a, b);
      }
      case "name_asc":
        return compareNameThenId(a, b);
      case "priority": {
        const pr = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
        if (pr !== 0) return pr;
        if (a.updated_at !== b.updated_at) {
          return a.updated_at < b.updated_at ? 1 : -1;
        }
        return compareNameThenId(a, b);
      }
      default:
        return compareNameThenId(a, b);
    }
  });
  return list;
}

export function filterAndSortProjects(
  projects: ProjectDTO[],
  filters: ProjectLibraryFilters,
  sort: LibrarySort = "updated_desc",
): ProjectDTO[] {
  return sortProjects(filterProjects(projects, filters), sort);
}

export function hasActiveLibraryFilters(
  filters: ProjectLibraryFilters,
): boolean {
  return (
    filters.lifecycle !== "ALL" ||
    filters.attention !== "ALL" ||
    filters.priority !== "ALL" ||
    normalizeQuery(filters.query).length > 0 ||
    filters.includeArchive
  );
}

/** True when a checkpoint exists and is within `maxAgeMs` of `now`. */
export function hasRecentCheckpoint(
  checkpointAt: string | null | undefined,
  now: Date = new Date(),
  maxAgeMs = 14 * 24 * 60 * 60 * 1000,
): boolean {
  if (!checkpointAt) return false;
  const t = Date.parse(checkpointAt);
  if (Number.isNaN(t)) return false;
  return now.getTime() - t <= maxAgeMs;
}

export type { LifecycleState, Priority };
