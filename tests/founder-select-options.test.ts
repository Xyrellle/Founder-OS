import { describe, expect, it } from "vitest";
import { THEME_PRESET_ORDER, THEME_PRESETS } from "../src/lib/theme";
import { MOUSE_TRAIL_EFFECT_ORDER, MOUSE_TRAIL_EFFECTS } from "../src/lib/mouseTrail";

/** Mirror of FounderSelect option shaping used by AppearanceSettings. */
function toSelectOptions<T extends string>(
  order: readonly T[],
  meta: Record<T, { label: string; description?: string }>,
) {
  return order.map((id) => ({
    value: id,
    label: meta[id].label,
    subtitle: meta[id].description,
  }));
}

describe("FounderSelect option catalogs", () => {
  it("Theme Preset dropdown includes Matrix with four labeled options", () => {
    const options = toSelectOptions(THEME_PRESET_ORDER, THEME_PRESETS);
    expect(options.map((o) => o.value)).toEqual([
      "founder-dark",
      "founder-soft-light",
      "liquid-fluid",
      "matrix",
    ]);
    expect(options.every((o) => o.label && o.subtitle)).toBe(true);
    expect(THEME_PRESETS.matrix.label).toBe("Matrix");
  });

  it("Trail effect dropdown exposes eight engines", () => {
    const options = toSelectOptions(
      MOUSE_TRAIL_EFFECT_ORDER,
      MOUSE_TRAIL_EFFECTS,
    );
    expect(options).toHaveLength(8);
    expect(options.map((o) => o.value)).not.toContain("cursor");
    expect(options.map((o) => o.label).join("|")).not.toMatch(/emerald/i);
  });
});
