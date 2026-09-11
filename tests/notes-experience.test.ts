import { describe, expect, it } from "vitest";
import {
  NOTE_APPEARANCE_ORDER,
  NOTE_APPEARANCES,
  parseNoteAppearance,
} from "../src/lib/noteAppearance";
import {
  parseNeonEdgePreference,
  NEON_EDGE_STORAGE_KEY,
} from "../src/lib/neonEdge";
import {
  createGlobalNoteSchema,
  updateGlobalNoteSchema,
  createNoteLabelSchema,
} from "../src/lib/validation";
import { MOUSE_TRAIL_PRESETS } from "../src/lib/mouseTrail";
import type { FounderSelectOption } from "../src/components/FounderSelect";

describe("note appearance metadata", () => {
  it("exposes Keep-style presets without Emerald name", () => {
    expect(NOTE_APPEARANCE_ORDER).toEqual([
      "default",
      "amber",
      "orange",
      "rose",
      "purple",
      "blue",
      "cyan",
      "green",
      "stone",
    ]);
    expect(NOTE_APPEARANCES.default.label).toBe("Default");
    expect(Object.values(NOTE_APPEARANCES).map((a) => a.label).join("|")).not.toMatch(
      /emerald/i,
    );
  });

  it("parses unknown appearance to default", () => {
    expect(parseNoteAppearance("nope")).toBe("default");
    expect(parseNoteAppearance("cyan")).toBe("cyan");
  });
});

describe("global note cover/appearance/labels schemas", () => {
  it("accepts appearance + label_ids on create/update", () => {
    const created = createGlobalNoteSchema.safeParse({
      title: "Hello",
      body: "World",
      appearance: "rose",
      label_ids: ["11111111-1111-1111-1111-111111111111"],
    });
    expect(created.success).toBe(true);
    if (created.success) {
      expect(created.data.appearance).toBe("rose");
      expect(created.data.label_ids).toHaveLength(1);
    }

    const updated = updateGlobalNoteSchema.safeParse({
      appearance: "stone",
      cover_object_key: "global-notes/x/cover/y.webp",
      label_ids: [],
    });
    expect(updated.success).toBe(true);
  });

  it("validates label name", () => {
    expect(createNoteLabelSchema.safeParse({ name: "" }).success).toBe(false);
    expect(createNoteLabelSchema.safeParse({ name: "Ideas" }).success).toBe(
      true,
    );
  });
});

describe("FounderSelect swatchColor (Trail Color)", () => {
  it("shapes trail options with swatchColor, no Emerald option", () => {
    const options: FounderSelectOption[] = [
      {
        value: "default",
        label: "Default",
        swatchColor: "#34d399",
      },
      ...Object.entries(MOUSE_TRAIL_PRESETS).map(([value, meta]) => ({
        value,
        label: meta.label,
        swatchColor: meta.hex,
      })),
      {
        value: "custom",
        label: "Custom",
        swatchColor: "#abcdef",
      },
    ];
    expect(options.every((o) => o.swatchColor)).toBe(true);
    expect(options.map((o) => o.label).join("|")).not.toMatch(/emerald/i);
    expect(options.find((o) => o.value === "default")?.swatchColor).toBe(
      "#34d399",
    );
  });
});

describe("neon edge preference", () => {
  it("defaults on; only exact off disables", () => {
    expect(parseNeonEdgePreference(null)).toBe("on");
    expect(parseNeonEdgePreference("on")).toBe("on");
    expect(parseNeonEdgePreference("off")).toBe("off");
    expect(parseNeonEdgePreference("weird")).toBe("on");
    expect(NEON_EDGE_STORAGE_KEY).toBe("founder-os-neon-edge");
  });
});
