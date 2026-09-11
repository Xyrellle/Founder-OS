import { describe, expect, it } from "vitest";
import { parseBackgroundEffect } from "../src/lib/backgroundEffect";

describe("parseBackgroundEffect", () => {
  it("defaults to none", () => {
    expect(parseBackgroundEffect(null)).toBe("none");
    expect(parseBackgroundEffect("nope")).toBe("none");
  });
  it("accepts liquid-fluid", () => {
    expect(parseBackgroundEffect("liquid-fluid")).toBe("liquid-fluid");
  });
});
