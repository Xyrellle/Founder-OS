import { describe, expect, it } from "vitest";
import {
  buildBlankPromptExchangeJson,
  parsePromptExchangeJson,
  serializePromptExchange,
  PROMPT_EXCHANGE_SCHEMA,
} from "../src/lib/promptExchange";
import {
  PROMPT_ENHANCE_MODES,
  buildPromptEnhanceMessage,
} from "../src/lib/prompts";
import {
  FIELD_LIMITS,
  createPromptSchema,
  updatePromptSchema,
} from "../src/lib/validation";
import { AI_ASSIST_MODES } from "../src/lib/ai";
import { parseAssistRequestBody } from "../worker/ai/projectAssist";

describe("FIELD_LIMITS regression", () => {
  it("keeps currentState at 5000", () => {
    expect(FIELD_LIMITS.currentState).toBe(5000);
  });
});

describe("prompt schemas", () => {
  it("requires body and accepts catalogs", () => {
    const ok = createPromptSchema.safeParse({
      title: "Hello",
      body: "Do the thing",
      target_ai: "Claude",
      category: "Coding",
      tags: ["api", "API"],
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.tags).toEqual(["api"]);
      expect(ok.data.target_ai).toBe("Claude");
    }
  });

  it("rejects overlong body without silent truncate", () => {
    const bad = createPromptSchema.safeParse({
      body: "x".repeat(FIELD_LIMITS.promptBody + 1),
    });
    expect(bad.success).toBe(false);
  });

  it("rejects overlong tag", () => {
    const bad = createPromptSchema.safeParse({
      body: "ok",
      tags: ["x".repeat(FIELD_LIMITS.promptTag + 1)],
    });
    expect(bad.success).toBe(false);
  });

  it("updates pin/archive", () => {
    expect(
      updatePromptSchema.safeParse({ pinned: true, archived: false }).success,
    ).toBe(true);
  });
});

describe("prompt exchange", () => {
  it("round-trips blank template schema", () => {
    const blank = buildBlankPromptExchangeJson();
    expect(blank.schema).toBe(PROMPT_EXCHANGE_SCHEMA);
    expect(blank.promptId).toBeNull();
    const parsed = parsePromptExchangeJson(
      JSON.stringify({ ...blank, body: "Write a haiku" }),
    );
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.payload.body).toBe("Write a haiku");
      expect(parsed.payload.promptId).toBeNull();
    }
  });

  it("rejects wrong schema", () => {
    const bad = parsePromptExchangeJson(
      JSON.stringify({ schema: "founder-os-project/1", body: "x" }),
    );
    expect(bad.ok).toBe(false);
  });

  it("serialize keeps id", () => {
    const payload = serializePromptExchange({
      id: "11111111-1111-4111-8111-111111111111",
      title: "T",
      body: "B",
      target_ai: "Grok",
      category: "Writing",
      tags: ["a"],
      notes: "",
      pinned: true,
      archived: false,
      created_at: "2026-09-01T00:00:00.000Z",
      updated_at: "2026-09-01T00:00:00.000Z",
      deleted_at: null,
      trash_expires_at: null,
    });
    expect(payload.schema).toBe(PROMPT_EXCHANGE_SCHEMA);
    expect(payload.promptId).toBe("11111111-1111-4111-8111-111111111111");
  });
});

describe("prompt enhancer assist mode", () => {
  it("includes prompt_enhance in modes", () => {
    expect(AI_ASSIST_MODES).toContain("prompt_enhance");
    expect(PROMPT_ENHANCE_MODES.length).toBeGreaterThan(5);
  });

  it("parses prompt_enhance without project data requirement", () => {
    const msg = buildPromptEnhanceMessage({
      mode: "clarity",
      targetAi: "ChatGPT",
      original: "Explain recursion simply",
    });
    const parsed = parseAssistRequestBody({
      scope: "global",
      mode: "prompt_enhance",
      message: msg,
      stream: false,
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.mode).toBe("prompt_enhance");
      expect(parsed.message).toContain("ORIGINAL PROMPT:");
    }
  });

  it("rejects oversized enhance message", () => {
    const parsed = parseAssistRequestBody({
      scope: "global",
      mode: "prompt_enhance",
      message: "x".repeat(12001),
    });
    expect(parsed.ok).toBe(false);
  });
});
