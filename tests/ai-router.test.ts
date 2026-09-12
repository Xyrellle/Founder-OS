import { describe, expect, it, beforeEach } from "vitest";
import {
  ALLOW_PAID_AI,
  FREE_AI_MODELS,
  assertFreeModelId,
  lockedFreeModelList,
} from "../worker/ai/models";
import { buildLocalFallbackText } from "../worker/ai/localFallback";
import {
  listEligibleProviders,
  minimizeMessagesForExternal,
  routeAssist,
} from "../worker/ai/router";
import {
  __resetAssistRateLimitForTests,
  handleAssist,
} from "../worker/ai/projectAssist";
import { FOUNDER_OS_AI_MODEL } from "../src/lib/ai";
import type { ProjectDTO } from "../src/lib/validation";

const baseProject: ProjectDTO = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "PANDA CORE",
  objective: "Ship the OS",
  short_description: "Private founder OS",
  lifecycle_state: "ACTIVE",
  priority: "HIGH",
  current_state: "Building resilient router",
  blocker: "None",
  needs_attention: true,
  next_action: "Deploy free router",
  category: null,
  created_at: "2026-09-01T00:00:00.000Z",
  updated_at: "2026-09-10T00:00:00.000Z",
  paused_at: null,
  closed_at: null,
  icon_object_key: null,
  pinned: false,
  cover_object_key: null,
};

function projectRow() {
  return {
    id: baseProject.id,
    name: baseProject.name,
    objective: baseProject.objective,
    short_description: baseProject.short_description,
    lifecycle_state: baseProject.lifecycle_state,
    priority: baseProject.priority,
    current_state: baseProject.current_state,
    blocker: baseProject.blocker,
    needs_attention: 1,
    next_action: baseProject.next_action,
    category: null,
    created_at: baseProject.created_at,
    updated_at: baseProject.updated_at,
    paused_at: null,
    closed_at: null,
    icon_object_key: null,
    pinned: false,
    cover_object_key: null,
  };
}

function mockDb(project?: ReturnType<typeof projectRow> | null) {
  return {
    prepare(sql: string) {
      const isWrite = /^\s*(INSERT|UPDATE|DELETE|REPLACE)/i.test(sql);
      const exec = {
        async first() {
          if (isWrite) throw new Error("unexpected write");
          if (/FROM projects/i.test(sql)) return project === undefined ? projectRow() : project;
          return null;
        },
        async all() {
          if (isWrite) throw new Error("unexpected write");
          return { results: [] };
        },
        async run() {
          throw new Error("unexpected write");
        },
      };
      return {
        ...exec,
        bind() {
          return exec;
        },
      };
    },
  };
}

describe("free-only model lock", () => {
  it("keeps ALLOW_PAID_AI false and locks verified free models", () => {
    expect(ALLOW_PAID_AI).toBe(false);
    expect(FREE_AI_MODELS.cloudflarePrimary).toBe(FOUNDER_OS_AI_MODEL);
    expect(FREE_AI_MODELS.cloudflarePrimary).toBe("@cf/zai-org/glm-4.7-flash");
    expect(FREE_AI_MODELS.cloudflareSecondary).toBe(
      "@cf/google/gemma-4-26b-a4b-it",
    );
    expect(FREE_AI_MODELS.groq).toBe("openai/gpt-oss-20b");
    expect(FREE_AI_MODELS.openrouter).toBe("openrouter/free");
    expect(() => lockedFreeModelList()).not.toThrow();
  });

  it("blocks paid CF / non-free OpenRouter ids", () => {
    expect(() => assertFreeModelId("@cf/moonshotai/kimi-k2.5")).toThrow();
    expect(() => assertFreeModelId("openrouter/openai/gpt-4o")).toThrow();
    expect(() => assertFreeModelId("openrouter/free")).not.toThrow();
  });
});

describe("routeAssist sequential free router", () => {
  it("CF success — no fallback to Groq/OpenRouter", async () => {
    let groqHit = false;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async () => {
      groqHit = true;
      throw new Error("external should not run");
    }) as typeof fetch;

    try {
      const env = {
        AI: {
          async run(model: string, input: { stream?: boolean }) {
            expect(model).toBe(FREE_AI_MODELS.cloudflarePrimary);
            if (input.stream) {
              const enc = new TextEncoder();
              return new ReadableStream({
                start(c) {
                  c.enqueue(
                    enc.encode(
                      `data: ${JSON.stringify({ response: "Primary OK" })}\n\n`,
                    ),
                  );
                  c.enqueue(enc.encode("data: [DONE]\n\n"));
                  c.close();
                },
              });
            }
            return { response: "Primary OK" };
          },
        },
        GROQ_API_KEY: "should-not-be-used",
        OPENROUTER_API_KEY: "should-not-be-used",
        DB: {} as D1Database,
        MEDIA_BUCKET: {} as R2Bucket,
      } as unknown as Env;

      const routed = await routeAssist({
        env,
        messages: [{ role: "user", content: "hi" }],
        dataBlock: "DATA",
        mode: "summary",
        scope: "global",
        stream: true,
        history: [],
        globalProjects: [],
      });
      expect(routed.provider).toBe("cloudflare");
      expect(routed.fallbackLabel).toBeUndefined();
      expect(groqHit).toBe(false);
      const text = await readStreamText(routed.stream);
      expect(text).toContain("Primary OK");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("CF primary fail → secondary", async () => {
    const models: string[] = [];
    const env = {
      AI: {
        async run(model: string, input: { stream?: boolean }) {
          models.push(model);
          if (model === FREE_AI_MODELS.cloudflarePrimary) {
            throw new Error("503 capacity");
          }
          expect(model).toBe(FREE_AI_MODELS.cloudflareSecondary);
          if (input.stream) {
            const enc = new TextEncoder();
            return new ReadableStream({
              start(c) {
                c.enqueue(
                  enc.encode(
                    `data: ${JSON.stringify({ response: "Secondary OK" })}\n\n`,
                  ),
                );
                c.enqueue(enc.encode("data: [DONE]\n\n"));
                c.close();
              },
            });
          }
          return { response: "Secondary OK" };
        },
      },
      DB: {} as D1Database,
      MEDIA_BUCKET: {} as R2Bucket,
    } as unknown as Env;

    const routed = await routeAssist({
      env,
      messages: [{ role: "user", content: "hi" }],
      dataBlock: "DATA",
      mode: "next",
      scope: "global",
      stream: true,
      history: [],
      globalProjects: [],
    });
    expect(models).toEqual([
      FREE_AI_MODELS.cloudflarePrimary,
      FREE_AI_MODELS.cloudflareSecondary,
    ]);
    expect(routed.provider).toBe("cloudflare-secondary");
    expect(routed.fallbackLabel).toMatch(/Cloudflare/i);
  });

  it("FORCE_SKIP_CF skips both CF models and streams Groq", async () => {
    let cfHit = false;
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      expect(url).toContain("api.groq.com");
      const enc = new TextEncoder();
      const body = new ReadableStream({
        start(c) {
          c.enqueue(
            enc.encode(
              `data: ${JSON.stringify({ choices: [{ delta: { content: "GROQ_OK" } }] })}\n\n`,
            ),
          );
          c.enqueue(enc.encode("data: [DONE]\n\n"));
          c.close();
        },
      });
      return new Response(body, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      });
    }) as typeof fetch;

    try {
      const env = {
        FOUNDER_OS_AI_FORCE_SKIP_CF: "1",
        AI: {
          async run() {
            cfHit = true;
            throw new Error("CF should be skipped");
          },
        },
        GROQ_API_KEY: "test-groq-key",
        DB: {} as D1Database,
        MEDIA_BUCKET: {} as R2Bucket,
      } as unknown as Env;

      expect(listEligibleProviders(env)).toEqual(["groq", "local"]);

      const routed = await routeAssist({
        env,
        messages: [
          { role: "system", content: "probe" },
          { role: "user", content: "Reply with exactly: GROQ_OK" },
        ],
        dataBlock: "",
        mode: "summary",
        scope: "global",
        stream: true,
        history: [],
        globalProjects: [],
      });
      expect(cfHit).toBe(false);
      expect(routed.provider).toBe("groq");
      expect(routed.fallbackLabel).toMatch(/Groq/i);
      const text = await readStreamText(routed.stream);
      expect(text).toContain("GROQ_OK");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("CF 503 capacity → next free provider (Groq)", async () => {
    const models: string[] = [];
    const originalFetch = globalThis.fetch;
    globalThis.fetch = (async (input: RequestInfo | URL) => {
      const url = String(input);
      expect(url).toContain("api.groq.com");
      const enc = new TextEncoder();
      const body = new ReadableStream({
        start(c) {
          c.enqueue(
            enc.encode(
              `data: ${JSON.stringify({ choices: [{ delta: { content: "GROQ_AFTER_503" } }] })}\n\n`,
            ),
          );
          c.enqueue(enc.encode("data: [DONE]\n\n"));
          c.close();
        },
      });
      return new Response(body, {
        status: 200,
        headers: { "Content-Type": "text/event-stream" },
      });
    }) as typeof fetch;

    try {
      const env = {
        AI: {
          async run(model: string) {
            models.push(model);
            throw new Error("503 Service Unavailable");
          },
        },
        GROQ_API_KEY: "test-groq-key",
        DB: {} as D1Database,
        MEDIA_BUCKET: {} as R2Bucket,
      } as unknown as Env;

      const routed = await routeAssist({
        env,
        messages: [{ role: "user", content: "hi" }],
        dataBlock: "DATA",
        mode: "ask",
        scope: "global",
        stream: true,
        history: [],
        globalProjects: [],
      });
      expect(models.length).toBe(2);
      expect(routed.provider).toBe("groq");
      const textOut = await readStreamText(routed.stream);
      expect(textOut).toContain("GROQ_AFTER_503");
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  it("all remote fail → local deterministic", async () => {
    const env = {
      AI: {
        async run() {
          throw new Error("429 neuron quota exceeded daily");
        },
      },
      // missing groq/openrouter keys → skipped
      DB: {} as D1Database,
      MEDIA_BUCKET: {} as R2Bucket,
    } as unknown as Env;

    const routed = await routeAssist({
      env,
      messages: [{ role: "user", content: "hi" }],
      dataBlock: "DATA",
      mode: "next",
      scope: "global",
      stream: false,
      history: [],
      globalProjects: [
        {
          id: baseProject.id,
          name: "PANDA CORE",
          lifecycle_state: "ACTIVE",
          priority: "HIGH",
          current_state: "Routing",
          next_action: "Ship router",
          blocker: "",
          needs_attention: true,
          open_task_count: 2,
          updated_at: baseProject.updated_at,
        },
      ],
    });
    expect(routed.provider).toBe("local");
    expect(routed.fallbackLabel).toMatch(/saved Founder OS data/i);
    const text = await readStreamText(routed.stream);
    expect(text).toContain("PANDA CORE");
    expect(text).toContain("Ship router");
  });

  it("missing keys are skipped; local still works", () => {
    const env = {
      AI: {} as Ai,
      DB: {} as D1Database,
      MEDIA_BUCKET: {} as R2Bucket,
    } as unknown as Env;
    expect(listEligibleProviders(env)).toEqual([
      "cloudflare",
      "cloudflare-secondary",
      "local",
    ]);

    const withKeys = {
      ...env,
      GROQ_API_KEY: "g",
      OPENROUTER_API_KEY: "o",
    } as Env;
    expect(listEligibleProviders(withKeys)).toContain("groq");
    expect(listEligibleProviders(withKeys)).toContain("openrouter");
  });

  it("minimizes external context", () => {
    const big = "x".repeat(20_000);
    const out = minimizeMessagesForExternal([
      { role: "system", content: "sys ".repeat(2000) },
      { role: "user", content: big },
    ]);
    expect(out[1]!.content.length).toBeLessThan(big.length);
    expect(out[1]!.content).toContain("truncated for external");
  });
});

describe("local fallback uses canonical data", () => {
  it("project summary / next from real fields", () => {
    const text = buildLocalFallbackText({
      scope: "project",
      mode: "summary",
      project: {
        project: baseProject,
        openTasks: [
          {
            id: "t1",
            project_id: baseProject.id,
            title: "Wire router tests",
            status: "OPEN",
            position: 0,
            created_at: baseProject.created_at,
            completed_at: null,
          },
        ],
        doneTasks: [],
        notes: [],
        updates: [],
        latestCheckpoint: null,
      },
    });
    expect(text).toContain("**Status:**");
    expect(text).toContain("PANDA CORE");
    expect(text).toContain("Deploy free router");
    expect(text).not.toMatch(/as an AI language model/i);
  });
});

describe("handleAssist — router integration", () => {
  beforeEach(() => {
    __resetAssistRateLimitForTests();
  });

  it("CF success path still uses primary model", async () => {
    let model = "";
    const env = {
      DB: mockDb(),
      MEDIA_BUCKET: {} as R2Bucket,
      AI: {
        async run(m: string) {
          model = m;
          return { response: "All good from CF" };
        },
      },
    } as unknown as Env;

    const res = await handleAssist(
      new Request("http://localhost/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope: "project",
          projectId: baseProject.id,
          mode: "summary",
        }),
      }),
      env,
    );
    expect(res.status).toBe(200);
    expect(model).toBe(FOUNDER_OS_AI_MODEL);
    const body = (await res.json()) as {
      text: string;
      provider?: string;
      unavailable?: boolean;
    };
    expect(body.text).toContain("All good");
    expect(body.provider).toBe("cloudflare");
    expect(body.unavailable).toBeFalsy();
  });

  it("remote failures land on local without UNAVAILABLE 503", async () => {
    const env = {
      DB: mockDb(),
      MEDIA_BUCKET: {} as R2Bucket,
      AI: {
        async run() {
          throw new Error("429 neurons exhausted");
        },
      },
    } as unknown as Env;

    const res = await handleAssist(
      new Request("http://localhost/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          scope: "project",
          projectId: baseProject.id,
          mode: "next",
        }),
      }),
      env,
    );
    expect(res.status).toBe(200);
    expect(res.headers.get("x-ai-provider")).toBe("local");
    const body = (await res.json()) as {
      text: string;
      provider?: string;
      fallbackLabel?: string;
      unavailable?: boolean;
    };
    expect(body.provider).toBe("local");
    expect(body.unavailable).toBeFalsy();
    expect(body.fallbackLabel).toMatch(/saved Founder OS data/i);
    expect(body.text).toContain("Deploy free router");
  });
});

async function readStreamText(
  stream: ReadableStream<Uint8Array>,
): Promise<string> {
  const reader = stream.getReader();
  const decoder = new TextDecoder();
  let buffer = "";
  let full = "";
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });
    const parts = buffer.split("\n");
    buffer = parts.pop() ?? "";
    for (const raw of parts) {
      const line = raw.replace(/\r$/, "");
      if (!line.startsWith("data:")) continue;
      const payload = line.slice(5).trim();
      if (!payload || payload === "[DONE]") continue;
      try {
        const parsed: unknown = JSON.parse(payload);
        if (
          parsed &&
          typeof parsed === "object" &&
          typeof (parsed as { response?: unknown }).response === "string"
        ) {
          full += (parsed as { response: string }).response;
        }
      } catch {
        full += payload;
      }
    }
  }
  return full;
}
