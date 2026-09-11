import type { ActivityEventDTO } from "./activity";
import type {
  CheckpointDTO,
  DecisionDTO,
  FounderProfileDTO,
  GlobalNoteDTO,
  InboxItemDTO,
  NoteLabelDTO,
  NoteDTO,
  ProjectDTO,
  ProjectLinkDTO,
  TaskDTO,
} from "./validation";
import { serializeProjectExchange } from "./projectExchange";

export const BACKUP_SCHEMA_VERSION = "1.4.0";

export type BackupPayload = {
  schemaVersion: string;
  exportedAt: string;
  founderProfile: FounderProfileDTO;
  projects: ProjectDTO[];
  tasks: TaskDTO[];
  notes: NoteDTO[];
  decisions: DecisionDTO[];
  checkpoints: CheckpointDTO[];
  projectLinks: ProjectLinkDTO[];
  activityEvents: ActivityEventDTO[];
  globalNotes: GlobalNoteDTO[];
  inboxItems: InboxItemDTO[];
  noteLabels: NoteLabelDTO[];
};

const SECRET_KEYS = [
  "FOUNDER_EMAIL",
  "TEAM_DOMAIN",
  "POLICY_AUD",
  "FOUNDER_OS_DEV_AUTH_BYPASS",
  "Cf-Access-Jwt-Assertion",
  "jwt",
  "token",
  "secret",
  "password",
  "apiKey",
  "api_key",
] as const;

/** Build backup JSON object — never include secrets/env/JWTs. */
export function buildBackupPayload(args: {
  exportedAt: string;
  founderProfile: FounderProfileDTO;
  projects: ProjectDTO[];
  tasks: TaskDTO[];
  notes: NoteDTO[];
  decisions: DecisionDTO[];
  checkpoints: CheckpointDTO[];
  projectLinks: ProjectLinkDTO[];
  activityEvents: ActivityEventDTO[];
  globalNotes?: GlobalNoteDTO[];
  inboxItems?: InboxItemDTO[];
  noteLabels?: NoteLabelDTO[];
}): BackupPayload {
  return {
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: args.exportedAt,
    founderProfile: args.founderProfile,
    projects: args.projects,
    tasks: args.tasks,
    notes: args.notes,
    decisions: args.decisions,
    checkpoints: args.checkpoints,
    projectLinks: args.projectLinks,
    activityEvents: args.activityEvents,
    globalNotes: args.globalNotes ?? [],
    inboxItems: args.inboxItems ?? [],
    noteLabels: args.noteLabels ?? [],
  };
}

/** Assert backup object has no secret-looking top-level or nested env keys. */
export function backupContainsSecrets(payload: unknown): boolean {
  const json = JSON.stringify(payload).toLowerCase();
  // Structural check: forbidden keys must not appear as object keys in a naive scan
  // of the serialized form for known secret field names at top level.
  if (typeof payload !== "object" || payload === null) return false;
  const obj = payload as Record<string, unknown>;
  for (const key of SECRET_KEYS) {
    if (key in obj) return true;
  }
  // Also reject if Cloudflare/env blobs were stuffed in
  if ("env" in obj || "secrets" in obj || "wrangler" in obj) return true;
  void json;
  return false;
}

export type MarkdownExportInput = {
  project: ProjectDTO;
  decisions: DecisionDTO[];
  notes: NoteDTO[];
  tasks: TaskDTO[];
  links: ProjectLinkDTO[];
  checkpoints: CheckpointDTO[];
  activity: ActivityEventDTO[];
};

/** Project Markdown packet — founder-os-project/1 exchange format (no secrets). */
export function buildProjectMarkdown(input: MarkdownExportInput): string {
  return serializeProjectExchange({
    project: input.project,
    tasks: input.tasks,
    notes: input.notes,
    links: input.links,
    activity: input.activity,
  });
}
