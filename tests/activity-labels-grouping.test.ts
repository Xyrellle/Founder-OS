import { describe, expect, it } from "vitest";
import type { ActivityEventDTO } from "../src/lib/activity";
import {
  activityCategory,
  activityDayKey,
  activityDayLabel,
  activityIcon,
  activityLabel,
  displayTitle,
  filterActivityByChip,
  formatCreatedLabel,
  formatFriendlyDate,
  formatPriorityLabel,
  formatUpdatedLabel,
  groupActivityByDay,
  isCheckpointEvent,
  timelineEventsAfterLatest,
} from "../src/lib/activityLabels";

function ev(
  partial: Partial<ActivityEventDTO> & {
    id: string;
    event_type: string;
    created_at: string;
  },
): ActivityEventDTO {
  return {
    project_id: "p1",
    summary: partial.summary ?? "x",
    metadata_json: null,
    ...partial,
  };
}

describe("activityLabels enhancements", () => {
  it("never returns raw dotted event types as labels", () => {
    expect(activityLabel("project.closed")).toBe("Project finished");
    expect(activityLabel("task.promoted_to_next_action")).toBe(
      "Task set as next action",
    );
    expect(activityLabel("project.closed")).not.toMatch(/PROJECT\./i);
    expect(activityLabel("project.closed")).not.toContain(".");
  });

  it("returns icons for known and unknown types", () => {
    expect(activityIcon("checkpoint.created").length).toBeGreaterThan(0);
    expect(activityIcon("unknown.thing")).toBe("•");
  });

  it("categorizes event prefixes", () => {
    expect(activityCategory("project.paused")).toBe("project");
    expect(activityCategory("task.completed")).toBe("task");
    expect(activityCategory("link.added")).toBe("link");
    expect(activityCategory("checkpoint.created")).toBe("checkpoint");
  });

  it("filters by chip (links roll into Project)", () => {
    const events = [
      ev({
        id: "1",
        event_type: "project.paused",
        created_at: "2026-09-10T10:00:00.000Z",
      }),
      ev({
        id: "2",
        event_type: "task.created",
        created_at: "2026-09-10T09:00:00.000Z",
      }),
      ev({
        id: "3",
        event_type: "link.added",
        created_at: "2026-09-10T08:00:00.000Z",
      }),
      ev({
        id: "4",
        event_type: "checkpoint.created",
        created_at: "2026-09-10T07:00:00.000Z",
      }),
    ];
    expect(filterActivityByChip(events, "All")).toHaveLength(4);
    expect(filterActivityByChip(events, "Project").map((e) => e.id)).toEqual([
      "1",
      "3",
    ]);
    expect(filterActivityByChip(events, "Tasks").map((e) => e.id)).toEqual([
      "2",
    ]);
    expect(
      filterActivityByChip(events, "Checkpoints").map((e) => e.id),
    ).toEqual(["4"]);
  });

  it("marks checkpoint events as milestones", () => {
    expect(isCheckpointEvent("checkpoint.created")).toBe(true);
    expect(isCheckpointEvent("project.created")).toBe(false);
  });
});

describe("activity date grouping", () => {
  const now = new Date("2026-09-10T15:00:00.000Z");

  it("labels today / yesterday / older dates", () => {
    // Construct local midnights relative to `now`'s local calendar
    const todayLocal = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      12,
      0,
      0,
    );
    const yesterdayLocal = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 1,
      12,
      0,
      0,
    );
    const olderLocal = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 5,
      12,
      0,
      0,
    );

    expect(activityDayLabel(todayLocal.toISOString(), now)).toBe("TODAY");
    expect(activityDayLabel(yesterdayLocal.toISOString(), now)).toBe(
      "YESTERDAY",
    );
    const older = activityDayLabel(olderLocal.toISOString(), now);
    expect(older).not.toBe("TODAY");
    expect(older).not.toBe("YESTERDAY");
    expect(older).toMatch(/Sep/);
  });

  it("groups newest-first events by day key", () => {
    const todayLocal = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate(),
      14,
      0,
      0,
    );
    const yesterdayLocal = new Date(
      now.getFullYear(),
      now.getMonth(),
      now.getDate() - 1,
      10,
      0,
      0,
    );
    const events = [
      ev({
        id: "a",
        event_type: "note.created",
        created_at: todayLocal.toISOString(),
      }),
      ev({
        id: "b",
        event_type: "task.completed",
        created_at: yesterdayLocal.toISOString(),
      }),
      ev({
        id: "c",
        event_type: "project.resumed",
        created_at: new Date(
          now.getFullYear(),
          now.getMonth(),
          now.getDate(),
          9,
          0,
          0,
        ).toISOString(),
      }),
    ];
    const groups = groupActivityByDay(events, now);
    expect(groups).toHaveLength(2);
    expect(groups[0].label).toBe("TODAY");
    expect(groups[0].events.map((e) => e.id)).toEqual(["a", "c"]);
    expect(groups[1].label).toBe("YESTERDAY");
    expect(groups[1].key).toBe(activityDayKey(yesterdayLocal.toISOString(), now));
  });

  it("formats friendly Updated labels without raw timestamps", () => {
    const iso = "2026-09-10T04:00:00.000Z";
    const label = formatUpdatedLabel(iso, now);
    expect(label.startsWith("Updated ")).toBe(true);
    expect(label).not.toMatch(/T\d{2}:/);
    expect(formatFriendlyDate(iso, now)).toMatch(/Sep/);
  });
});

describe("activity label casing + priority display", () => {
  it("uses sentence case human labels (not ALL CAPS / raw types)", () => {
    expect(activityLabel("project.created")).toBe("Project created");
    expect(activityLabel("task.completed")).toBe("Task completed");
    expect(activityLabel("checkpoint.created")).toBe("Checkpoint saved");
    expect(displayTitle("project.created")).toBe("Project created");
    for (const type of [
      "project.created",
      "task.completed",
      "checkpoint.created",
    ] as const) {
      const label = activityLabel(type);
      expect(label).not.toBe(label.toUpperCase());
      expect(label).not.toMatch(/^[A-Z_]+$/);
      expect(label).not.toContain(".");
    }
  });

  it("formats priority as High/Normal/Low priority (never raw HIGH)", () => {
    expect(formatPriorityLabel("HIGH")).toBe("High priority");
    expect(formatPriorityLabel("NORMAL")).toBe("Normal priority");
    expect(formatPriorityLabel("LOW")).toBe("Low priority");
    expect(formatPriorityLabel("HIGH")).not.toBe("HIGH");
  });

  it("formats Created labels without raw timestamps", () => {
    const now = new Date("2026-09-10T15:00:00.000Z");
    const label = formatCreatedLabel("2026-09-10T04:00:00.000Z", now);
    expect(label.startsWith("Created ")).toBe(true);
    expect(label).not.toMatch(/T\d{2}:/);
  });
});

describe("updates timeline skip-first", () => {
  it("omits the newest event so Latest is not duplicated", () => {
    const events = [
      ev({
        id: "newest",
        event_type: "task.completed",
        created_at: "2026-09-10T12:00:00.000Z",
      }),
      ev({
        id: "older",
        event_type: "project.created",
        created_at: "2026-09-09T12:00:00.000Z",
      }),
    ];
    expect(timelineEventsAfterLatest(events).map((e) => e.id)).toEqual([
      "older",
    ]);
  });

  it("returns empty timeline when only one event (Latest only)", () => {
    const events = [
      ev({
        id: "only",
        event_type: "project.created",
        created_at: "2026-09-10T12:00:00.000Z",
      }),
    ];
    expect(timelineEventsAfterLatest(events)).toEqual([]);
    expect(timelineEventsAfterLatest([])).toEqual([]);
  });
});

