import { describe, expect, it } from "vitest";
import {
  createDecisionSchema,
  createLinkSchema,
  createNoteSchema,
  createTaskSchema,
  pauseProjectSchema,
  resumeProjectSchema,
  updateTaskSchema,
} from "../src/lib/validation";

describe("createDecisionSchema", () => {
  it("requires title and decision", () => {
    expect(createDecisionSchema.safeParse({ title: "", decision: "x" }).success)
      .toBe(false);
    const ok = createDecisionSchema.safeParse({
      title: "Pick stack",
      decision: "Use Workers + D1",
    });
    expect(ok.success).toBe(true);
    if (!ok.success) return;
    expect(ok.data.rationale).toBe("");
    expect(ok.data.supersedes_decision_id).toBeNull();
  });
});

describe("createLinkSchema", () => {
  it("rejects non-http URLs", () => {
    const bad = createLinkSchema.safeParse({
      kind: "OTHER",
      url: "ftp://files.example",
    });
    expect(bad.success).toBe(false);
  });

  it("accepts https URL", () => {
    const ok = createLinkSchema.safeParse({
      kind: "GITHUB_REPOSITORY",
      url: "https://github.com/Xyrellle/Founder-OS",
      label: "Repo",
    });
    expect(ok.success).toBe(true);
  });
});

describe("createNoteSchema", () => {
  it("defaults kind to NOTE and null title", () => {
    const ok = createNoteSchema.safeParse({ body: "Hello" });
    expect(ok.success).toBe(true);
    if (!ok.success) return;
    expect(ok.data.kind).toBe("NOTE");
    expect(ok.data.title).toBeNull();
  });
});

describe("pause/resume schemas", () => {
  it("pause defaults sync_next_action true", () => {
    const ok = pauseProjectSchema.safeParse({
      summary: "Stopping",
      exact_next_action: "Resume tomorrow",
    });
    expect(ok.success).toBe(true);
    if (!ok.success) return;
    expect(ok.data.sync_next_action).toBe(true);
  });

  it("resume only allows ACTIVE or PLANNING", () => {
    expect(
      resumeProjectSchema.safeParse({ lifecycle_state: "ACTIVE" }).success,
    ).toBe(true);
    expect(
      resumeProjectSchema.safeParse({ lifecycle_state: "WAITING" }).success,
    ).toBe(false);
  });
});

describe("task schemas", () => {
  it("create defaults OPEN", () => {
    const ok = createTaskSchema.safeParse({ title: "Ship Phase 2" });
    expect(ok.success).toBe(true);
    if (!ok.success) return;
    expect(ok.data.status).toBe("OPEN");
  });

  it("update allows status flip", () => {
    expect(updateTaskSchema.safeParse({ status: "DONE" }).success).toBe(true);
  });
});
