import { describe, expect, it } from "vitest";
import {
  BACKUP_SCHEMA_VERSION,
  backupContainsSecrets,
  buildBackupPayload,
  buildProjectMarkdown,
} from "../src/lib/export";
import type { ProjectDTO } from "../src/lib/validation";

const project: ProjectDTO = {
  id: "11111111-1111-4111-8111-111111111111",
  name: "Founder OS",
  objective: "Run the founder command center",
  short_description: "Ops OS",
  lifecycle_state: "ACTIVE",
  priority: "HIGH",
  current_state: "Phase 3",
  blocker: "",
  needs_attention: false,
  next_action: "Ship Phase 3",
  category: "infra",
  created_at: "2026-09-01T00:00:00.000Z",
  updated_at: "2026-09-09T00:00:00.000Z",
  paused_at: null,
  closed_at: null,
  icon_object_key: null,
  pinned: false,
  cover_object_key: null,
};

describe("buildBackupPayload", () => {
  it("uses schemaVersion 1.0.0 and expected collections", () => {
    const backup = buildBackupPayload({
      exportedAt: "2026-09-09T10:00:00.000Z",
      founderProfile: {
        id: "founder",
        display_name: "Founder",
        role_title: "Founder",
        short_bio: "",
        avatar_object_key: null,
        background_object_key: null,
        background_main_focal: null,
        background_sidebar_focal: null,
        created_at: "2026-09-10T00:00:00.000Z",
        updated_at: "2026-09-10T00:00:00.000Z",
      },
      projects: [project],
      tasks: [],
      notes: [],
      decisions: [],
      checkpoints: [],
      projectLinks: [],
      activityEvents: [],
    });
    expect(backup.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
    expect(backup.schemaVersion).toBe("1.4.0");
    expect(Object.keys(backup).sort()).toEqual(
      [
        "activityEvents",
        "checkpoints",
        "decisions",
        "exportedAt",
        "founderProfile",
        "globalNotes",
        "inboxItems",
        "noteLabels",
        "notes",
        "projectLinks",
        "projects",
        "schemaVersion",
        "tasks",
      ].sort(),
    );
    expect(backupContainsSecrets(backup)).toBe(false);
  });

  it("flags secret-looking keys", () => {
    expect(
      backupContainsSecrets({
        schemaVersion: "1.0.0",
        FOUNDER_EMAIL: "x@y.z",
      }),
    ).toBe(true);
    expect(backupContainsSecrets({ env: {}, schemaVersion: "1.0.0" })).toBe(
      true,
    );
  });
});

describe("buildProjectMarkdown", () => {
  it("emits founder-os-project/1 exchange and omits secrets", () => {
    const md = buildProjectMarkdown({
      project,
      decisions: [],
      notes: [
        {
          id: "n1",
          project_id: project.id,
          title: "Kickoff",
          body: "Notes body",
          kind: "NOTE",
          created_at: "2026-09-01T00:00:00.000Z",
          updated_at: "2026-09-01T00:00:00.000Z",
        },
      ],
      tasks: [
        {
          id: "t1",
          project_id: project.id,
          title: "Write tests",
          status: "OPEN",
          position: 0,
          created_at: "2026-09-01T00:00:00.000Z",
          completed_at: null,
        },
      ],
      links: [
        {
          id: "l1",
          project_id: project.id,
          kind: "GITHUB_REPOSITORY",
          label: "Repo",
          url: "https://github.com/Xyrellle/Founder-OS",
          position: 0,
          created_at: "2026-09-01T00:00:00.000Z",
        },
      ],
      checkpoints: [],
      activity: [
        {
          id: "a1",
          project_id: project.id,
          event_type: "project.created",
          summary: "Created project",
          metadata_json: null,
          created_at: "2026-09-01T00:00:00.000Z",
        },
      ],
    });

    expect(md).toContain("# FOUNDER OS PROJECT");
    expect(md).toContain("Schema: founder-os-project/1");
    expect(md).toContain("## Project");
    expect(md).toContain("## Tasks");
    expect(md).toContain("## Notes");
    expect(md).toContain("## Links");
    expect(md).toContain("## Recent Updates");
    expect(md).toContain("## FOUNDER OS EXCHANGE NOTE");
    expect(md).not.toContain("FOUNDER_EMAIL");
    expect(md).not.toContain("POLICY_AUD");
    expect(md).not.toContain("TEAM_DOMAIN");
  });
});
