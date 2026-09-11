import { describe, expect, it } from "vitest";
import { groupProjectsForDashboard } from "../src/lib/dashboard";
import { updateProjectSchema, type ProjectDTO } from "../src/lib/validation";

function proj(partial: Partial<ProjectDTO> & Pick<ProjectDTO, "id" | "name">): ProjectDTO {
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
    created_at: "2026-09-11T00:00:00.000Z",
    updated_at: "2026-09-11T00:00:00.000Z",
    paused_at: null,
    closed_at: null,
    icon_object_key: null,
    pinned: false,
    cover_object_key: null,
    ...partial,
  };
}

describe("project pin", () => {
  it("parses pinned boolean on update", () => {
    expect(updateProjectSchema.safeParse({ pinned: true }).success).toBe(true);
    expect(updateProjectSchema.safeParse({ pinned: "yes" }).success).toBe(false);
  });

  it("groups pinned projects on dashboard", () => {
    const grouping = groupProjectsForDashboard([
      proj({ id: "1", name: "A", pinned: true }),
      proj({ id: "2", name: "B", pinned: false }),
      proj({ id: "3", name: "C", pinned: true, lifecycle_state: "CLOSED" }),
    ]);
    expect(grouping.pinned.map((p) => p.id)).toEqual(["1"]);
  });
});
