import { describe, expect, it } from "vitest";
import {
  applyTaskStatusTransition,
  isHttpUrl,
  pauseResumeTimestamps,
  planDecisionSupersession,
  sortCheckpointsNewestFirst,
} from "../src/lib/domain";

describe("planDecisionSupersession", () => {
  it("allows create without supersede", () => {
    const plan = planDecisionSupersession({
      projectId: "p1",
      supersedesDecisionId: null,
      target: null,
    });
    expect(plan).toEqual({ ok: true, supersedesId: null });
  });

  it("requires CURRENT decision on same project", () => {
    const ok = planDecisionSupersession({
      projectId: "p1",
      supersedesDecisionId: "d1",
      target: { id: "d1", status: "CURRENT", project_id: "p1" },
    });
    expect(ok).toEqual({ ok: true, supersedesId: "d1" });

    const missing = planDecisionSupersession({
      projectId: "p1",
      supersedesDecisionId: "d1",
      target: null,
    });
    expect(missing.ok).toBe(false);

    const wrongProject = planDecisionSupersession({
      projectId: "p1",
      supersedesDecisionId: "d1",
      target: { id: "d1", status: "CURRENT", project_id: "p2" },
    });
    expect(wrongProject.ok).toBe(false);

    const superseded = planDecisionSupersession({
      projectId: "p1",
      supersedesDecisionId: "d1",
      target: { id: "d1", status: "SUPERSEDED", project_id: "p1" },
    });
    expect(superseded.ok).toBe(false);
  });
});

describe("sortCheckpointsNewestFirst", () => {
  it("orders by checkpoint_at descending", () => {
    const sorted = sortCheckpointsNewestFirst([
      { checkpoint_at: "2026-01-01T00:00:00.000Z", created_at: "a" },
      { checkpoint_at: "2026-03-01T00:00:00.000Z", created_at: "b" },
      { checkpoint_at: "2026-02-01T00:00:00.000Z", created_at: "c" },
    ]);
    expect(sorted.map((x) => x.checkpoint_at)).toEqual([
      "2026-03-01T00:00:00.000Z",
      "2026-02-01T00:00:00.000Z",
      "2026-01-01T00:00:00.000Z",
    ]);
  });

  it("breaks ties with created_at newest first", () => {
    const sorted = sortCheckpointsNewestFirst([
      {
        checkpoint_at: "2026-01-01T00:00:00.000Z",
        created_at: "2026-01-01T01:00:00.000Z",
      },
      {
        checkpoint_at: "2026-01-01T00:00:00.000Z",
        created_at: "2026-01-01T02:00:00.000Z",
      },
    ]);
    expect(sorted[0]?.created_at).toBe("2026-01-01T02:00:00.000Z");
  });
});

describe("pauseResumeTimestamps", () => {
  const now = "2026-09-09T10:00:00.000Z";

  it("sets paused_at on pause and clears closed_at", () => {
    const result = pauseResumeTimestamps({
      action: "pause",
      now,
      existingPausedAt: "old",
      existingClosedAt: "closed",
    });
    expect(result.paused_at).toBe(now);
    expect(result.closed_at).toBeNull();
  });

  it("clears paused_at on resume and keeps closed_at untouched", () => {
    const result = pauseResumeTimestamps({
      action: "resume",
      now,
      existingPausedAt: "2026-01-01T00:00:00.000Z",
      existingClosedAt: null,
    });
    expect(result.paused_at).toBeNull();
    expect(result.closed_at).toBeNull();
  });
});

describe("isHttpUrl", () => {
  it("accepts http and https only", () => {
    expect(isHttpUrl("https://example.com/x")).toBe(true);
    expect(isHttpUrl("http://localhost:3000")).toBe(true);
    expect(isHttpUrl("ftp://example.com")).toBe(false);
    expect(isHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isHttpUrl("not a url")).toBe(false);
  });
});

describe("applyTaskStatusTransition", () => {
  const now = "2026-09-09T12:00:00.000Z";

  it("sets completed_at when moving to DONE", () => {
    const result = applyTaskStatusTransition({
      currentStatus: "OPEN",
      nextStatus: "DONE",
      now,
      existingCompletedAt: null,
    });
    expect(result).toEqual({ status: "DONE", completed_at: now });
  });

  it("preserves completed_at when staying DONE", () => {
    const existing = "2026-01-01T00:00:00.000Z";
    const result = applyTaskStatusTransition({
      currentStatus: "DONE",
      nextStatus: "DONE",
      now,
      existingCompletedAt: existing,
    });
    expect(result.completed_at).toBe(existing);
  });

  it("clears completed_at when reopening", () => {
    const result = applyTaskStatusTransition({
      currentStatus: "DONE",
      nextStatus: "OPEN",
      now,
      existingCompletedAt: "2026-01-01T00:00:00.000Z",
    });
    expect(result).toEqual({ status: "OPEN", completed_at: null });
  });
});
