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
      "custom",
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


describe("note custom hex + trash helpers", () => {
  it("validates and normalizes hex", async () => {
    const { isValidNoteHex, normalizeNoteHex, customNoteTones } = await import(
      "../src/lib/noteAppearance"
    );
    expect(isValidNoteHex("#aabbcc")).toBe(true);
    expect(isValidNoteHex("#gg0000")).toBe(false);
    expect(normalizeNoteHex("#AABBCC")).toBe("#aabbcc");
    expect(customNoteTones("#ff0000").border).toContain("255");
  });

  it("computes trash expiry", async () => {
    const { trashExpiresFromDeletedAt, isTrashExpired, TRASH_RETENTION_DAYS } =
      await import("../src/lib/trash");
    expect(TRASH_RETENTION_DAYS).toBe(30);
    const deleted = "2026-01-01T00:00:00.000Z";
    const exp = trashExpiresFromDeletedAt(deleted);
    expect(exp.startsWith("2026-01-31")).toBe(true);
    expect(isTrashExpired(deleted, exp, new Date("2026-02-01T00:00:00.000Z"))).toBe(
      true,
    );
  });

  it("parses home widgets", async () => {
    const { parseHomeWidgets, HOME_WIDGET_IDS } = await import(
      "../src/lib/homeWidgets"
    );
    const parsed = parseHomeWidgets(
      JSON.stringify([{ id: "recentNotes", visible: false }]),
    );
    expect(parsed).toHaveLength(HOME_WIDGET_IDS.length);
    expect(parsed.find((w) => w.id === "recentNotes")?.visible).toBe(false);
  });
});
