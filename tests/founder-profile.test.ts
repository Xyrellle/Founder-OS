import { describe, expect, it } from "vitest";
import { founderInitials } from "../src/lib/founderProfile";
import {
  BACKUP_SCHEMA_VERSION,
  backupContainsSecrets,
  buildBackupPayload,
} from "../src/lib/export";
import {
  FOUNDER_PROFILE_ID,
  updateFounderProfileSchema,
  type FounderProfileDTO,
  type ProjectDTO,
} from "../src/lib/validation";

const profile: FounderProfileDTO = {
  id: FOUNDER_PROFILE_ID,
  display_name: "Glyn Ramirez",
  role_title: "Founder",
  short_bio: "Building in private.",
  avatar_object_key: null,
  background_object_key: null,
  background_main_focal: null,
  background_sidebar_focal: null,
  created_at: "2026-09-10T00:00:00.000Z",
  updated_at: "2026-09-10T00:00:00.000Z",
};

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
  next_action: "Ship profile",
  category: "infra",
  created_at: "2026-09-01T00:00:00.000Z",
  updated_at: "2026-09-09T00:00:00.000Z",
  paused_at: null,
  closed_at: null,
  icon_object_key: null,
  pinned: false,
  cover_object_key: null,
};

describe("founderInitials", () => {
  it("uses first and last word initials", () => {
    expect(founderInitials("Glyn Ramirez")).toBe("GR");
  });

  it("uses up to two letters from a single word", () => {
    expect(founderInitials("Founder")).toBe("FO");
    expect(founderInitials("A")).toBe("A");
  });

  it("falls back for empty names", () => {
    expect(founderInitials("   ")).toBe("F");
  });
});

describe("updateFounderProfileSchema", () => {
  it("accepts valid payload and trims", () => {
    const result = updateFounderProfileSchema.safeParse({
      display_name: "  Glyn  ",
      role_title: "  Founder ",
      short_bio: " Hello ",
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.display_name).toBe("Glyn");
    expect(result.data.role_title).toBe("Founder");
    expect(result.data.short_bio).toBe("Hello");
  });

  it("defaults empty role and bio", () => {
    const result = updateFounderProfileSchema.safeParse({
      display_name: "Founder",
    });
    expect(result.success).toBe(true);
    if (!result.success) return;
    expect(result.data.role_title).toBe("");
    expect(result.data.short_bio).toBe("");
  });

  it("rejects empty display_name", () => {
    expect(
      updateFounderProfileSchema.safeParse({ display_name: "  " }).success,
    ).toBe(false);
  });

  it("enforces max lengths", () => {
    expect(
      updateFounderProfileSchema.safeParse({
        display_name: "x".repeat(61),
      }).success,
    ).toBe(false);
    expect(
      updateFounderProfileSchema.safeParse({
        display_name: "Ok",
        role_title: "r".repeat(81),
      }).success,
    ).toBe(false);
    expect(
      updateFounderProfileSchema.safeParse({
        display_name: "Ok",
        short_bio: "b".repeat(281),
      }).success,
    ).toBe(false);
  });

  it("rejects unknown keys", () => {
    expect(
      updateFounderProfileSchema.safeParse({
        display_name: "Ok",
        avatar_url: "https://evil.example/a.png",
      }).success,
    ).toBe(false);
  });
});

describe("backup includes founderProfile", () => {
  it("embeds profile without secrets and bumps schema", () => {
    const backup = buildBackupPayload({
      exportedAt: "2026-09-10T10:00:00.000Z",
      founderProfile: profile,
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
    expect(backup.founderProfile.display_name).toBe("Glyn Ramirez");
    expect(backup.founderProfile.id).toBe("founder");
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
});
