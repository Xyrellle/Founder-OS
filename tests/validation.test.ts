import { describe, expect, it } from "vitest";
import {
  FIELD_LIMITS,
  createProjectSchema,
  updateProjectSchema,
} from "../src/lib/validation";

describe("createProjectSchema", () => {
  it("requires a non-empty name", () => {
    const result = createProjectSchema.safeParse({ name: "  " });
    expect(result.success).toBe(false);
  });

  it("applies defaults", () => {
    const result = createProjectSchema.safeParse({ name: "Alpha" });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.lifecycle_state).toBe("PLANNING");
    expect(result.data.priority).toBe("NORMAL");
    expect(result.data.needs_attention).toBe(false);
    expect(result.data.category).toBeNull();
    expect(result.data.next_action).toBe("");
  });

  it("accepts full valid payload", () => {
    const result = createProjectSchema.safeParse({
      name: "Beta",
      objective: "Ship Phase 1",
      short_description: "Vertical slice",
      lifecycle_state: "ACTIVE",
      priority: "HIGH",
      current_state: "Building",
      blocker: "",
      needs_attention: true,
      next_action: "Write tests",
      category: "Infra",
    });
    expect(result.success).toBe(true);
  });


  it("accepts current_state at 5000 characters", () => {
    const result = createProjectSchema.safeParse({
      name: "Limit",
      current_state: "c".repeat(FIELD_LIMITS.currentState),
    });
    expect(result.success).toBe(true);
  });

  it("rejects current_state above 5000 characters", () => {
    const result = createProjectSchema.safeParse({
      name: "Limit",
      current_state: "c".repeat(FIELD_LIMITS.currentState + 1),
    });
    expect(result.success).toBe(false);
  });

  it("keeps other project field limits unchanged", () => {
    expect(FIELD_LIMITS.projectName).toBe(200);
    expect(FIELD_LIMITS.shortDescription).toBe(500);
    expect(FIELD_LIMITS.objective).toBe(4000);
    expect(FIELD_LIMITS.currentState).toBe(5000);
    expect(FIELD_LIMITS.blocker).toBe(2000);
    expect(FIELD_LIMITS.nextAction).toBe(2000);
    expect(FIELD_LIMITS.taskTitle).toBe(500);
  });

  it("rejects invalid lifecycle", () => {
    const result = createProjectSchema.safeParse({
      name: "X",
      lifecycle_state: "DONE",
    });
    expect(result.success).toBe(false);
  });

  it("rejects invalid priority", () => {
    const result = createProjectSchema.safeParse({
      name: "X",
      priority: "URGENT",
    });
    expect(result.success).toBe(false);
  });
});

describe("updateProjectSchema", () => {

  it("accepts update current_state at 5000 and rejects 5001", () => {
    const ok = updateProjectSchema.safeParse({
      current_state: "u".repeat(FIELD_LIMITS.currentState),
    });
    expect(ok.success).toBe(true);
    const bad = updateProjectSchema.safeParse({
      current_state: "u".repeat(FIELD_LIMITS.currentState + 1),
    });
    expect(bad.success).toBe(false);
  });

  it("allows partial updates", () => {
    const result = updateProjectSchema.safeParse({
      next_action: "Call supplier",
      needs_attention: true,
    });
    expect(result.success).toBe(true);
  });

  it("rejects unknown keys (strict)", () => {
    const result = updateProjectSchema.safeParse({
      name: "Ok",
      slug: "not-allowed",
    });
    expect(result.success).toBe(false);
  });

  it("normalizes empty category to null", () => {
    const result = updateProjectSchema.safeParse({ category: "" });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.category).toBeNull();
  });
});
