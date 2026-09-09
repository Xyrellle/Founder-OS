import { describe, expect, it } from "vitest";
import { parseMouseTrailPreference } from "../src/lib/mouseTrail";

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
