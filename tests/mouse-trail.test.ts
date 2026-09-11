import { describe, expect, it } from "vitest";
import {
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

  it("parses effect styles", () => {
    expect(parseMouseTrailEffect("glow")).toBe("glow");
    expect(parseMouseTrailEffect("ribbon")).toBe("ribbon");
    expect(parseMouseTrailEffect("nope")).toBe("soft");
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
