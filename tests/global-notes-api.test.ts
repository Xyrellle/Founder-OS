import { describe, expect, it } from "vitest";
import {
  createGlobalNoteSchema,
  updateGlobalNoteSchema,
  createInboxItemSchema,
} from "../src/lib/validation";

describe("global notes schemas", () => {
  it("accepts note and idea kinds", () => {
    const ok = createGlobalNoteSchema.safeParse({
      title: "Hello",
      body: "World",
      kind: "IDEA",
      pinned: true,
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.kind).toBe("IDEA");
      expect(ok.data.pinned).toBe(true);
      expect(ok.data.appearance).toBe("default");
    }
  });

  it("rejects invalid kind", () => {
    const bad = createGlobalNoteSchema.safeParse({
      title: "x",
      body: "y",
      kind: "RESEARCH",
    });
    expect(bad.success).toBe(false);
  });

  it("updates archived/pin", () => {
    const ok = updateGlobalNoteSchema.safeParse({
      archived: true,
      pinned: false,
    });
    expect(ok.success).toBe(true);
  });
});

describe("inbox schema", () => {
  it("requires title", () => {
    expect(createInboxItemSchema.safeParse({ title: "" }).success).toBe(false);
    expect(
      createInboxItemSchema.safeParse({ title: "Buy milk" }).success,
    ).toBe(true);
  });
});
