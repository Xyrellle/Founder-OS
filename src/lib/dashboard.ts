import type { LifecycleState, Priority } from "./constants";
import { filterOutArchived } from "./archive";
import { LIFECYCLE_LABELS, PRIORITY_LABELS } from "./constants";
import type { ActivityEventDTO } from "./activity";
import type {
  CheckpointDTO,
  ProjectDTO,
  ResumeItemDTO,
} from "./validation";

/** Open operational lifecycles shown in Home list sections / next-actions. */
export const OPEN_OPERATIONAL_STATES: readonly LifecycleState[] = [
  "WAITING",
  "PLANNING",
  "ACTIVE",
  "ONGOING",
  "EXPERIMENTAL",
] as const;

/** Home Recent Activity strip — deeper history via Search only. */
export const HOME_ACTIVITY_LIMIT = 4;

const PRIORITY_RANK: Record<Priority, number> = {
  HIGH: 0,
  NORMAL: 1,
  LOW: 2,
};

export type StatusSignal = {
  key: string;
  emoji: string;
  label: string;
  /** needs_attention override vs lifecycle */
  kind: "attention" | "lifecycle";
  lifecycle: LifecycleState;
};

const LIFECYCLE_STATUS: Record<
  LifecycleState,
  { emoji: string; label: string; key?: string }
> = {
  WAITING: { emoji: "🟠", label: "Blocked", key: "BLOCKED" },
  PLANNING: { emoji: "🟡", label: "Planned", key: "PLANNED" },
  ACTIVE: { emoji: "🟢", label: "Active" },
  ONGOING: { emoji: "🟢", label: "Active", key: "ACTIVE" },
  EXPERIMENTAL: { emoji: "🟢", label: "Active", key: "ACTIVE" },
  PAUSED: { emoji: "⚪", label: "Paused" },
  CLOSED: { emoji: "⚫", label: "Finished" },
};

/**
 * Display status for a project card.
 * Needs attention overrides lifecycle color/label (text + emoji; color not sole signal).
 */
export function statusSignalForProject(project: {
  needs_attention: boolean;
  lifecycle_state: LifecycleState;
}): StatusSignal {
  if (project.needs_attention) {
    return {
      key: "NEEDS_ATTENTION",
      emoji: "🔴",
      label: "Needs attention",
      kind: "attention",
      lifecycle: project.lifecycle_state,
    };
  }
  const base = LIFECYCLE_STATUS[project.lifecycle_state];
  return {
    key: base.key ?? project.lifecycle_state,
    emoji: base.emoji,
    label: base.label,
    kind: "lifecycle",
    lifecycle: project.lifecycle_state,
  };
}

export function formatStatusLabel(signal: StatusSignal): string {
  return `${signal.emoji} ${signal.label}`;
}

export type DashboardCounts = {
  active: number;
  planning: number;
  waiting: number;
  needsAttention: number;
  paused: number;
  ongoing: number;
  experimental: number;
  closed: number;
  total: number;
};

/**
 * True when Home should prioritize onboarding over a zeroed Command Center.
 * Open operational = WAITING|PLANNING|ACTIVE|ONGOING|EXPERIMENTAL.
 * PAUSED-only keeps Command Center (Resume-focused); CLOSED-only is first-run.
 */
export function isEmptyFirstRun(
  counts: Pick<
    DashboardCounts,
    | "active"
    | "planning"
    | "waiting"
    | "ongoing"
    | "experimental"
    | "paused"
  >,
): boolean {
  const open =
    counts.active +
    counts.planning +
    counts.waiting +
    counts.ongoing +
    counts.experimental;
  return open === 0 && counts.paused === 0;
}

export type NextActionItem = {
  projectId: string;
  projectName: string;
  next_action: string;
  lifecycle_state: LifecycleState;
  priority: Priority;
  needs_attention: boolean;
  updated_at: string;
};

export type ResumePreviewItem = {
  project: ProjectDTO;
  latest_checkpoint: CheckpointDTO | null;
  /** Prefer checkpoint exact_next_action, else project.next_action */
  next_action: string;
  checkpoint_at: string | null;
  checkpoint_context: string;
};

export type DashboardGrouping = {
  counts: DashboardCounts;
  needsAttention: ProjectDTO[];
  active: ProjectDTO[];
  planning: ProjectDTO[];
  waiting: ProjectDTO[];
  /** ACTIVE + ONGOING + EXPERIMENTAL not already listed under Needs Attention */
  inMotion: ProjectDTO[];
  nextActions: NextActionItem[];
  paused: ProjectDTO[];
  /** Pinned projects for Home (any non-CLOSED). */
  pinned: ProjectDTO[];
};

export type RecentOpenTaskItem = {
  id: string;
  project_id: string;
  project_name: string;
  title: string;
  created_at: string;
};

export type DashboardPayload = DashboardGrouping & {
  resumePreview: ResumePreviewItem[];
  recentActivity: ActivityEventDTO[];
  /** Truthful count of OPEN tasks across projects. */
  openTaskCount: number;
  /** Compact OPEN tasks for Home Next Actions panel (optional). */
  recentOpenTasks: RecentOpenTaskItem[];
};

function compareProjects(a: ProjectDTO, b: ProjectDTO): number {
  const pr = PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority];
  if (pr !== 0) return pr;
  if (a.needs_attention !== b.needs_attention) {
    return a.needs_attention ? -1 : 1;
  }
  if (a.updated_at !== b.updated_at) {
    return a.updated_at < b.updated_at ? 1 : -1;
  }
  return a.name.localeCompare(b.name);
}

/**
 * Needs Attention on Home: flagged projects, excluding CLOSED.
 * (Closed+flag is rare; Home filters CLOSED out of the attention strip.)
 */
export function selectNeedsAttention(projects: ProjectDTO[]): ProjectDTO[] {
  return projects
    .filter((p) => p.needs_attention && p.lifecycle_state !== "CLOSED")
    .sort(compareProjects);
}

function notInIds(projects: ProjectDTO[], ids: Set<string>): ProjectDTO[] {
  return projects.filter((p) => !ids.has(p.id));
}

/**
 * Pure client/server grouping for the Daily Command Center.
 * List sections A–D are exclusive: Needs Attention wins over lifecycle buckets.
 * ONGOING / EXPERIMENTAL join the Active (in-motion) strip when not attention-flagged.
 */
export function groupProjectsForDashboard(
  projects: ProjectDTO[],
  opts?: { includeArchive?: boolean },
): DashboardGrouping {
  projects = filterOutArchived(projects, opts?.includeArchive ?? false);
  const counts: DashboardCounts = {
    active: 0,
    planning: 0,
    waiting: 0,
    needsAttention: 0,
    paused: 0,
    ongoing: 0,
    experimental: 0,
    closed: 0,
    total: projects.length,
  };

  for (const p of projects) {
    if (p.needs_attention && p.lifecycle_state !== "CLOSED") {
      counts.needsAttention += 1;
    }
    switch (p.lifecycle_state) {
      case "ACTIVE":
        counts.active += 1;
        break;
      case "PLANNING":
        counts.planning += 1;
        break;
      case "WAITING":
        counts.waiting += 1;
        break;
      case "PAUSED":
        counts.paused += 1;
        break;
      case "ONGOING":
        counts.ongoing += 1;
        break;
      case "EXPERIMENTAL":
        counts.experimental += 1;
        break;
      case "CLOSED":
        counts.closed += 1;
        break;
    }
  }

  const needsAttention = selectNeedsAttention(projects);
  const attentionIds = new Set(needsAttention.map((p) => p.id));

  const rest = notInIds(projects, attentionIds);

  const waiting = rest
    .filter((p) => p.lifecycle_state === "WAITING")
    .sort(compareProjects);
  const planning = rest
    .filter((p) => p.lifecycle_state === "PLANNING")
    .sort(compareProjects);
  const active = rest
    .filter((p) => p.lifecycle_state === "ACTIVE")
    .sort(compareProjects);
  const ongoing = rest
    .filter((p) => p.lifecycle_state === "ONGOING")
    .sort(compareProjects);
  const experimental = rest
    .filter((p) => p.lifecycle_state === "EXPERIMENTAL")
    .sort(compareProjects);

  const inMotion = [...active, ...ongoing, ...experimental];

  const paused = projects
    .filter((p) => p.lifecycle_state === "PAUSED")
    .sort(compareProjects);

  const pinned = projects
    .filter((p) => p.pinned && p.lifecycle_state !== "CLOSED")
    .sort(compareProjects);

  const nextActions = aggregateNextActions(projects);

  return {
    counts,
    needsAttention,
    active,
    planning,
    waiting,
    inMotion,
    nextActions,
    paused,
    pinned,
  };
}

/**
 * Aggregate canonical projects.next_action across open operational projects.
 * Excludes CLOSED and PAUSED (paused belong in Resume).
 */
export function aggregateNextActions(
  projects: ProjectDTO[],
): NextActionItem[] {
  return projects
    .filter(
      (p) =>
        OPEN_OPERATIONAL_STATES.includes(p.lifecycle_state) &&
        p.lifecycle_state !== "CLOSED" &&
        p.lifecycle_state !== "PAUSED" &&
        p.next_action.trim().length > 0,
    )
    .sort((a, b) => {
      if (a.needs_attention !== b.needs_attention) {
        return a.needs_attention ? -1 : 1;
      }
      return compareProjects(a, b);
    })
    .map((p) => ({
      projectId: p.id,
      projectName: p.name,
      next_action: p.next_action.trim(),
      lifecycle_state: p.lifecycle_state,
      priority: p.priority,
      needs_attention: p.needs_attention,
      updated_at: p.updated_at,
    }));
}

function checkpointContext(cp: CheckpointDTO | null): string {
  if (!cp) return "";
  const parts = [
    cp.summary?.trim(),
    cp.last_verified_state?.trim(),
  ].filter(Boolean);
  return parts[0] ?? "";
}

/**
 * Compact resume preview from Resume Center items (already batched server-side).
 */
export function buildResumePreview(
  items: ResumeItemDTO[],
  limit = 5,
): ResumePreviewItem[] {
  return items.slice(0, limit).map(({ project, latest_checkpoint }) => {
    const fromCp = latest_checkpoint?.exact_next_action?.trim() ?? "";
    const next_action = fromCp || project.next_action.trim() || "";
    return {
      project,
      latest_checkpoint,
      next_action,
      checkpoint_at: latest_checkpoint?.checkpoint_at ?? null,
      checkpoint_context: checkpointContext(latest_checkpoint),
    };
  });
}

export function buildDashboardPayload(args: {
  projects: ProjectDTO[];
  resumeItems: ResumeItemDTO[];
  recentActivity: ActivityEventDTO[];
  resumeLimit?: number;
  activityLimit?: number;
  openTaskCount?: number;
  recentOpenTasks?: RecentOpenTaskItem[];
  includeArchive?: boolean;
}): DashboardPayload {
  const includeArchive = args.includeArchive ?? false;
  const grouping = groupProjectsForDashboard(args.projects, { includeArchive });
  const resumeItems = filterOutArchived(
    args.resumeItems.map((i) => i.project),
    includeArchive,
  );
  const resumeIdSet = new Set(resumeItems.map((p) => p.id));
  const filteredResume = args.resumeItems.filter((i) =>
    resumeIdSet.has(i.project.id),
  );
  const activityCap = args.activityLimit ?? 6;
  return {
    ...grouping,
    resumePreview: buildResumePreview(
      filteredResume,
      args.resumeLimit ?? 5,
    ),
    recentActivity: args.recentActivity.slice(0, activityCap),
    openTaskCount: args.openTaskCount ?? 0,
    recentOpenTasks: (args.recentOpenTasks ?? []).slice(0, 8),
  };
}

/** Re-export labels for UI convenience */
export { LIFECYCLE_LABELS, PRIORITY_LABELS, LIFECYCLE_STATUS };
