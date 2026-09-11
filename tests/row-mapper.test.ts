import { describe, expect, it } from "vitest";
import { rowToProject, type ProjectRow } from "../worker/db/projects";

describe("rowToProject", () => {
  it("maps needs_attention 0/1 to boolean", () => {
    const base: ProjectRow = {
      id: "abc",
      name: "N",
      objective: "",
      short_description: "",
      lifecycle_state: "WAITING",
      priority: "NORMAL",
      current_state: "",
      blocker: "",
      needs_attention: 1,
      next_action: "Do thing",
      category: null,
      created_at: "t1",
      updated_at: "t2",
      paused_at: null,
      closed_at: null,
      icon_object_key: null,
      pinned: false,
      cover_object_key: null,
    };
    expect(rowToProject(base).needs_attention).toBe(true);
    expect(rowToProject({ ...base, needs_attention: 0 }).needs_attention).toBe(
      false,
    );
  });
});
