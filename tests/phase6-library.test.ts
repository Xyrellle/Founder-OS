import { describe, expect, it } from "vitest";
import {
  CREATE_PROJECT_DEFAULTS,
  DEFAULT_LIBRARY_FILTERS,
  filterAndSortProjects,
  filterProjects,
  hasActiveLibraryFilters,
  hasRecentCheckpoint,
  sortProjects,
} from "../src/lib/projectLibrary";
import { groupProjectsForDashboard } from "../src/lib/dashboard";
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

const sample: ProjectDTO[] = [
  project({
    id: "a",
    name: "Alpha",
    lifecycle_state: "ACTIVE",
    priority: "HIGH",
    needs_attention: true,
    next_action: "Ship slice",
    updated_at: "2026-03-01T00:00:00.000Z",
    objective: "Launch vertical",
  }),
  project({
    id: "b",
    name: "Bravo",
    lifecycle_state: "PLANNING",
    priority: "LOW",
    short_description: "Planning spike",
    category: "Infra",
    updated_at: "2026-02-01T00:00:00.000Z",
  }),
  project({
    id: "c",
    name: "Charlie",
    lifecycle_state: "CLOSED",
    priority: "NORMAL",
    closed_at: "2026-04-01T00:00:00.000Z",
    updated_at: "2026-04-01T00:00:00.000Z",
    current_state: "Archived after ship",
  }),
  project({
    id: "d",
    name: "Delta",
    lifecycle_state: "PAUSED",
    priority: "NORMAL",
    paused_at: "2026-03-15T00:00:00.000Z",
    updated_at: "2026-03-15T00:00:00.000Z",
    blocker: "Waiting on vendor",
  }),
  project({
    id: "e",
    name: "Echo",
    lifecycle_state: "WAITING",
    priority: "HIGH",
    updated_at: "2026-01-10T00:00:00.000Z",
  }),
  project({
    id: "f",
    name: "Foxtrot",
    lifecycle_state: "ONGOING",
    priority: "NORMAL",
    updated_at: "2026-03-20T00:00:00.000Z",
  }),
  project({
    id: "g",
    name: "Golf",
    lifecycle_state: "EXPERIMENTAL",
    priority: "LOW",
    updated_at: "2026-03-10T00:00:00.000Z",
  }),
];

describe("CREATE_PROJECT_DEFAULTS", () => {
  it("defaults to PLANNING / NORMAL / no attention", () => {
    expect(CREATE_PROJECT_DEFAULTS).toEqual({
      lifecycle_state: "PLANNING",
      priority: "NORMAL",
      needs_attention: false,
    });
  });
});

describe("filterProjects", () => {
  it("filters by friendly Finished (CLOSED)", () => {
    const closed = filterProjects(sample, {
      ...DEFAULT_LIBRARY_FILTERS,
      lifecycle: "FINISHED",
    });
    expect(closed.map((p) => p.id)).toEqual(["c"]);
  });

  it("filters Active as ACTIVE|ONGOING|EXPERIMENTAL", () => {
    const active = filterProjects(sample, {
      ...DEFAULT_LIBRARY_FILTERS,
      lifecycle: "ACTIVE",
    });
    expect(active.map((p) => p.id).sort()).toEqual(["a", "f", "g"]);
  });

  it("filters Needs Attention", () => {
    const flagged = filterProjects(sample, {
      ...DEFAULT_LIBRARY_FILTERS,
      attention: "NEEDS_ATTENTION",
    });
    expect(flagged.map((p) => p.id)).toEqual(["a"]);
  });

  it("filters priority", () => {
    const high = filterProjects(sample, {
      ...DEFAULT_LIBRARY_FILTERS,
      priority: "HIGH",
    });
    expect(high.map((p) => p.id).sort()).toEqual(["a", "e"]);
  });

  it("searches name/objective/short_description/category/state/next/blocker", () => {
    expect(
      filterProjects(sample, {
        ...DEFAULT_LIBRARY_FILTERS,
        query: "vertical",
      }).map((p) => p.id),
    ).toEqual(["a"]);
    expect(
      filterProjects(sample, {
        ...DEFAULT_LIBRARY_FILTERS,
        query: "infra",
      }).map((p) => p.id),
    ).toEqual(["b"]);
    expect(
      filterProjects(sample, {
        ...DEFAULT_LIBRARY_FILTERS,
        query: "vendor",
      }).map((p) => p.id),
    ).toEqual(["d"]);
    expect(
      filterProjects(sample, {
        ...DEFAULT_LIBRARY_FILTERS,
        query: "archived",
      }).map((p) => p.id),
    ).toEqual(["c"]);
  });

  it("combines lifecycle + attention + query", () => {
    const result = filterProjects(sample, {
      lifecycle: "ACTIVE",
      attention: "NEEDS_ATTENTION",
      priority: "ALL",
      query: "ship",
      includeArchive: false,
    });
    expect(result.map((p) => p.id)).toEqual(["a"]);
  });
});

describe("sortProjects", () => {
  it("defaults to recently updated with name secondary", () => {
    const sorted = sortProjects(sample, "updated_desc");
    expect(sorted.map((p) => p.id)).toEqual([
      "c",
      "f",
      "d",
      "g",
      "a",
      "b",
      "e",
    ]);
  });

  it("sorts oldest updated", () => {
    const sorted = sortProjects(sample, "updated_asc");
    expect(sorted[0]?.id).toBe("e");
    expect(sorted[sorted.length - 1]?.id).toBe("c");
  });

  it("sorts name A-Z deterministically", () => {
    const sorted = sortProjects(sample, "name_asc");
    expect(sorted.map((p) => p.name)).toEqual([
      "Alpha",
      "Bravo",
      "Charlie",
      "Delta",
      "Echo",
      "Foxtrot",
      "Golf",
    ]);
  });

  it("sorts priority HIGH→LOW with updated secondary", () => {
    const sorted = sortProjects(sample, "priority");
    expect(sorted.filter((p) => p.priority === "HIGH").map((p) => p.id)).toEqual(
      ["a", "e"],
    );
    expect(sorted[0]?.priority).toBe("HIGH");
    expect(sorted[sorted.length - 1]?.priority).toBe("LOW");
  });

  it("breaks updated ties by name then id", () => {
    const tied = [
      project({
        id: "z",
        name: "Zulu",
        updated_at: "2026-05-01T00:00:00.000Z",
      }),
      project({
        id: "a",
        name: "Alpha",
        updated_at: "2026-05-01T00:00:00.000Z",
      }),
      project({
        id: "b",
        name: "Alpha",
        updated_at: "2026-05-01T00:00:00.000Z",
      }),
    ];
    expect(sortProjects(tied, "updated_desc").map((p) => p.id)).toEqual([
      "a",
      "b",
      "z",
    ]);
  });
});

describe("filterAndSortProjects / hasActiveLibraryFilters", () => {
  it("pipelines filter then sort", () => {
    const result = filterAndSortProjects(
      sample,
      { ...DEFAULT_LIBRARY_FILTERS, lifecycle: "ALL", priority: "NORMAL" },
      "name_asc",
    );
    expect(result.map((p) => p.id)).toEqual(["c", "d", "f"]);
  });

  it("detects active filters", () => {
    expect(hasActiveLibraryFilters(DEFAULT_LIBRARY_FILTERS)).toBe(false);
    expect(
      hasActiveLibraryFilters({ ...DEFAULT_LIBRARY_FILTERS, query: "x" }),
    ).toBe(true);
  });
});

describe("Home grouping still excludes CLOSED from operational attention", () => {
  it("closed projects never appear in needsAttention / inMotion / nextActions", () => {
    const grouping = groupProjectsForDashboard(sample);
    expect(grouping.needsAttention.every((p) => p.lifecycle_state !== "CLOSED")).toBe(
      true,
    );
    expect(grouping.inMotion.every((p) => p.lifecycle_state !== "CLOSED")).toBe(
      true,
    );
    expect(grouping.nextActions.every((n) => n.lifecycle_state !== "CLOSED")).toBe(
      true,
    );
    expect(grouping.counts.closed).toBe(1);
  });
});

describe("hasRecentCheckpoint", () => {
  it("returns false without checkpoint", () => {
    expect(hasRecentCheckpoint(null)).toBe(false);
    expect(hasRecentCheckpoint(undefined)).toBe(false);
  });

  it("respects max age window", () => {
    const now = new Date("2026-09-09T00:00:00.000Z");
    expect(hasRecentCheckpoint("2026-09-01T00:00:00.000Z", now)).toBe(true);
    expect(hasRecentCheckpoint("2026-01-01T00:00:00.000Z", now)).toBe(false);
  });
});
