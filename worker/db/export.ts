import {
  buildBackupPayload,
  buildProjectMarkdown,
  type BackupPayload,
} from "../../src/lib/export";
import { listAllActivityEvents, listActivityEvents } from "./activity";
import { rowToCheckpoint, type CheckpointRow } from "./checkpoints";
import { rowToDecision, type DecisionRow } from "./decisions";
import { rowToLink, type LinkRow } from "./links";
import { rowToNote, type NoteRow } from "./notes";
import { getProject, listProjects, type ProjectRow } from "./projects";
import { rowToTask, type TaskRow } from "./tasks";
import { nowIso } from "./ids";
import { getFounderProfile } from "./profile";
import { listGlobalNotes } from "./globalNotes";
import { listInboxItems } from "./inbox";
import { listNoteLabels } from "./noteLabels";
import type {
  CheckpointDTO,
  DecisionDTO,
  NoteDTO,
  ProjectDTO,
  ProjectLinkDTO,
  TaskDTO,
} from "../../src/lib/validation";

async function allTasks(db: D1Database): Promise<TaskDTO[]> {
  const { results } = await db
    .prepare(`SELECT * FROM tasks ORDER BY created_at ASC`)
    .all<TaskRow>();
  return (results ?? []).map(rowToTask);
}

async function allNotes(db: D1Database): Promise<NoteDTO[]> {
  const { results } = await db
    .prepare(`SELECT * FROM notes ORDER BY created_at ASC`)
    .all<NoteRow>();
  return (results ?? []).map(rowToNote);
}

async function allDecisions(db: D1Database): Promise<DecisionDTO[]> {
  const { results } = await db
    .prepare(`SELECT * FROM decisions ORDER BY created_at ASC`)
    .all<DecisionRow>();
  return (results ?? []).map(rowToDecision);
}

async function allCheckpoints(db: D1Database): Promise<CheckpointDTO[]> {
  const { results } = await db
    .prepare(`SELECT * FROM checkpoints ORDER BY created_at ASC`)
    .all<CheckpointRow>();
  return (results ?? []).map(rowToCheckpoint);
}

async function allLinks(db: D1Database): Promise<ProjectLinkDTO[]> {
  const { results } = await db
    .prepare(`SELECT * FROM project_links ORDER BY created_at ASC`)
    .all<LinkRow>();
  return (results ?? []).map(rowToLink);
}

export async function buildFullBackup(db: D1Database): Promise<BackupPayload> {
  const [
    founderProfile,
    projects,
    tasks,
    notes,
    decisions,
    checkpoints,
    projectLinks,
    activityEvents,
    globalNotes,
    inboxItems,
    noteLabels,
  ] = await Promise.all([
    getFounderProfile(db),
    listProjects(db, { includeArchive: true }),
    allTasks(db),
    allNotes(db),
    allDecisions(db),
    allCheckpoints(db),
    allLinks(db),
    listAllActivityEvents(db),
    listGlobalNotes(db, { includeArchived: true, limit: 500 }),
    listInboxItems(db, { limit: 500 }),
    listNoteLabels(db),
  ]);

  return buildBackupPayload({
    exportedAt: nowIso(),
    founderProfile,
    projects,
    tasks,
    notes,
    decisions,
    checkpoints,
    projectLinks,
    activityEvents,
    globalNotes,
    inboxItems,
    noteLabels,
  });
}

export async function buildProjectMarkdownExport(
  db: D1Database,
  projectId: string,
): Promise<{ markdown: string; project: ProjectDTO } | null> {
  const project = await getProject(db, projectId);
  if (!project) return null;

  const [decisions, notes, tasks, links, checkpoints, activity] =
    await Promise.all([
      db
        .prepare(
          `SELECT * FROM decisions WHERE project_id = ?
           ORDER BY CASE status WHEN 'CURRENT' THEN 0 ELSE 1 END, decided_at DESC`,
        )
        .bind(projectId)
        .all<DecisionRow>()
        .then((r) => (r.results ?? []).map(rowToDecision)),
      db
        .prepare(
          `SELECT * FROM notes WHERE project_id = ? ORDER BY updated_at DESC`,
        )
        .bind(projectId)
        .all<NoteRow>()
        .then((r) => (r.results ?? []).map(rowToNote)),
      db
        .prepare(
          `SELECT * FROM tasks WHERE project_id = ?
           ORDER BY CASE status WHEN 'OPEN' THEN 0 ELSE 1 END, position ASC`,
        )
        .bind(projectId)
        .all<TaskRow>()
        .then((r) => (r.results ?? []).map(rowToTask)),
      db
        .prepare(
          `SELECT * FROM project_links WHERE project_id = ?
           ORDER BY position ASC, created_at ASC`,
        )
        .bind(projectId)
        .all<LinkRow>()
        .then((r) => (r.results ?? []).map(rowToLink)),
      db
        .prepare(
          `SELECT * FROM checkpoints WHERE project_id = ?
           ORDER BY checkpoint_at DESC, created_at DESC`,
        )
        .bind(projectId)
        .all<CheckpointRow>()
        .then((r) => (r.results ?? []).map(rowToCheckpoint)),
      listActivityEvents(db, { projectId, limit: 50 }),
    ]);

  const markdown = buildProjectMarkdown({
    project,
    decisions,
    notes,
    tasks,
    links,
    checkpoints,
    activity,
  });

  return { markdown, project };
}

// Keep ProjectRow type import used for compile hygiene if needed elsewhere.
export type { ProjectRow };
