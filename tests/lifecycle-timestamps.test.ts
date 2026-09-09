import { describe, expect, it } from "vitest";
import { lifecycleTimestamps } from "../worker/db/projects";

describe("lifecycleTimestamps", () => {
  const now = "2026-09-09T07:00:00.000Z";

  it("sets paused_at when entering PAUSED", () => {
    const result = lifecycleTimestamps("PAUSED", "ACTIVE", now, null, null);
    expect(result.paused_at).toBe(now);
    expect(result.closed_at).toBeNull();
  });

  it("clears paused_at when leaving PAUSED", () => {
    const result = lifecycleTimestamps(
      "ACTIVE",
      "PAUSED",
      now,
      "2026-01-01T00:00:00.000Z",
      null,
    );
    expect(result.paused_at).toBeNull();
  });

  it("keeps paused_at when staying PAUSED", () => {
    const existing = "2026-01-01T00:00:00.000Z";
    const result = lifecycleTimestamps("PAUSED", "PAUSED", now, existing, null);
    expect(result.paused_at).toBe(existing);
  });

  it("sets closed_at when entering CLOSED", () => {
    const result = lifecycleTimestamps("CLOSED", "ACTIVE", now, null, null);
    expect(result.closed_at).toBe(now);
    expect(result.paused_at).toBeNull();
  });

  it("clears closed_at when leaving CLOSED", () => {
    const result = lifecycleTimestamps(
      "WAITING",
      "CLOSED",
      now,
      null,
      "2026-02-01T00:00:00.000Z",
    );
    expect(result.closed_at).toBeNull();
  });

  it("sets timestamps on create with PAUSED", () => {
    const result = lifecycleTimestamps("PAUSED", null, now, null, null);
    expect(result.paused_at).toBe(now);
  });
});
