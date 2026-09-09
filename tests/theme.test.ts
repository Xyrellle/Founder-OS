import { describe, expect, it } from "vitest";
import { parseTheme } from "../src/lib/theme";

describe("parseTheme", () => {
  it("returns light only for exact light", () => {
    expect(parseTheme("light")).toBe("light");
  });

  it("defaults to dark for everything else", () => {
    expect(parseTheme("dark")).toBe("dark");
    expect(parseTheme(null)).toBe("dark");
    expect(parseTheme(undefined)).toBe("dark");
    expect(parseTheme("")).toBe("dark");
    expect(parseTheme("Light")).toBe("dark");
    expect(parseTheme("system")).toBe("dark");
  });
});
