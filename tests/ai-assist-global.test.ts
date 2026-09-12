import { describe, expect, it, beforeEach } from "vitest";
import {
  FOUNDER_OS_AI_MODEL,
  parseAiAssistPreference,
  projectIdFromPathname,
} from "../src/lib/ai";
import {
  __resetAssistRateLimitForTests,
  buildGlobalAssistContext,
  buildProjectAssistContext,
  MODE_CONTEXT_PROFILES,
  parseAssistRequestBody,
  handleAssist,
} from "../worker/ai/projectAssist";
import type { ProjectDTO } from "../src/lib/validation";

const baseProject: ProjectDTO = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "PANDA CORE",
  objective: "Ship the OS",
  short_description: "Private founder OS",
  lifecycle_state: "ACTIVE",
  priority: "HIGH",
  current_state: "Building AI assist",
  blocker: "",
  needs_attention: false,
  next_action: "Wire Workers AI binding",
  category: null,
  created_at: "2026-09-01T00:00:00.000Z",
  updated_at: "2026-09-10T00:00:00.000Z",
  paused_at: null,
  closed_at: null,
  icon_object_key: null,
  pinned: false,
  cover_object_key: null,
};

describe("route context selection", () => {
  it("extracts /projects/:id and ignores /projects/new", () => {
    expect(projectIdFromPathname("/projects/abc-123")).toBe("abc-123");
    expect(projectIdFromPathname("/projects/abc-123/")).toBe("abc-123");
    expect(projectIdFromPathname("/projects/new")).toBeNull();
    expect(projectIdFromPathname("/projects")).toBeNull();
    expect(projectIdFromPathname("/")).toBeNull();
    expect(projectIdFromPathname("/settings")).toBeNull();
  });
});

describe("AI-off preference hides both entry points", () => {
  it("only exact off disables", () => {
    expect(parseAiAssistPreference("off")).toBe("off");
    expect(parseAiAssistPreference("on")).toBe("on");
    // Topbar + Project entry both gate on aiPref === "on"
    const showGlobal = parseAiAssistPreference("off") === "on";
    const showProject = parseAiAssistPreference("off") === "on";
    expect(showGlobal).toBe(false);
    expect(showProject).toBe(false);
  });
});

describe("global context builder", () => {
  it("builds lightweight index without note bodies", () => {
    const text = buildGlobalAssistContext([
      {
        id: baseProject.id,
        name: "PANDA CORE",
        lifecycle_state: "ACTIVE",
        priority: "HIGH",
        current_state: "Shipping global AI",
        next_action: "Deploy",
        blocker: "Access gate for live checks",
        needs_attention: true,
        open_task_count: 3,
        updated_at: baseProject.updated_at,
      },
      {
        id: "22222222-2222-4222-8222-222222222222",
        name: "Side Quest",
        lifecycle_state: "PAUSED",
        priority: "LOW",
        current_state: "Waiting",
        next_action: "Resume later",
        blocker: "Time",
        needs_attention: false,
        open_task_count: 0,
        updated_at: baseProject.updated_at,
      },
    ]);
    expect(text).toContain("=== GLOBAL PROJECT INDEX");
    expect(text).toContain("PANDA CORE");
    expect(text).toContain("open_tasks: 3");
    expect(text).toContain("status: PAUSED");
    expect(text).not.toContain("note body");
    expect(text).not.toContain("=== PROJECT DATA");
  });
});

describe("mode-specific context reduction", () => {
  it("next mode omits done tasks and keeps fewer notes than tasks mode", () => {
    expect(MODE_CONTEXT_PROFILES.next.doneTasks).toBe(0);
    expect(MODE_CONTEXT_PROFILES.next.notes).toBeLessThan(
      MODE_CONTEXT_PROFILES.tasks.notes,
    );
    expect(MODE_CONTEXT_PROFILES.summary.notes).toBeLessThan(10);
    expect(MODE_CONTEXT_PROFILES.summary.updates).toBeLessThan(12);

    const notes = Array.from({ length: 10 }, (_, i) => ({
      id: `n-${i}`,
      project_id: baseProject.id,
      title: `Note ${i}`,
      body: `SECRET_BODY_${i}_SHOULD_TRUNCATE_OR_LIMIT`,
      kind: "NOTE" as const,
      created_at: "2026-09-01T00:00:00.000Z",
      updated_at: "2026-09-01T00:00:00.000Z",
    }));

    const nextCtx = buildProjectAssistContext({
      project: baseProject,
      openTasks: [],
      doneTasks: [
        {
          id: "d1",
          project_id: baseProject.id,
          title: "Done should be omitted in next",
          status: "DONE",
          position: 0,
          created_at: "2026-09-01T00:00:00.000Z",
          completed_at: "2026-09-02T00:00:00.000Z",
        },
      ],
      notes,
      updates: [],
      latestCheckpoint: null,
      mode: "next",
    });
    expect(nextCtx).not.toContain("recently done tasks");
    expect(nextCtx).not.toContain("Done should be omitted");
    expect(nextCtx).toContain("Note 0");
    expect(nextCtx).not.toContain("Note 9");
  });
});

describe("parseAssistRequestBody — global + stream", () => {
  it("accepts global scope without projectId", () => {
    const parsed = parseAssistRequestBody({
      scope: "global",
      mode: "summary",
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.scope).toBe("global");
      expect(parsed.stream).toBe(false);
    }
  });

  it("rejects global tasks without projectId", () => {
    const parsed = parseAssistRequestBody({
      scope: "global",
      mode: "tasks",
    });
    expect(parsed.ok).toBe(false);
  });

  it("accepts stream flag", () => {
    const parsed = parseAssistRequestBody({
      scope: "project",
      projectId: baseProject.id,
      mode: "next",
      stream: true,
    });
    expect(parsed.ok).toBe(true);
    if (parsed.ok) expect(parsed.stream).toBe(true);
  });

  it("pageContext reaches parse for model grounding", () => {
    const parsed = parseAssistRequestBody({
      scope: "global",
      mode: "ask",
      message: "Where am I?",
      surface: "jarvis",
      pageContext: {
        route: "/projects/p1",
        area: "project",
        projectId: "p1",
        projectName: "Founder OS",
        section: "Tasks",
      },
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.surface).toBe("jarvis");
    expect(parsed.pageContext?.area).toBe("project");
    expect(parsed.pageContext?.section).toBe("Tasks");
  });
});

describe("handleAssist — global read-only", () => {
  beforeEach(() => {
    __resetAssistRateLimitForTests();
  });

  it("loads global index without writes and uses free model", async () => {
    let writes = 0;
    let aiModel = "";
    const env = {
      DB: {
        prepare(sql: string) {
          const isWrite = /^\s*(INSERT|UPDATE|DELETE|REPLACE)/i.test(sql);
          const exec = {
            async first() {
              if (isWrite) {
                writes += 1;
                throw new Error("unexpected write");
              }
              return null;
            },
            async all() {
              if (isWrite) {
                writes += 1;
                throw new Error("unexpected write");
              }
              return { results: [] };
            },
            async run() {
              writes += 1;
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
      },
      MEDIA_BUCKET: {} as R2Bucket,
      AI: {
        async run(model: string) {
          aiModel = model;
          return { response: "Work on PANDA next." };
        },
      },
    } as unknown as Env;

    const res = await handleAssist(
      new Request("http://localhost/api/ai/assist", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ scope: "global", mode: "next" }),
      }),
      env,
    );
    expect(res.status).toBe(200);
    expect(writes).toBe(0);
    expect(aiModel).toBe(FOUNDER_OS_AI_MODEL);
    const body = (await res.json()) as { text: string; scope?: string };
    expect(body.text).toContain("PANDA");
    expect(body.scope).toBe("global");
  });
});

describe("conversational history bound", () => {
  it("accepts history turns and keeps newest within limit", async () => {
    const { boundAssistHistory, AI_ASSIST_HISTORY_LIMIT } = await import(
      "../src/lib/ai"
    );
    const many = Array.from({ length: 20 }, (_, i) => ({
      role: (i % 2 === 0 ? "user" : "assistant") as "user" | "assistant",
      content: `turn-${i} ${"x".repeat(20)}`,
    }));
    const bound = boundAssistHistory(many);
    expect(bound.length).toBeLessThanOrEqual(AI_ASSIST_HISTORY_LIMIT);
    expect(bound[bound.length - 1]?.content).toContain("turn-19");
  });

  it("parseAssistRequestBody passes history through", () => {
    const parsed = parseAssistRequestBody({
      scope: "global",
      mode: "ask",
      message: "Why?",
      history: [
        { role: "user", content: "What next" },
        {
          role: "assistant",
          content: "**Do next:** Ship AI chat\n**Because:** flagged attention",
        },
      ],
    });
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.history).toHaveLength(2);
    expect(parsed.message).toBe("Why?");
  });
});
