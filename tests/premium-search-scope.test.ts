import { describe, expect, it } from "vitest";
import { parseSearchParams } from "../src/lib/search";

/** Mirrors PremiumSearchField scope → /search?type= mapping. */
function scopeToType(scope: string): string | undefined {
  if (
    scope === "project" ||
    scope === "task" ||
    scope === "note" ||
    scope === "prompt"
  ) {
    return scope;
  }
  return undefined;
}

describe("premium search scope ↔ /search architecture", () => {
  it("All leaves type unset", () => {
    expect(scopeToType("")).toBeUndefined();
    const r = parseSearchParams(new URLSearchParams("q=founder"));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.type).toBeUndefined();
  });

  it("Projects/Tasks/Notes/Prompts map to search type filters", () => {
    for (const scope of ["project", "task", "note", "prompt"] as const) {
      expect(scopeToType(scope)).toBe(scope);
      const r = parseSearchParams(
        new URLSearchParams(`q=x&type=${scope}`),
      );
      expect(r.ok).toBe(true);
      if (r.ok) expect(r.data.type).toBe(scope);
    }
  });
});
