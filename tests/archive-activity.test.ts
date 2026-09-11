import { describe, expect, it } from "vitest";
import {
  ARCHIVE_CATEGORY,
  filterOutArchived,
  isArchivedProject,
  isKnownArchiveName,
  matchesArchiveNameHeuristic,
  parseIncludeArchive,
  sqlExcludeArchivedProjects,
} from "../src/lib/archive";
import { activityLabel, ACTIVITY_EVENT_LABELS } from "../src/lib/activityLabels";
import { ACTIVITY_EVENT_TYPES } from "../src/lib/activity";
import { filterProjects, DEFAULT_LIBRARY_FILTERS } from "../src/lib/projectLibrary";
import { groupProjectsForDashboard } from "../src/lib/dashboard";
import { LIFECYCLE_LABELS } from "../src/lib/constants";
import type { ProjectDTO } from "../src/lib/validation";

function project(
  partial: Partial<ProjectDTO> & Pick<ProjectDTO, "id" | "name">,
): ProjectDTO {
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

describe("archive helpers", () => {
  it("detects ARCHIVE_CATEGORY", () => {
    expect(
      isArchivedProject({ name: "Real App", category: ARCHIVE_CATEGORY }),
    ).toBe(true);
    expect(isArchivedProject({ name: "Real App", category: null })).toBe(false);
  });

  it("matches known CLOSED probe names", () => {
    expect(isKnownArchiveName("Phase2 Memory")).toBe(true);
    expect(isKnownArchiveName("Phase15 Acceptance")).toBe(true);
    expect(isKnownArchiveName("Phase6 Lifecycle Probe")).toBe(true);
    expect(isKnownArchiveName("Phase7 V1 Smoke")).toBe(true);
    expect(isArchivedProject({ name: "Phase2 Memory", category: null })).toBe(
      true,
    );
  });

  it("applies name heuristic safety net", () => {
    expect(matchesArchiveNameHeuristic("Phase3 Spike")).toBe(true);
    expect(matchesArchiveNameHeuristic("Phase 9 Demo")).toBe(true);
    expect(matchesArchiveNameHeuristic("V1 Acceptance")).toBe(true);
    expect(matchesArchiveNameHeuristic("Lifecycle Probe")).toBe(true);
    expect(matchesArchiveNameHeuristic("Smoke")).toBe(true);
    expect(matchesArchiveNameHeuristic("Founder OS")).toBe(false);
    expect(matchesArchiveNameHeuristic("Personal CRM")).toBe(false);
  });

  it("filterOutArchived hides probes unless includeArchive", () => {
    const list = [
      project({ id: "1", name: "Founder OS" }),
      project({
        id: "2",
        name: "Phase7 V1 Smoke",
        lifecycle_state: "CLOSED",
        category: ARCHIVE_CATEGORY,
      }),
    ];
    expect(filterOutArchived(list).map((p) => p.name)).toEqual(["Founder OS"]);
    expect(filterOutArchived(list, true)).toHaveLength(2);
  });

  it("parseIncludeArchive accepts 1/true/yes", () => {
    expect(parseIncludeArchive("1")).toBe(true);
    expect(parseIncludeArchive("true")).toBe(true);
    expect(parseIncludeArchive("yes")).toBe(true);
    expect(parseIncludeArchive(null)).toBe(false);
    expect(parseIncludeArchive("0")).toBe(false);
  });

  it("sqlExcludeArchivedProjects mentions category", () => {
    const sql = sqlExcludeArchivedProjects("p");
    expect(sql).toContain("__archive");
    expect(sql).toContain("p.category");
  });
});

describe("library + dashboard archive filter", () => {
  const sample = [
    project({ id: "real", name: "Founder OS", lifecycle_state: "ACTIVE" }),
    project({
      id: "probe",
      name: "Phase2 Memory",
      lifecycle_state: "CLOSED",
      category: ARCHIVE_CATEGORY,
      closed_at: "2026-09-09T00:00:00.000Z",
    }),
  ];

  it("Projects library hides archived by default", () => {
    const visible = filterProjects(sample, DEFAULT_LIBRARY_FILTERS);
    expect(visible.map((p) => p.name)).toEqual(["Founder OS"]);
  });

  it("Projects library can include archived", () => {
    const visible = filterProjects(sample, {
      ...DEFAULT_LIBRARY_FILTERS,
      includeArchive: true,
    });
    expect(visible).toHaveLength(2);
  });

  it("Home dashboard grouping excludes archived", () => {
    const g = groupProjectsForDashboard(sample);
    expect(g.counts.total).toBe(1);
    expect(g.counts.closed).toBe(0);
    expect(g.active.map((p) => p.name)).toEqual(["Founder OS"]);
  });
});

describe("activityLabels", () => {
  it("maps every known event_type", () => {
    for (const t of ACTIVITY_EVENT_TYPES) {
      expect(ACTIVITY_EVENT_LABELS[t].length).toBeGreaterThan(0);
      expect(activityLabel(t)).toBe(ACTIVITY_EVENT_LABELS[t]);
    }
  });

  it("uses friendly status / checkpoint wording", () => {
    expect(activityLabel("project.lifecycle_changed")).toBe("Status changed");
    expect(activityLabel("checkpoint.created")).toBe("Checkpoint saved");
    expect(activityLabel("project.paused")).toBe("Project paused");
    expect(activityLabel("project.closed")).toBe("Project finished");
  });

  it("falls back for unknown types", () => {
    expect(activityLabel("custom.thing")).toMatch(/Custom/i);
  });
});

describe("friendly CLOSED label", () => {
  it("shows Finished for CLOSED", () => {
    expect(LIFECYCLE_LABELS.CLOSED).toBe("Finished");
  });
});
