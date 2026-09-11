import { describe, expect, it } from "vitest";
import {
  accentVarsFromHex,
  normalizeHex,
  parseAccentMode,
} from "../src/lib/appearance";

describe("normalizeHex", () => {
  it("accepts #rgb and #rrggbb", () => {
    expect(normalizeHex("#34d399")).toBe("#34d399");
    expect(normalizeHex("34d399")).toBe("#34d399");
    expect(normalizeHex("#abc")).toBe("#aabbcc");
    expect(normalizeHex("nope")).toBeNull();
  });
});

describe("parseAccentMode", () => {
  it("parses known modes", () => {
    expect(parseAccentMode("auto")).toBe("auto");
    expect(parseAccentMode("custom")).toBe("custom");
    expect(parseAccentMode("default")).toBe("default");
    expect(parseAccentMode("weird")).toBe("default");
  });
});

describe("accentVarsFromHex", () => {
  it("sets accent, border, edge, and sidebar neon tokens", () => {
    const vars = accentVarsFromHex("#60a5fa");
    expect(vars["--accent"]).toBe("#60a5fa");
    expect(vars["--accent-border"]).toMatch(/^rgba\(/);
    expect(vars["--accent-border-hover"]).toMatch(/^rgba\(/);
    expect(vars["--edge-emerald"]).toMatch(/^rgba\(/);
    expect(vars["--sidebar-neon-bright"]).toMatch(/^#/);
    expect(vars["--sidebar-neon-glow"]).toMatch(/^rgba\(/);
    expect(vars["--border"]).toMatch(/^rgba\(/);
  });
});
