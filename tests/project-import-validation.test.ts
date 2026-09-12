import { describe, expect, it } from "vitest";
import {
  messageFromApiErrorBody,
  formatValidationDetails,
} from "../src/lib/apiErrors";
import {
  PROJECT_EXCHANGE_JSON_INSTRUCTIONS,
  buildApplyPlanFromDiff,
  buildBlankProjectExchangeJson,
  diffProjectExchange,
  parseProjectExchangeAuto,
  type ProjectExchangePayload,
} from "../src/lib/projectExchange";
import {
  normalizeCreatePlan,
  normalizeUpdatePlan,
  validateApplyPlan,
} from "../src/lib/projectExchangeValidation";
import { FIELD_LIMITS, type ProjectDTO } from "../src/lib/validation";

const emptyProject: ProjectDTO = {
  id: "00000000-0000-4000-8000-000000000000",
  name: "",
  objective: "",
  short_description: "",
  lifecycle_state: "PLANNING",
  priority: "NORMAL",
  current_state: "",
  blocker: "",
  needs_attention: false,
  next_action: "",
  category: null,
  created_at: "",
  updated_at: "",
  paused_at: null,
  closed_at: null,
  icon_object_key: null,
  pinned: false,
  cover_object_key: null,
  deleted_at: null,
  trash_expires_at: null,
};

function basePayload(
  overrides: Partial<ProjectExchangePayload["project"]> & {
    tasks?: ProjectExchangePayload["tasks"];
  } = {},
): ProjectExchangePayload {
  const { tasks, ...projectOverrides } = overrides;
  return {
    schema: "founder-os-project/1",
    projectId: null,
    exportedAt: "2026-09-12T00:00:00.000Z",
    project: {
      name: "Valid Import",
      status: "PAUSED",
      priority: "NORMAL",
      short_description: "Short",
      goal: "Goal text",
      current_state: "State",
      next_step: "Next",
      blocker: "",
      resume_context: "",
      ...projectOverrides,
    },
    tasks: tasks ?? [
      { title: "Task one", status: "OPEN" },
      { title: "Task two", status: "DONE" },
    ],
    notes: [],
    links: [],
    updates: [],
  };
}

function createPlanFrom(payload: ProjectExchangePayload) {
  const diff = diffProjectExchange(
    { project: emptyProject, tasks: [], notes: [], links: [] },
    payload,
  );
  const plan = buildApplyPlanFromDiff({
    mode: "create",
    parsed: payload,
    diff,
  });
  if (plan.mode !== "create") throw new Error("expected create");
  return normalizeCreatePlan(plan);
}

describe("project import preflight", () => {
  it("valid create plan succeeds preflight", () => {
    const plan = createPlanFrom(basePayload());
    expect(validateApplyPlan(plan)).toEqual([]);
    expect(plan.projectCreate.lifecycle_state).toBe("PAUSED");
    expect(plan.createTasks).toHaveLength(2);
  });


  it("accepts 2631-char current_state in import preflight", () => {
    const state = "s".repeat(2631);
    const plan = createPlanFrom(basePayload({ current_state: state }));
    expect(validateApplyPlan(plan)).toEqual([]);
    expect(plan.projectCreate.current_state.length).toBe(2631);
  });

  it("rejects current_state over 5000 with readable exceed message", () => {
    const long = "c".repeat(FIELD_LIMITS.currentState + 234);
    const plan = createPlanFrom(basePayload({ current_state: long }));
    const errors = validateApplyPlan(plan);
    expect(errors.some((e) => e.path.includes("current_state"))).toBe(true);
    expect(
      errors.some((e) =>
        /Current State exceeds 5000 characters \(5234\)/i.test(e.message),
      ),
    ).toBe(true);
    expect(plan.projectCreate.current_state.length).toBe(long.length);
  });

  it("overlong short_description yields field error (no silent truncate)", () => {
    const long = "x".repeat(FIELD_LIMITS.shortDescription + 40);
    const plan = createPlanFrom(basePayload({ short_description: long }));
    const errors = validateApplyPlan(plan);
    expect(errors.length).toBeGreaterThan(0);
    expect(errors.some((e) => e.path.includes("short_description"))).toBe(true);
    expect(errors[0]!.message).toMatch(/Short Description exceeds 500/i);
    // Content preserved on plan — not truncated
    expect(plan.projectCreate.short_description.length).toBe(long.length);
  });

  it("overlong objective/goal yields field error", () => {
    const long = "g".repeat(FIELD_LIMITS.objective + 10);
    const plan = createPlanFrom(basePayload({ goal: long }));
    const errors = validateApplyPlan(plan);
    expect(errors.some((e) => /Goal exceeds 4000/i.test(e.message))).toBe(true);
  });

  it("invalid task title yields Task N error", () => {
    const plan = createPlanFrom(
      basePayload({
        tasks: [
          { title: "ok", status: "OPEN" },
          { title: "ok2", status: "OPEN" },
          { title: "t".repeat(FIELD_LIMITS.taskTitle + 5), status: "OPEN" },
        ],
      }),
    );
    const errors = validateApplyPlan(plan);
    expect(errors.some((e) => /Task 3/i.test(e.message))).toBe(true);
  });

  it("valid update plan applies preflight; invalid update blocked", () => {
    const existing: ProjectDTO = {
      ...emptyProject,
      id: "11111111-1111-4111-8111-111111111111",
      name: "Existing",
      short_description: "old",
      lifecycle_state: "ACTIVE",
      priority: "NORMAL",
    };
    const parsed = basePayload({
      name: "Existing",
      short_description: "new short",
    });
    parsed.projectId = existing.id;
    const diff = diffProjectExchange(
      { project: existing, tasks: [], notes: [], links: [] },
      parsed,
    );
    const plan = buildApplyPlanFromDiff({
      mode: "update",
      projectId: existing.id,
      parsed,
      diff,
    });
    expect(plan.mode).toBe("update");
    if (plan.mode !== "update") return;
    const normalized = normalizeUpdatePlan(plan);
    expect(validateApplyPlan(normalized)).toEqual([]);

    const badParsed = basePayload({
      name: "Existing",
      short_description: "y".repeat(FIELD_LIMITS.shortDescription + 1),
    });
    badParsed.projectId = existing.id;
    const badDiff = diffProjectExchange(
      { project: existing, tasks: [], notes: [], links: [] },
      badParsed,
    );
    const badPlan = buildApplyPlanFromDiff({
      mode: "update",
      projectId: existing.id,
      parsed: badParsed,
      diff: badDiff,
    });
    if (badPlan.mode !== "update") throw new Error("expected update");
    const badErrors = validateApplyPlan(normalizeUpdatePlan(badPlan));
    expect(badErrors.length).toBeGreaterThan(0);
    expect(badErrors.some((e) => /Short Description exceeds/i.test(e.message))).toBe(
      true,
    );
  });

  it("paste / auto-parse still works for JSON + Markdown", () => {
    const blank = buildBlankProjectExchangeJson();
    blank.project.name = "Paste Works";
    const fromJson = parseProjectExchangeAuto(JSON.stringify(blank));
    expect(fromJson.project.name).toBe("Paste Works");
    expect(fromJson.projectId).toBeNull();

    const md = [
      "# FOUNDER OS PROJECT",
      "Schema: founder-os-project/1",
      "Project ID: —",
      "Exported At: 2026-09-12T00:00:00.000Z",
      "",
      "## Project",
      "- **Name:** Paste MD",
      "- **Status:** PLANNING",
      "- **Priority:** NORMAL",
      "- **Short Description:**",
      "- **Goal:**",
      "- **Current State:**",
      "- **Next Step:**",
      "- **Blocker:**",
      "- **Resume Context:**",
      "",
      "## Tasks",
      "### Open",
      "_None._",
      "",
      "### Completed",
      "_None._",
      "",
      "## Notes",
      "_None._",
      "",
      "## Links",
      "_None._",
      "",
      "## Recent Updates",
      "_None._",
    ].join("\n");
    const fromMd = parseProjectExchangeAuto(md);
    expect(fromMd.project.name).toBe("Paste MD");
  });
});

describe("server validation error decoding", () => {
  it("makes server Zod details readable (never bare Validation failed alone)", () => {
    const body = {
      error: "Validation failed",
      details: {
        formErrors: [],
        fieldErrors: {
          short_description: [
            "String must contain at most 500 character(s)",
          ],
        },
      },
    };
    const msg = messageFromApiErrorBody(body, 400);
    expect(msg).not.toBe("Validation failed");
    expect(msg).toMatch(/Short Description exceeds 500/i);

    const lines = formatValidationDetails(body.details);
    expect(lines.length).toBeGreaterThan(0);
  });
});

describe("blank template instructions", () => {
  it("includes actual schema limits", () => {
    expect(PROJECT_EXCHANGE_JSON_INSTRUCTIONS).toContain(
      `name ≤ ${FIELD_LIMITS.projectName}`,
    );
    expect(PROJECT_EXCHANGE_JSON_INSTRUCTIONS).toContain(
      `short_description ≤ ${FIELD_LIMITS.shortDescription}`,
    );
    expect(PROJECT_EXCHANGE_JSON_INSTRUCTIONS).toContain(
      `current_state ≤ ${FIELD_LIMITS.currentState}`,
    );
    expect(PROJECT_EXCHANGE_JSON_INSTRUCTIONS).toContain("current_state ≤ 5000");
    expect(buildBlankProjectExchangeJson()._instructions).toContain(
      "current_state ≤ 5000",
    );
    expect(PROJECT_EXCHANGE_JSON_INSTRUCTIONS).toMatch(/do not invent IDs/i);
    expect(PROJECT_EXCHANGE_JSON_INSTRUCTIONS).toMatch(/summarize/i);
  });
});
