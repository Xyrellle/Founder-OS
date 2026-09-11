import { describe, expect, it } from "vitest";
import {
  guardPatchLifecycle,
  planCloseProject,
  planReopenProject,
} from "../src/lib/domain";
import { parseSearchParams } from "../src/lib/search";
import {
  BACKUP_SCHEMA_VERSION,
  backupContainsSecrets,
  buildBackupPayload,
} from "../src/lib/export";

describe("guardPatchLifecycle — PATCH cannot bypass close/pause/reopen", () => {
  it("blocks PATCH lifecycle to PAUSED", () => {
    const g = guardPatchLifecycle({
      requestedLifecycle: "PAUSED",
      currentLifecycle: "ACTIVE",
    });
    expect(g.ok).toBe(false);
    if (g.ok) return;
    expect(g.error).toContain("/pause");
  });

  it("blocks PATCH lifecycle to CLOSED", () => {
    const g = guardPatchLifecycle({
      requestedLifecycle: "CLOSED",
      currentLifecycle: "ACTIVE",
    });
    expect(g.ok).toBe(false);
    if (g.ok) return;
    expect(g.error).toContain("/close");
  });

  it("blocks PATCH lifecycle change while already CLOSED", () => {
    const g = guardPatchLifecycle({
      requestedLifecycle: "ACTIVE",
      currentLifecycle: "CLOSED",
    });
    expect(g.ok).toBe(false);
    if (g.ok) return;
    expect(g.error).toContain("/reopen");
  });

  it("allows non-lifecycle PATCH fields on CLOSED projects", () => {
    const g = guardPatchLifecycle({
      requestedLifecycle: undefined,
      currentLifecycle: "CLOSED",
    });
    expect(g).toEqual({ ok: true });
  });

  it("allows PATCH ACTIVE → PLANNING", () => {
    const g = guardPatchLifecycle({
      requestedLifecycle: "PLANNING",
      currentLifecycle: "ACTIVE",
    });
    expect(g).toEqual({ ok: true });
  });
});

describe("close/reopen edge cases (stabilization)", () => {
  const now = "2026-09-09T14:00:00.000Z";

  it("can close a PAUSED project", () => {
    const plan = planCloseProject({ currentLifecycle: "PAUSED", now });
    expect(plan).toMatchObject({
      ok: true,
      lifecycle_state: "CLOSED",
      closed_at: now,
      paused_at: null,
    });
  });

  it("reopen rejects WAITING target", () => {
    expect(
      planReopenProject({
        currentLifecycle: "CLOSED",
        targetLifecycle: "WAITING",
      }).ok,
    ).toBe(false);
  });
});

describe("search / activity limit caps", () => {
  it("caps search limit at 50 via parseSearchParams", () => {
    const params = new URLSearchParams({ q: "alpha", limit: "999" });
    const parsed = parseSearchParams(params);
    expect(parsed.ok).toBe(false);
  });

  it("defaults search limit to 25", () => {
    const params = new URLSearchParams({ q: "alpha" });
    const parsed = parseSearchParams(params);
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.limit).toBe(25);
  });
});

describe("backup export safety", () => {
  it("uses schemaVersion 1.4.0 and rejects secret-looking keys", () => {
    expect(BACKUP_SCHEMA_VERSION).toBe("1.4.0");
    const payload = buildBackupPayload({
      exportedAt: nowIso(),
      founderProfile: {
        id: "founder",
        display_name: "Founder",
        role_title: "Founder",
        short_bio: "",
        avatar_object_key: null,
        background_object_key: null,
        background_main_focal: null,
        background_sidebar_focal: null,
        created_at: nowIso(),
        updated_at: nowIso(),
      },
      projects: [],
      tasks: [],
      notes: [],
      decisions: [],
      checkpoints: [],
      projectLinks: [],
      activityEvents: [],
    });
    expect(payload.schemaVersion).toBe("1.4.0");
    expect(payload.founderProfile.id).toBe("founder");
    expect(backupContainsSecrets(payload)).toBe(false);
    expect(
      backupContainsSecrets({
        ...payload,
        FOUNDER_EMAIL: "leak@example.com",
      }),
    ).toBe(true);
  });
});

function nowIso() {
  return "2026-09-09T14:00:00.000Z";
}
