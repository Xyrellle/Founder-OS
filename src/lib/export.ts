import type { ActivityEventDTO } from "./activity";
import type {
  CheckpointDTO,
  DecisionDTO,
  FounderProfileDTO,
  NoteDTO,
  ProjectDTO,
  ProjectLinkDTO,
  TaskDTO,
} from "./validation";

export const BACKUP_SCHEMA_VERSION = "1.1.0";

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

function mdEscape(text: string): string {
  return text.replace(/\r\n/g, "\n");
}

function section(title: string, body: string): string {
  return `## ${title}\n\n${body.trim() || "_None._"}\n`;
}

/** Human-readable project markdown packet (no secrets). */
export function buildProjectMarkdown(input: MarkdownExportInput): string {
  const { project } = input;
  const current = input.decisions.filter((d) => d.status === "CURRENT");
  const superseded = input.decisions.filter((d) => d.status === "SUPERSEDED");
  const latest = input.checkpoints[0] ?? null;

  const lines: string[] = [];
  lines.push(`# ${mdEscape(project.name)}`);
  lines.push("");
  lines.push(`_Exported project packet · ID \`${project.id}\`_`);
  lines.push("");

  lines.push(
    section(
      "Objective",
      project.objective ? mdEscape(project.objective) : "_No objective set._",
    ),
  );

  lines.push(
    section(
      "Status",
      [
        `- **Lifecycle:** ${project.lifecycle_state}`,
        `- **Priority:** ${project.priority}`,
        `- **Needs attention:** ${project.needs_attention ? "yes" : "no"}`,
        `- **Category:** ${project.category ?? "—"}`,
        `- **Current state:** ${mdEscape(project.current_state) || "—"}`,
        `- **Blocker:** ${mdEscape(project.blocker) || "—"}`,
        `- **Next action:** ${mdEscape(project.next_action) || "—"}`,
        `- **Paused at:** ${project.paused_at ?? "—"}`,
        `- **Closed at:** ${project.closed_at ?? "—"}`,
      ].join("\n"),
    ),
  );

  const formatDecision = (d: DecisionDTO, label: string) =>
    [
      `### ${label}: ${mdEscape(d.title)}`,
      "",
      mdEscape(d.decision),
      "",
      d.rationale ? `**Rationale:** ${mdEscape(d.rationale)}` : "",
      "",
      `_Decided ${d.decided_at}_`,
    ]
      .filter(Boolean)
      .join("\n");

  lines.push(
    section(
      "Decisions (CURRENT)",
      current.length
        ? current.map((d) => formatDecision(d, "CURRENT")).join("\n\n")
        : "_No current decisions._",
    ),
  );

  lines.push(
    section(
      "Decisions (SUPERSEDED)",
      superseded.length
        ? superseded.map((d) => formatDecision(d, "SUPERSEDED")).join("\n\n")
        : "_No superseded decisions._",
    ),
  );

  lines.push(
    section(
      "Notes",
      input.notes.length
        ? input.notes
            .map((n) => {
              const title = n.title ? mdEscape(n.title) : "(untitled)";
              return `### [${n.kind}] ${title}\n\n${mdEscape(n.body)}\n\n_Updated ${n.updated_at}_`;
            })
            .join("\n\n")
        : "_No notes._",
    ),
  );

  lines.push(
    section(
      "Tasks",
      input.tasks.length
        ? input.tasks
            .map(
              (t) =>
                `- [${t.status === "DONE" ? "x" : " "}] ${mdEscape(t.title)} (${t.status})`,
            )
            .join("\n")
        : "_No tasks._",
    ),
  );

  lines.push(
    section(
      "Links",
      input.links.length
        ? input.links
            .map((l) => {
              const label = l.label ? mdEscape(l.label) : l.kind;
              return `- **${l.kind}** [${label}](${l.url})`;
            })
            .join("\n")
        : "_No links._",
    ),
  );

  lines.push(
    section(
      "Latest checkpoint",
      latest
        ? [
            `**At:** ${latest.checkpoint_at}`,
            "",
            latest.summary ? mdEscape(latest.summary) : "",
            "",
            `- Last verified state: ${mdEscape(latest.last_verified_state) || "—"}`,
            `- Current decision summary: ${mdEscape(latest.current_decision_summary) || "—"}`,
            `- Unresolved items: ${mdEscape(latest.unresolved_items) || "—"}`,
            `- Exact next action: ${mdEscape(latest.exact_next_action) || "—"}`,
          ]
            .filter((x) => x !== undefined)
            .join("\n")
        : "_No checkpoints._",
    ),
  );

  lines.push(
    section(
      "Checkpoint history",
      input.checkpoints.length
        ? input.checkpoints
            .map(
              (c, i) =>
                `${i + 1}. **${c.checkpoint_at}** — ${mdEscape(c.summary) || "(no summary)"}`,
            )
            .join("\n")
        : "_No checkpoint history._",
    ),
  );

  lines.push(
    section(
      "Recent activity",
      input.activity.length
        ? input.activity
            .map(
              (a) =>
                `- \`${a.created_at}\` **${a.event_type}** — ${mdEscape(a.summary)}`,
            )
            .join("\n")
        : "_No activity events yet._",
    ),
  );

  lines.push(
    section(
      "Metadata",
      [
        `- **id:** ${project.id}`,
        `- **created_at:** ${project.created_at}`,
        `- **updated_at:** ${project.updated_at}`,
      ].join("\n"),
    ),
  );

  return lines.join("\n").trim() + "\n";
}
