import { describe, expect, it } from "vitest";
import {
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
