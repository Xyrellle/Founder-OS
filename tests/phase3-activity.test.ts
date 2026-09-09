import { describe, expect, it } from "vitest";
import {
  isMaterialNoteEdit,
  planProjectPatchEvents,
  planTaskStatusEvents,
} from "../src/lib/activity";

describe("planProjectPatchEvents", () => {
  const base = {
    name: "Alpha",
    lifecycle_state: "ACTIVE",
    needs_attention: false,
    next_action: "Ship",
  };

  it("returns no events for no-op patch", () => {
    expect(planProjectPatchEvents(base, { ...base })).toEqual([]);
  });

  it("logs closed when moving to CLOSED", () => {
    const events = planProjectPatchEvents(base, {
      ...base,
      lifecycle_state: "CLOSED",
    });
    expect(events.map((e) => e.event_type)).toEqual(["project.closed"]);
  });

  it("logs lifecycle_changed for non-closed transitions", () => {
    const events = planProjectPatchEvents(base, {
      ...base,
      lifecycle_state: "WAITING",
    });
    expect(events.map((e) => e.event_type)).toEqual([
      "project.lifecycle_changed",
    ]);
  });

  it("logs attention and next_action independently", () => {
    const events = planProjectPatchEvents(base, {
      ...base,
      needs_attention: true,
      next_action: "Review",
    });
    expect(events.map((e) => e.event_type).sort()).toEqual([
      "project.attention_changed",
      "project.next_action_changed",
    ]);
  });
});

describe("isMaterialNoteEdit", () => {
  it("detects no-op vs material edits", () => {
    const note = { title: "T", body: "Body", kind: "NOTE" };
    expect(isMaterialNoteEdit(note, { ...note })).toBe(false);
    expect(isMaterialNoteEdit(note, { ...note, body: "Body2" })).toBe(true);
    expect(isMaterialNoteEdit(note, { ...note, title: null })).toBe(true);
    expect(isMaterialNoteEdit(note, { ...note, kind: "RESEARCH" })).toBe(true);
  });
});

describe("planTaskStatusEvents", () => {
  it("skips no-op status", () => {
    expect(planTaskStatusEvents("OPEN", "OPEN", "X")).toBeNull();
    expect(planTaskStatusEvents("DONE", "DONE", "X")).toBeNull();
  });

  it("logs completed and reopened", () => {
    expect(planTaskStatusEvents("OPEN", "DONE", "Ship")?.event_type).toBe(
      "task.completed",
    );
    expect(planTaskStatusEvents("DONE", "OPEN", "Ship")?.event_type).toBe(
      "task.reopened",
    );
  });
});
