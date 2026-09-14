import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  compareSearchResults,
  highlightSegments,
  parseSearchParams,
  scoreSearchMatch,
  type SearchResultDTO,
} from "../src/lib/search";

/** Mirrors PremiumSearchField scope → /search?type= mapping (Batch 3 + Prompts). */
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

describe("Global Search scopes + ranking (Batch 3F)", () => {
  it("Prompts scope maps to type=prompt", () => {
    expect(scopeToType("prompt")).toBe("prompt");
    const r = parseSearchParams(new URLSearchParams("q=github&type=prompt"));
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.data.type).toBe("prompt");
  });

  it("ranks exact title above body/tags", () => {
    const q = "github";
    const exact = scoreSearchMatch({ query: q, title: "github", body: "x" });
    const strong = scoreSearchMatch({
      query: q,
      title: "github implementation",
      body: "x",
    });
    const tags = scoreSearchMatch({
      query: q,
      title: "Other",
      tags: ["github"],
    });
    const body = scoreSearchMatch({
      query: q,
      title: "Other",
      body: "uses github api",
    });
    expect(exact.score).toBeGreaterThan(strong.score);
    expect(strong.score).toBeGreaterThan(tags.score);
    expect(tags.score).toBeGreaterThan(body.score);
    expect(exact.matchField).toBe("title");
  });

  it("sorts results by score descending", () => {
    const items: SearchResultDTO[] = [
      {
        type: "prompt",
        projectId: "",
        projectName: "Prompt Lab",
        title: "a",
        snippet: "",
        href: "/prompt-lab",
        score: 30,
      },
      {
        type: "prompt",
        projectId: "",
        projectName: "Prompt Lab",
        title: "b",
        snippet: "",
        href: "/prompt-lab",
        score: 100,
      },
    ];
    items.sort(compareSearchResults);
    expect(items[0]!.score).toBe(100);
  });

  it("highlightSegments marks query hits", () => {
    const segs = highlightSegments("Find GitHub prompts", "GitHub");
    expect(segs.some((s) => s.hit && s.text.toLowerCase() === "github")).toBe(
      true,
    );
  });
});

describe("Command Palette Prompt Lab entries (Batch 3G)", () => {
  it("includes Open Prompt Lab, New/Enhance/Generate/Search Prompts", () => {
    const src = readFileSync(
      resolve(__dirname, "../src/components/CommandPalette.tsx"),
      "utf8",
    );
    for (const id of [
      "prompt-lab",
      "new-prompt",
      "enhance-prompt",
      "generate-prompt",
      "search-prompts",
    ]) {
      expect(src).toContain(`id: "${id}"`);
    }
    expect(src).toContain('label: "Open Prompt Lab"');
    expect(src).toContain('label: "New Prompt"');
    expect(src).toContain('label: "Enhance Prompt"');
    expect(src).toContain('label: "Generate Prompt"');
    expect(src).toContain('label: "Search Prompts"');
  });
});
