import { describe, expect, it } from "vitest";
import {
  ACTIVITY_EVENT_TYPES,
  planProjectPatchEvents,
} from "../src/lib/activity";
import {
  planCloseProject,
  planReopenProject,
} from "../src/lib/domain";
import { CREATE_PROJECT_DEFAULTS } from "../src/lib/projectLibrary";
import { createProjectSchema } from "../src/lib/validation";
import { lifecycleTimestamps } from "../worker/db/projects";

describe("activity event types — close / reopen", () => {
  it("includes project.closed and project.reopened", () => {
    expect(ACTIVITY_EVENT_TYPES).toContain("project.closed");
    expect(ACTIVITY_EVENT_TYPES).toContain("project.reopened");
  });

  it("plans project.closed when moving to CLOSED", () => {
    const events = planProjectPatchEvents(
      {
        name: "Alpha",
        lifecycle_state: "ACTIVE",
        needs_attention: false,
        next_action: "Ship",
      },
      {
        name: "Alpha",
        lifecycle_state: "CLOSED",
        needs_attention: false,
        next_action: "Ship",
      },
    );
    expect(events.map((e) => e.event_type)).toEqual(["project.closed"]);
  });

  it("plans project.reopened when leaving CLOSED", () => {
    const events = planProjectPatchEvents(
      {
        name: "Alpha",
        lifecycle_state: "CLOSED",
        needs_attention: false,
        next_action: "Ship",
      },
      {
        name: "Alpha",
        lifecycle_state: "PLANNING",
        needs_attention: false,
        next_action: "Ship",
      },
    );
    expect(events.map((e) => e.event_type)).toEqual(["project.reopened"]);
    expect(events[0]?.summary).toContain("PLANNING");
  });
});

describe("planCloseProject / planReopenProject", () => {
  const now = "2026-09-09T12:00:00.000Z";

  it("closes non-closed projects and sets closed_at", () => {
    const plan = planCloseProject({ currentLifecycle: "ACTIVE", now });
    expect(plan).toEqual({
      ok: true,
      lifecycle_state: "CLOSED",
      paused_at: null,
      closed_at: now,
    });
  });

  it("rejects closing an already closed project", () => {
    const plan = planCloseProject({ currentLifecycle: "CLOSED", now });
    expect(plan.ok).toBe(false);
  });

  it("reopens CLOSED into PLANNING or ACTIVE and clears closed_at", () => {
    expect(
      planReopenProject({
        currentLifecycle: "CLOSED",
        targetLifecycle: "PLANNING",
      }),
    ).toEqual({
      ok: true,
      lifecycle_state: "PLANNING",
      paused_at: null,
      closed_at: null,
    });
    expect(
      planReopenProject({
        currentLifecycle: "CLOSED",
        targetLifecycle: "ACTIVE",
      }),
    ).toMatchObject({ ok: true, lifecycle_state: "ACTIVE", closed_at: null });
  });

  it("rejects reopen when not CLOSED or invalid target", () => {
    expect(
      planReopenProject({
        currentLifecycle: "PAUSED",
        targetLifecycle: "ACTIVE",
      }).ok,
    ).toBe(false);
    expect(
      planReopenProject({
        currentLifecycle: "CLOSED",
        targetLifecycle: "WAITING",
      }).ok,
    ).toBe(false);
  });
});

describe("lifecycleTimestamps close/reopen", () => {
  const now = "2026-09-09T12:00:00.000Z";

  it("sets closed_at on enter CLOSED and clears paused_at", () => {
    const result = lifecycleTimestamps(
      "CLOSED",
      "PAUSED",
      now,
      "2026-08-01T00:00:00.000Z",
      null,
    );
    expect(result.closed_at).toBe(now);
    expect(result.paused_at).toBeNull();
  });

  it("clears closed_at when reopening to ACTIVE", () => {
    const result = lifecycleTimestamps(
      "ACTIVE",
      "CLOSED",
      now,
      null,
      "2026-08-01T00:00:00.000Z",
    );
    expect(result.closed_at).toBeNull();
    expect(result.paused_at).toBeNull();
  });
});

describe("create defaults", () => {
  it("schema defaults match CREATE_PROJECT_DEFAULTS", () => {
    const result = createProjectSchema.safeParse({ name: "Alpha" });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.lifecycle_state).toBe(
      CREATE_PROJECT_DEFAULTS.lifecycle_state,
    );
    expect(result.data.priority).toBe(CREATE_PROJECT_DEFAULTS.priority);
    expect(result.data.needs_attention).toBe(
      CREATE_PROJECT_DEFAULTS.needs_attention,
    );
  });
});
