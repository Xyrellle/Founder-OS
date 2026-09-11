import { describe, expect, it } from "vitest";
import {
  HOME_ACTIVITY_LIMIT,
  aggregateNextActions,
  buildDashboardPayload,
  buildResumePreview,
  groupProjectsForDashboard,
  isEmptyFirstRun,
  selectNeedsAttention,
  statusSignalForProject,
} from "../src/lib/dashboard";
import type { ActivityEventDTO } from "../src/lib/activity";
import type {
  CheckpointDTO,
  ProjectDTO,
  ResumeItemDTO,
} from "../src/lib/validation";

function project(partial: Partial<ProjectDTO> & Pick<ProjectDTO, "id" | "name">): ProjectDTO {
  return {
    objective: "",
    short_description: "",
    lifecycle_state: "ACTIVE",
    priority: "NORMAL",
    current_state: "",
    blocker: "",
    needs_attention: false,
    next_action: "",
    category: null,
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-02T00:00:00.000Z",
    paused_at: null,
    closed_at: null,
  icon_object_key: null,
  pinned: false,
  cover_object_key: null,
    ...partial,
  };
}

function checkpoint(
  partial: Partial<CheckpointDTO> & Pick<CheckpointDTO, "id" | "project_id">,
): CheckpointDTO {
  return {
    summary: "",
    last_verified_state: "",
    current_decision_summary: "",
    unresolved_items: "",
    exact_next_action: "",
    checkpoint_at: "2026-02-01T00:00:00.000Z",
    created_at: "2026-02-01T00:00:00.000Z",
    ...partial,
  };
}

describe("statusSignalForProject", () => {
  it("needs_attention overrides lifecycle label", () => {
    const signal = statusSignalForProject({
      needs_attention: true,
      lifecycle_state: "ACTIVE",
    });
    expect(signal.emoji).toBe("🔴");
    expect(signal.label).toBe("Needs attention");
    expect(signal.kind).toBe("attention");
    expect(signal.lifecycle).toBe("ACTIVE");
  });

  it("maps lifecycle emoji/labels when not flagged", () => {
    expect(statusSignalForProject({ needs_attention: false, lifecycle_state: "WAITING" }).emoji).toBe("🟠");
    expect(statusSignalForProject({ needs_attention: false, lifecycle_state: "PLANNING" }).emoji).toBe("🟡");
    expect(
      statusSignalForProject({ needs_attention: false, lifecycle_state: "ACTIVE" }),
    ).toMatchObject({ emoji: "🟢", label: "Active" });
    expect(
      statusSignalForProject({ needs_attention: false, lifecycle_state: "ONGOING" }),
    ).toMatchObject({ emoji: "🟢", label: "Active" });
    expect(
      statusSignalForProject({ needs_attention: false, lifecycle_state: "EXPERIMENTAL" }),
    ).toMatchObject({ emoji: "🟢", label: "Active" });
    expect(
      statusSignalForProject({ needs_attention: false, lifecycle_state: "WAITING" }).label,
    ).toBe("Blocked");
    expect(
      statusSignalForProject({ needs_attention: false, lifecycle_state: "PLANNING" }).label,
    ).toBe("Planned");
    expect(
      statusSignalForProject({ needs_attention: false, lifecycle_state: "PAUSED" }),
    ).toMatchObject({ emoji: "⚪", label: "Paused" });
    expect(
      statusSignalForProject({ needs_attention: false, lifecycle_state: "CLOSED" }),
    ).toMatchObject({ emoji: "⚫", label: "Finished" });
  });
});

describe("selectNeedsAttention / grouping", () => {
  it("includes flagged open projects and excludes CLOSED even if flagged", () => {
    const projects = [
      project({ id: "1", name: "A", needs_attention: true, lifecycle_state: "ACTIVE" }),
      project({ id: "2", name: "B", needs_attention: true, lifecycle_state: "CLOSED" }),
      project({ id: "3", name: "C", needs_attention: false, lifecycle_state: "WAITING" }),
      project({ id: "4", name: "D", needs_attention: true, lifecycle_state: "PAUSED" }),
    ];
    const attention = selectNeedsAttention(projects);
    expect(attention.map((p) => p.id)).toEqual(["1", "4"]);
  });

  it("buckets exclusively: attention wins over lifecycle sections", () => {
    const projects = [
      project({
        id: "att-active",
        name: "Flagged Active",
        needs_attention: true,
        lifecycle_state: "ACTIVE",
        priority: "HIGH",
        next_action: "Fix prod",
      }),
      project({
        id: "active",
        name: "Plain Active",
        lifecycle_state: "ACTIVE",
        next_action: "Ship",
      }),
      project({
        id: "ongoing",
        name: "Ongoing",
        lifecycle_state: "ONGOING",
        next_action: "Maintain",
      }),
      project({
        id: "exp",
        name: "Experiment",
        lifecycle_state: "EXPERIMENTAL",
        next_action: "Try",
      }),
      project({
        id: "plan",
        name: "Plan",
        lifecycle_state: "PLANNING",
        next_action: "Outline",
      }),
      project({
        id: "wait",
        name: "Wait",
        lifecycle_state: "WAITING",
        blocker: "Vendor",
        next_action: "Follow up",
      }),
      project({
        id: "paused",
        name: "Paused",
        lifecycle_state: "PAUSED",
        next_action: "Resume later",
      }),
      project({
        id: "closed",
        name: "Closed",
        lifecycle_state: "CLOSED",
        needs_attention: true,
        next_action: "Archive",
      }),
    ];

    const g = groupProjectsForDashboard(projects);

    expect(g.needsAttention.map((p) => p.id)).toEqual(["att-active"]);
    expect(g.active.map((p) => p.id)).toEqual(["active"]);
    expect(g.inMotion.map((p) => p.id)).toEqual(["active", "ongoing", "exp"]);
    expect(g.planning.map((p) => p.id)).toEqual(["plan"]);
    expect(g.waiting.map((p) => p.id)).toEqual(["wait"]);
    expect(g.paused.map((p) => p.id)).toEqual(["paused"]);

    // Truthful counts (not exclusive)
    expect(g.counts.active).toBe(2); // att-active + active
    expect(g.counts.needsAttention).toBe(1); // closed flagged excluded
    expect(g.counts.planning).toBe(1);
    expect(g.counts.waiting).toBe(1);
    expect(g.counts.paused).toBe(1);
    expect(g.counts.total).toBe(8);
  });

  it("handles empty state", () => {
    const g = groupProjectsForDashboard([]);
    expect(g.counts).toEqual({
      active: 0,
      planning: 0,
      waiting: 0,
      needsAttention: 0,
      paused: 0,
      ongoing: 0,
      experimental: 0,
      closed: 0,
      total: 0,
    });
    expect(g.needsAttention).toEqual([]);
    expect(g.nextActions).toEqual([]);
    expect(g.inMotion).toEqual([]);
  });
});

describe("isEmptyFirstRun", () => {
  it("shows first-run for no projects or CLOSED-only projects", () => {
    const empty = groupProjectsForDashboard([]).counts;
    const closed = groupProjectsForDashboard([
      project({ id: "closed", name: "Closed", lifecycle_state: "CLOSED" }),
    ]).counts;
    expect(isEmptyFirstRun(empty)).toBe(true);
    expect(isEmptyFirstRun(closed)).toBe(true);
  });

  it("keeps Command Center for open operational or PAUSED projects", () => {
    const planning = groupProjectsForDashboard([
      project({ id: "planning", name: "Plan", lifecycle_state: "PLANNING" }),
    ]).counts;
    const paused = groupProjectsForDashboard([
      project({ id: "paused", name: "Pause", lifecycle_state: "PAUSED" }),
    ]).counts;
    expect(isEmptyFirstRun(planning)).toBe(false);
    expect(isEmptyFirstRun(paused)).toBe(false);
  });
});

describe("aggregateNextActions", () => {
  it("aggregates open projects, excludes CLOSED and PAUSED, skips empty next_action", () => {
    const projects = [
      project({
        id: "1",
        name: "A",
        lifecycle_state: "ACTIVE",
        next_action: "Do A",
        needs_attention: true,
        priority: "LOW",
      }),
      project({
        id: "2",
        name: "B",
        lifecycle_state: "PAUSED",
        next_action: "Should hide",
      }),
      project({
        id: "3",
        name: "C",
        lifecycle_state: "CLOSED",
        next_action: "Should hide",
      }),
      project({
        id: "4",
        name: "D",
        lifecycle_state: "WAITING",
        next_action: "   ",
      }),
      project({
        id: "5",
        name: "E",
        lifecycle_state: "PLANNING",
        next_action: "Plan E",
        priority: "HIGH",
      }),
      project({
        id: "6",
        name: "F",
        lifecycle_state: "ONGOING",
        next_action: "Keep going",
      }),
    ];

    const actions = aggregateNextActions(projects);
    expect(actions.map((a) => a.projectId)).toEqual(["1", "5", "6"]);
    expect(actions[0]?.needs_attention).toBe(true);
    expect(actions.find((a) => a.projectId === "5")?.next_action).toBe("Plan E");
  });
});

describe("buildResumePreview", () => {
  it("builds compact preview with checkpoint context and next action fallback", () => {
    const items: ResumeItemDTO[] = [
      {
        project: project({
          id: "p1",
          name: "Paused One",
          lifecycle_state: "PAUSED",
          next_action: "Project next",
        }),
        latest_checkpoint: checkpoint({
          id: "c1",
          project_id: "p1",
          summary: "Stopped at auth",
          exact_next_action: "Resume auth work",
          checkpoint_at: "2026-03-01T12:00:00.000Z",
        }),
      },
      {
        project: project({
          id: "p2",
          name: "Paused Two",
          lifecycle_state: "PAUSED",
          next_action: "From project",
        }),
        latest_checkpoint: null,
      },
    ];

    const preview = buildResumePreview(items, 1);
    expect(preview).toHaveLength(1);
    expect(preview[0]?.next_action).toBe("Resume auth work");
    expect(preview[0]?.checkpoint_context).toBe("Stopped at auth");
    expect(preview[0]?.checkpoint_at).toBe("2026-03-01T12:00:00.000Z");

    const all = buildResumePreview(items, 5);
    expect(all[1]?.next_action).toBe("From project");
    expect(all[1]?.checkpoint_at).toBeNull();
  });
});

describe("buildDashboardPayload", () => {
  it("composes grouping + resume + activity", () => {
    const projects = [
      project({ id: "1", name: "A", lifecycle_state: "ACTIVE", next_action: "Go" }),
    ];
    const resumeItems: ResumeItemDTO[] = [];
    const recentActivity: ActivityEventDTO[] = [
      {
        id: "e1",
        project_id: "1",
        project_name: "A",
        event_type: "project.created",
        summary: "Created",
        metadata_json: null,
        created_at: "2026-01-01T00:00:00.000Z",
      },
    ];

    const payload = buildDashboardPayload({
      projects,
      resumeItems,
      recentActivity,
      openTaskCount: 3,
      recentOpenTasks: [
        {
          id: "t1",
          project_id: "1",
          project_name: "A",
          title: "Ship patch",
          created_at: "2026-01-01T00:00:00.000Z",
        },
      ],
    });

    expect(payload.active).toHaveLength(1);
    expect(payload.resumePreview).toEqual([]);
    expect(payload.recentActivity).toHaveLength(1);
    expect(payload.counts.active).toBe(1);
    expect(payload.openTaskCount).toBe(3);
    expect(payload.recentOpenTasks).toHaveLength(1);
  });

  it("caps recentActivity to activityLimit (Home bound)", () => {
    expect(HOME_ACTIVITY_LIMIT).toBe(4);
    const projects = [
      project({ id: "1", name: "A", lifecycle_state: "ACTIVE", next_action: "Go" }),
    ];
    const many: ActivityEventDTO[] = Array.from({ length: 10 }, (_, i) => ({
      id: `e${i}`,
      project_id: "1",
      project_name: "A",
      event_type: "project.updated",
      summary: `Event ${i}`,
      metadata_json: null,
      created_at: `2026-01-01T00:00:0${i}.000Z`,
    }));
    const payload = buildDashboardPayload({
      projects,
      resumeItems: [],
      recentActivity: many,
      activityLimit: HOME_ACTIVITY_LIMIT,
    });
    expect(payload.recentActivity).toHaveLength(HOME_ACTIVITY_LIMIT);
    expect(payload.openTaskCount).toBe(0);
    expect(payload.recentOpenTasks).toEqual([]);
  });
});
