import { describe, expect, it } from "vitest";
import {
  MOUSE_TRAIL_EFFECT_ORDER,
  parseMouseTrailColorMode,
  parseMouseTrailEffect,
  parseMouseTrailPreference,
  parseMouseTrailPreset,
  resolveMouseTrailHex,
} from "../src/lib/mouseTrail";

describe("parseMouseTrailPreference", () => {
  it("returns on only for exact on", () => {
    expect(parseMouseTrailPreference("on")).toBe("on");
  });

  it("defaults to off for everything else", () => {
    expect(parseMouseTrailPreference("off")).toBe("off");
    expect(parseMouseTrailPreference(null)).toBe("off");
    expect(parseMouseTrailPreference(undefined)).toBe("off");
    expect(parseMouseTrailPreference("")).toBe("off");
    expect(parseMouseTrailPreference("On")).toBe("off");
    expect(parseMouseTrailPreference("true")).toBe("off");
    expect(parseMouseTrailPreference("1")).toBe("off");
  });
});

describe("mouse trail color prefs", () => {
  it("parses color mode and preset (emerald migrates to cyan)", () => {
    expect(parseMouseTrailColorMode("preset")).toBe("preset");
    expect(parseMouseTrailColorMode("nope")).toBe("default");
    expect(parseMouseTrailPreset("cyan")).toBe("cyan");
    expect(parseMouseTrailPreset("emerald")).toBe("cyan");
    expect(parseMouseTrailPreset("nope")).toBe("cyan");
  });

  it("parses new effect styles; Cursor removed → Comet; legacy soft/glow/spark", () => {
    expect(MOUSE_TRAIL_EFFECT_ORDER).toEqual([
      "default",
      "liquid",
      "comet",
      "ribbon",
      "constellation",
      "bubbles",
      "scribble",
      "firework",
    ]);
    expect(parseMouseTrailEffect("liquid")).toBe("liquid");
    expect(parseMouseTrailEffect("comet")).toBe("comet");
    expect(parseMouseTrailEffect("ribbon")).toBe("ribbon");
    expect(parseMouseTrailEffect("constellation")).toBe("constellation");
    expect(parseMouseTrailEffect("bubbles")).toBe("bubbles");
    expect(parseMouseTrailEffect("firework")).toBe("firework");
    expect(parseMouseTrailEffect("scribble")).toBe("scribble");
    expect(parseMouseTrailEffect("default")).toBe("default");
    expect(parseMouseTrailEffect("cursor")).toBe("comet");
    expect(parseMouseTrailEffect("soft")).toBe("default");
    expect(parseMouseTrailEffect("glow")).toBe("liquid");
    expect(parseMouseTrailEffect("spark")).toBe("firework");
    expect(parseMouseTrailEffect("dots")).toBe("constellation");
    expect(parseMouseTrailEffect("nope")).toBe("default");
  });

  it("resolves hex; default returns null for theme CSS", () => {
    expect(
      resolveMouseTrailHex({
        mode: "default",
        preset: "cyan",
        custom: "#ffffff",
      }),
    ).toBeNull();
    expect(
      resolveMouseTrailHex({
        mode: "preset",
        preset: "pink",
        custom: "#ffffff",
      }),
    ).toBe("#f472b6");
    expect(
      resolveMouseTrailHex({
        mode: "custom",
        preset: "cyan",
        custom: "#abcdef",
      }),
    ).toBe("#abcdef");
  });
});
