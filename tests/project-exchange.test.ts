import { describe, expect, it } from "vitest";
import {
  PROJECT_EXCHANGE_SCHEMA,
  buildApplyPlanFromDiff,
  buildBlankProjectExchangeJson,
  diffProjectExchange,
  mapPriorityLabel,
  mapStatusLabel,
  parseProjectExchange,
  parseProjectExchangeAuto,
  parseProjectExchangeJson,
  serializeProjectExchange,
  serializeProjectExchangeJson,
  slugFilename,
  slugJsonFilename,
} from "../src/lib/projectExchange";
import type { ProjectDTO } from "../src/lib/validation";

const project: ProjectDTO = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Founder OS",
  objective: "Run the founder command center",
  short_description: "Ops OS",
  lifecycle_state: "ACTIVE",
  priority: "HIGH",
  current_state: "Building exchange",
  blocker: "",
  needs_attention: false,
  next_action: "Ship exchange",
  category: "infra",
  created_at: "2026-09-01T00:00:00.000Z",
  updated_at: "2026-09-09T00:00:00.000Z",
  paused_at: null,
  closed_at: null,
  icon_object_key: null,
  pinned: false,
  cover_object_key: null,
  deleted_at: null,
  trash_expires_at: null,
};

const tasks = [
  {
    id: "t1",
    project_id: project.id,
    title: "Write tests",
    status: "OPEN" as const,
    position: 0,
    created_at: "2026-09-01T00:00:00.000Z",
    completed_at: null,
  },
  {
    id: "t2",
    project_id: project.id,
    title: "Scaffold app",
    status: "DONE" as const,
    position: 1,
    created_at: "2026-09-01T00:00:00.000Z",
    completed_at: "2026-09-02T00:00:00.000Z",
  },
];

const notes = [
  {
    id: "n1",
    project_id: project.id,
    title: "Kickoff",
    body: "Notes body",
    kind: "NOTE" as const,
    created_at: "2026-09-01T00:00:00.000Z",
    updated_at: "2026-09-01T00:00:00.000Z",
  },
];

const links = [
  {
    id: "l1",
    project_id: project.id,
    kind: "GITHUB_REPOSITORY" as const,
    label: "Repo",
    url: "https://github.com/Xyrellle/Founder-OS",
    position: 0,
    created_at: "2026-09-01T00:00:00.000Z",
  },
];

const activity = [
  {
    id: "a1",
    project_id: project.id,
    event_type: "project.created",
    summary: "Created project",
    metadata_json: null,
    created_at: "2026-09-01T00:00:00.000Z",
  },
];

describe("slugFilename", () => {
  it("appends -founder-os.md", () => {
    expect(slugFilename("Founder OS")).toBe("founder-os-founder-os.md");
    expect(slugFilename("My Cool App!")).toBe("my-cool-app-founder-os.md");
  });
});

describe("status/priority mapping", () => {
  it("maps friendly labels to canonical", () => {
    expect(mapStatusLabel("Active")).toBe("ACTIVE");
    expect(mapStatusLabel("Paused")).toBe("PAUSED");
    expect(mapStatusLabel("Finished")).toBe("CLOSED");
    expect(mapStatusLabel("Blocked")).toBe("WAITING");
    expect(mapStatusLabel("WAITING")).toBe("WAITING");
    expect(mapPriorityLabel("High")).toBe("HIGH");
    expect(mapPriorityLabel("NORMAL")).toBe("NORMAL");
  });
});

describe("project exchange round-trip", () => {
  it("serialize → parse → diff against same data → no meaningful changes", () => {
    const md = serializeProjectExchange({
      project,
      tasks,
      notes,
      links,
      activity,
      exportedAt: "2026-09-11T08:00:00.000Z",
    });

    expect(md).toContain("# FOUNDER OS PROJECT");
    expect(md).toContain(`Schema: ${PROJECT_EXCHANGE_SCHEMA}`);
    expect(md).toContain(`Project ID: ${project.id}`);
    expect(md).toContain("## Project");
    expect(md).toContain("## Tasks");
    expect(md).toContain("### Open");
    expect(md).toContain("### Completed");
    expect(md).toContain("- [ ] Write tests");
    expect(md).toContain("- [x] Scaffold app");
    expect(md).toContain("## Notes");
    expect(md).toContain("## Links");
    expect(md).toContain("## Recent Updates");
    expect(md).toContain("## FOUNDER OS EXCHANGE NOTE");
    expect(md).not.toContain("FOUNDER_EMAIL");
    expect(md).not.toContain("api_key");

    const parsed = parseProjectExchange(md);
    expect(parsed.schema).toBe(PROJECT_EXCHANGE_SCHEMA);
    expect(parsed.projectId).toBe(project.id);
    expect(parsed.project.name).toBe("Founder OS");
    expect(parsed.project.status).toBe("ACTIVE");
    expect(parsed.project.priority).toBe("HIGH");
    expect(parsed.project.goal).toBe("Run the founder command center");
    expect(parsed.tasks).toHaveLength(2);
    expect(parsed.notes).toHaveLength(1);
    expect(parsed.links).toHaveLength(1);

    const diff = diffProjectExchange(
      { project, tasks, notes, links },
      parsed,
    );
    expect(diff.hasChanges).toBe(false);
    expect(diff.fieldChanges).toEqual([]);
    expect(diff.tasksToAdd).toEqual([]);
    expect(diff.tasksToComplete).toEqual([]);
    expect(diff.notesToAdd).toEqual([]);
    expect(diff.linksToAdd).toEqual([]);
  });

  it("diff detects field changes, task add/complete, note/link adds; absence ≠ delete", () => {
    const md = serializeProjectExchange({
      project: {
        ...project,
        next_action: "New next",
        current_state: "Updated state",
      },
      tasks: [
        { ...tasks[0]!, status: "DONE", completed_at: "2026-09-10T00:00:00.000Z" },
        {
          id: "t3",
          project_id: project.id,
          title: "Brand new task",
          status: "OPEN",
          position: 2,
          created_at: "2026-09-10T00:00:00.000Z",
          completed_at: null,
        },
      ],
      notes: [
        ...notes,
        {
          id: "n2",
          project_id: project.id,
          title: "Fresh",
          body: "New note body",
          kind: "NOTE",
          created_at: "2026-09-10T00:00:00.000Z",
          updated_at: "2026-09-10T00:00:00.000Z",
        },
      ],
      links: [
        ...links,
        {
          id: "l2",
          project_id: project.id,
          kind: "WEBSITE",
          label: "Site",
          url: "https://example.com",
          position: 1,
          created_at: "2026-09-10T00:00:00.000Z",
        },
      ],
      activity: [],
      exportedAt: "2026-09-11T09:00:00.000Z",
    });

    // Import omits old completed task "Scaffold app" — must NOT delete
    const parsed = parseProjectExchange(md);
    const diff = diffProjectExchange(
      { project, tasks, notes, links },
      parsed,
    );

    expect(diff.fieldChanges.some((c) => c.field === "next_step")).toBe(true);
    expect(diff.fieldChanges.some((c) => c.field === "current_state")).toBe(
      true,
    );
    expect(diff.tasksToComplete.map((t) => t.title)).toContain("Write tests");
    expect(diff.tasksToAdd.map((t) => t.title)).toContain("Brand new task");
    expect(diff.notesToAdd.some((n) => n.title === "Fresh")).toBe(true);
    expect(diff.linksToAdd.some((l) => l.url === "https://example.com")).toBe(
      true,
    );

    const plan = buildApplyPlanFromDiff({
      mode: "update",
      projectId: project.id,
      parsed,
      diff,
    });
    expect(plan.mode).toBe("update");
    if (plan.mode === "update") {
      expect(plan.projectPatch?.next_action).toBe("New next");
      expect(plan.completeTasks.length).toBeGreaterThanOrEqual(1);
      expect(plan.createTasks.some((t) => t.title === "Brand new task")).toBe(
        true,
      );
    }
  });

  it("accepts friendly status labels on import", () => {
    const md = serializeProjectExchange({
      project,
      tasks: [],
      notes: [],
      links: [],
      activity: [],
      exportedAt: "2026-09-11T08:00:00.000Z",
    }).replace("**Status:** ACTIVE", "**Status:** Paused");

    const parsed = parseProjectExchange(md);
    expect(parsed.project.status).toBe("PAUSED");
  });
});


describe("project exchange JSON", () => {
  it("blank template is create-mode with null projectId and ignored _instructions", () => {
    const blank = buildBlankProjectExchangeJson("2026-09-12T00:00:00.000Z");
    expect(blank.schema).toBe(PROJECT_EXCHANGE_SCHEMA);
    expect(blank.projectId).toBeNull();
    expect(blank._instructions).toBeTruthy();
    const parsed = parseProjectExchangeJson(JSON.stringify(blank));
    expect(parsed.projectId).toBeNull();
    expect(parsed.project.name).toBe("New Project");
  });

  it("round-trips serialize → parse without eval", () => {
    const json = serializeProjectExchangeJson({
      project,
      tasks,
      notes: [],
      links: [],
      activity: [],
      exportedAt: "2026-09-12T00:00:00.000Z",
    });
    expect(slugJsonFilename(project.name)).toContain("founder-os.json");
    const parsed = parseProjectExchangeJson(json);
    expect(parsed.projectId).toBe(project.id);
    expect(parsed.project.name).toBe("Founder OS");
    expect(parsed.tasks.some((t) => t.title === "Write tests")).toBe(true);
  });

  it("auto-detects JSON vs Markdown", () => {
    const blank = buildBlankProjectExchangeJson();
    blank.project.name = "Auto Detect";
    const fromJson = parseProjectExchangeAuto(JSON.stringify(blank));
    expect(fromJson.project.name).toBe("Auto Detect");
    const md = serializeProjectExchange({
      project,
      tasks: [],
      notes: [],
      links: [],
      activity: [],
    });
    const fromMd = parseProjectExchangeAuto(md);
    expect(fromMd.project.name).toBe("Founder OS");
  });

  it("rejects invalid JSON safely", () => {
    expect(() => parseProjectExchangeJson("{not json")).toThrow(/Invalid JSON/);
  });
});

describe("import update reliability (parse + plan)", () => {
  it("matching ID packet produces update plan with changes", () => {
    const json = serializeProjectExchangeJson({
      project: { ...project, next_action: "Ship reliability" },
      tasks,
      notes,
      links,
      activity,
    });
    const parsed = parseProjectExchangeJson(json);
    expect(parsed.projectId).toBe(project.id);
    const diff = diffProjectExchange(
      { project, tasks, notes, links },
      parsed,
    );
    expect(diff.hasChanges).toBe(true);
    const plan = buildApplyPlanFromDiff({
      mode: "update",
      projectId: project.id,
      parsed,
      diff,
    });
    expect(plan.mode).toBe("update");
    if (plan.mode === "update") {
      expect(plan.projectPatch?.next_action).toBe("Ship reliability");
    }
  });

  it("null projectId parses for Apply to Current / Import as New path", () => {
    const blank = buildBlankProjectExchangeJson();
    const parsed = parseProjectExchangeJson(JSON.stringify(blank));
    expect(parsed.projectId).toBeNull();
  });

  it("file-like JSON with BOM still parses (upload→preview)", () => {
    const json =
      "\uFEFF" +
      serializeProjectExchangeJson({
        project,
        tasks,
        notes,
        links,
        activity,
      });
    const parsed = parseProjectExchangeAuto(json);
    expect(parsed.projectId).toBe(project.id);
    expect(parsed.project.name).toBe("Founder OS");
  });
});
