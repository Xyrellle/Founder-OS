import { describe, expect, it } from "vitest";
import {
  DEFAULT_FOCAL,
  focalToCssPosition,
  focalToCssZoom,
  parseFocalJson,
  serializeFocal,
} from "../src/lib/imageCrop";
import { themeFromPreset, parseThemePreset } from "../src/lib/theme";

describe("theme preset independence from focal composition", () => {
  it("Dark ↔ Soft Light only flips color theme, not focal math", () => {
    const focal = { x: 0.22, y: 0.78, zoom: 1.45 };
    const serialized = serializeFocal(focal);

    expect(themeFromPreset("founder-dark")).toBe("dark");
    expect(themeFromPreset("founder-soft-light")).toBe("light");
    expect(themeFromPreset("liquid-fluid")).toBe("dark");
    expect(themeFromPreset("matrix")).toBe("dark");

    // Switching presets must not alter serialized focal payload.
    for (const preset of [
      "founder-dark",
      "founder-soft-light",
      "liquid-fluid",
      "matrix",
    ] as const) {
      expect(parseThemePreset(preset)).toBe(preset);
      expect(parseFocalJson(serialized)).toEqual({
        x: 0.22,
        y: 0.78,
        zoom: 1.45,
      });
      expect(focalToCssPosition(focal)).toBe("22.00% 78.00%");
      expect(focalToCssZoom(focal)).toBe("1.45");
    }
  });

  it("DEFAULT_FOCAL is a fallback only — not rewritten by theme ids", () => {
    expect(DEFAULT_FOCAL).toEqual({ x: 0.5, y: 0.5, zoom: 1 });
    expect(parseFocalJson(null)).toBeNull();
    expect(parseFocalJson("")).toBeNull();
  });
});
