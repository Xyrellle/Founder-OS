import { describe, expect, it } from "vitest";
import {
  buildBlankPromptExchangeJson,
  detectImportDuplicates,
  parsePromptExchangeJson,
  serializePromptBundle,
  serializePromptExchange,
  PROMPT_EXCHANGE_SCHEMA,
} from "../src/lib/promptExchange";
import {
  PROMPT_ENHANCE_MODES,
  buildPromptEnhanceMessage,
  buildPromptEnhanceV2Message,
  buildPromptGenerateMessage,
} from "../src/lib/prompts";
import {
  detectPromptVariables,
  resolvePromptVariables,
} from "../src/lib/promptVariables";
import { diffLines, isSelectiveMergeLowRisk } from "../src/lib/promptDiff";
import { analyzePromptQuality } from "../src/lib/promptQuality";
import {
  parseVariantsJson,
  resolveVariantBody,
  serializeVariantsJson,
} from "../src/lib/promptVariants";
import {
  FIELD_LIMITS,
  createPromptSchema,
  updatePromptSchema,
  createPromptCollectionSchema,
  bulkPromptsSchema,
} from "../src/lib/validation";
import { AI_ASSIST_MODES } from "../src/lib/ai";
import { parseAssistRequestBody } from "../worker/ai/projectAssist";
import type { PromptDTO } from "../src/lib/validation";

function samplePrompt(over: Partial<PromptDTO> = {}): PromptDTO {
  return {
    id: "11111111-1111-4111-8111-111111111111",
    title: "T",
    body: "B",
    target_ai: "Grok",
    category: "Writing",
    tags: ["a"],
    notes: "",
    pinned: true,
    archived: false,
    collection_id: null,
    use_count: 0,
    last_used_at: null,
    last_copied_at: null,
    variants: {},
    created_at: "2026-09-01T00:00:00.000Z",
    updated_at: "2026-09-01T00:00:00.000Z",
    deleted_at: null,
    trash_expires_at: null,
    ...over,
  };
}

describe("FIELD_LIMITS regression", () => {
  it("keeps currentState at 5000", () => {
    expect(FIELD_LIMITS.currentState).toBe(5000);
  });
});

describe("prompt schemas", () => {
  it("requires body and accepts catalogs + collection/variants", () => {
    const ok = createPromptSchema.safeParse({
      title: "Hello",
      body: "Do the thing",
      target_ai: "Claude",
      category: "Coding",
      tags: ["api", "API"],
      collection_id: null,
      variants: { ChatGPT: "Do the ChatGPT thing" },
    });
    expect(ok.success).toBe(true);
    if (ok.success) {
      expect(ok.data.tags).toEqual(["api"]);
      expect(ok.data.target_ai).toBe("Claude");
      expect(ok.data.variants.ChatGPT).toBe("Do the ChatGPT thing");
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

  it("updates pin/archive/collection", () => {
    expect(
      updatePromptSchema.safeParse({
        pinned: true,
        archived: false,
        collection_id: null,
      }).success,
    ).toBe(true);
  });

  it("validates collections and bulk", () => {
    expect(createPromptCollectionSchema.safeParse({ name: "Work" }).success).toBe(
      true,
    );
    expect(
      bulkPromptsSchema.safeParse({
        ids: ["a"],
        action: "archive",
      }).success,
    ).toBe(true);
  });
});

describe("prompt variables", () => {
  it("detects {{name}} deterministically", () => {
    const d = detectPromptVariables("Hello {{name}}, use {{name}} and {{topic}}");
    expect(d.names).toEqual(["name", "topic"]);
    expect(d.occurrences).toHaveLength(3);
  });

  it("resolves without mutating template semantics for missing", () => {
    const r = resolvePromptVariables("A {{x}} B {{y}}", { x: "1" });
    expect(r.text).toBe("A 1 B {{y}}");
    expect(r.missing).toEqual(["y"]);
    expect(r.filled).toEqual(["x"]);
  });
});

describe("prompt variants", () => {
  it("stores overlays without duplicating Generic", () => {
    const json = serializeVariantsJson({
      ChatGPT: "gpt body",
      Generic: "should drop" as unknown as string,
    } as never);
    const parsed = parseVariantsJson(json);
    expect(parsed.ChatGPT).toBe("gpt body");
    expect((parsed as { Generic?: string }).Generic).toBeUndefined();
    expect(resolveVariantBody("base", parsed, "ChatGPT")).toBe("gpt body");
    expect(resolveVariantBody("base", parsed, "Claude")).toBe("base");
  });
});

describe("prompt diff + quality", () => {
  it("marks added/removed/changed", () => {
    const lines = diffLines("a\nb\nc", "a\nx\nc");
    expect(lines.some((l) => l.op === "changed" || l.op === "removed")).toBe(
      true,
    );
    expect(isSelectiveMergeLowRisk(diffLines("a", "a\nb"))).toBe(true);
  });

  it("emits deterministic warnings not scores", () => {
    const w = analyzePromptQuality({
      body: "short",
      tags: [],
    });
    expect(w.every((x) => x.message && x.id)).toBe(true);
    expect(w.some((x) => /score/i.test(x.message))).toBe(false);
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
      expect(parsed.kind).toBe("single");
      expect(parsed.items[0]?.body).toBe("Write a haiku");
      expect(parsed.items[0]?.promptId).toBeNull();
    }
  });

  it("rejects wrong schema", () => {
    const bad = parsePromptExchangeJson(
      JSON.stringify({ schema: "founder-os-project/1", body: "x" }),
    );
    expect(bad.ok).toBe(false);
  });

  it("serialize keeps id", () => {
    const payload = serializePromptExchange(samplePrompt());
    expect(payload.schema).toBe(PROMPT_EXCHANGE_SCHEMA);
    expect(payload.promptId).toBe("11111111-1111-4111-8111-111111111111");
  });

  it("parses multi-prompt bundle with preview duplicate hints", () => {
    const bundle = serializePromptBundle([
      samplePrompt({ title: "One", body: "AAA" }),
      samplePrompt({
        id: "22222222-2222-4222-8222-222222222222",
        title: "Two",
        body: "BBB",
      }),
    ]);
    const parsed = parsePromptExchangeJson(JSON.stringify(bundle));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.kind).toBe("bundle");
      expect(parsed.items).toHaveLength(2);
    }
    const hints = detectImportDuplicates(
      parsed.ok ? parsed.items : [],
      [samplePrompt({ title: "One", body: "AAA" })],
    );
    expect(hints.some((h) => h.reason === "same_id" || h.reason === "same_title_body")).toBe(
      true,
    );
  });
});

describe("prompt enhancer + generator assist modes", () => {
  it("includes prompt_enhance and prompt_generate", () => {
    expect(AI_ASSIST_MODES).toContain("prompt_enhance");
    expect(AI_ASSIST_MODES).toContain("prompt_generate");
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

  it("builds enhancer v2 multi-mode contract", () => {
    const msg = buildPromptEnhanceV2Message({
      modes: ["clarity", "structure"],
      targetAi: "Claude",
      original: "Write docs",
      preserveExactWording: true,
      explainChanges: true,
    });
    expect(msg).toContain("ENHANCE MODES: clarity, structure");
    expect(msg).toContain("PRESERVE_EXACT_WORDING: yes");
    expect(msg).toContain("Never invent facts");
  });

  it("parses prompt_generate from goal", () => {
    const msg = buildPromptGenerateMessage({
      goal: "Summarize a PR",
      targetAi: "Grok",
      category: "Coding",
    });
    const parsed = parseAssistRequestBody({
      scope: "global",
      mode: "prompt_generate",
      message: msg,
      stream: false,
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.mode).toBe("prompt_generate");
      expect(parsed.message).toContain("GOAL:");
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
