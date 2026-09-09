import { describe, expect, it } from "vitest";
import {
  escapeLikePattern,
  parseSearchParams,
  snippetAround,
} from "../src/lib/search";

describe("escapeLikePattern", () => {
  it("escapes percent, underscore, and backslash", () => {
    expect(escapeLikePattern("100%_done\\x")).toBe("100\\%\\_done\\\\x");
  });
});

describe("parseSearchParams", () => {
  it("rejects empty q", () => {
    const result = parseSearchParams(new URLSearchParams("q="));
    expect(result.ok).toBe(false);
    if (result.ok) return;
    expect(result.error).toMatch(/q/i);
  });

  it("rejects missing q", () => {
    const result = parseSearchParams(new URLSearchParams(""));
    expect(result.ok).toBe(false);
  });

  it("accepts q with default limit 25", () => {
    const result = parseSearchParams(new URLSearchParams("q=workers"));
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.q).toBe("workers");
    expect(result.data.limit).toBe(25);
  });

  it("caps limit at 50 and rejects invalid type", () => {
    const ok = parseSearchParams(new URLSearchParams("q=x&limit=50"));
    expect(ok.ok).toBe(true);
    if (ok.ok) expect(ok.data.limit).toBe(50);

    const over = parseSearchParams(new URLSearchParams("q=x&limit=99"));
    expect(over.ok).toBe(false);

    const badType = parseSearchParams(new URLSearchParams("q=x&type=robot"));
    expect(badType.ok).toBe(false);
  });

  it("accepts type and projectId filters", () => {
    const id = "11111111-1111-4111-8111-111111111111";
    const result = parseSearchParams(
      new URLSearchParams(`q=note&type=note&projectId=${id}`),
    );
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.data.type).toBe("note");
    expect(result.data.projectId).toBe(id);
  });
});

describe("snippetAround", () => {
  it("centers on the query match", () => {
    const text = "alpha beta gamma delta epsilon";
    const snip = snippetAround(text, "gamma", 5);
    expect(snip).toContain("gamma");
  });
});
