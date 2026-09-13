import type { TrashItemDTO } from "../../src/lib/trash";
import { isTrashExpired } from "../../src/lib/trash";
import {
  deleteGlobalNote,
  getGlobalNote,
  listExpiredDeletedNotes,
  listGlobalNotes,
  restoreGlobalNote,
} from "./globalNotes";
import {
  hardDeleteProject,
  listDeletedProjects,
  restoreProject,
} from "./projects";
import {
  hardDeletePrompt,
  listDeletedPrompts,
  listExpiredDeletedPrompts,
  restorePrompt,
} from "./prompts";
import {
  hardDeleteTask,
  listDeletedTasks,
  restoreTask,
} from "./tasks";
import { nowIso } from "./ids";

export async function listTrashItems(db: D1Database): Promise<TrashItemDTO[]> {
  const [notes, tasks, projects, prompts] = await Promise.all([
    listGlobalNotes(db, { deletedOnly: true, limit: 200 }),
    listDeletedTasks(db),
    listDeletedProjects(db),
    listDeletedPrompts(db),
  ]);
  const items: TrashItemDTO[] = [];
  for (const n of notes) {
    if (!n.deleted_at) continue;
    items.push({
      id: n.id,
      kind: "note",
      title: n.title.trim() || "(untitled note)",
      deleted_at: n.deleted_at,
      trash_expires_at: n.trash_expires_at,
      meta: n.kind,
    });
  }
  for (const t of tasks) {
    if (!t.deleted_at) continue;
    items.push({
      id: t.id,
      kind: "task",
      title: t.title.trim() || "(untitled task)",
      deleted_at: t.deleted_at,
      trash_expires_at: t.trash_expires_at,
      meta: t.project_id,
    });
  }
  for (const p of projects) {
    if (!p.deleted_at) continue;
    items.push({
      id: p.id,
      kind: "project",
      title: p.name.trim() || "(untitled project)",
      deleted_at: p.deleted_at,
      trash_expires_at: p.trash_expires_at,
      meta: p.lifecycle_state,
    });
  }
  for (const pr of prompts) {
    if (!pr.deleted_at) continue;
    items.push({
      id: pr.id,
      kind: "prompt",
      title: pr.title.trim() || "(untitled prompt)",
      deleted_at: pr.deleted_at,
      trash_expires_at: pr.trash_expires_at,
      meta: pr.target_ai,
    });
  }
  items.sort((a, b) => (a.deleted_at < b.deleted_at ? 1 : -1));
  return items;
}

/** Lazy cleanup: permanently remove expired trash rows (R2 covers left intact unless note hard-delete path handles them). */
export async function lazyCleanupExpiredTrash(
  db: D1Database,
  media?: R2Bucket | null,
): Promise<number> {
  const now = nowIso();
  let removed = 0;
  const expiredNotes = await listExpiredDeletedNotes(db, now);
  for (const n of expiredNotes) {
    if (media && n.cover_object_key) {
      try {
        await media.delete(n.cover_object_key);
      } catch {
        /* ignore */
      }
    }
    if (await deleteGlobalNote(db, n.id)) removed += 1;
  }
  const tasks = await listDeletedTasks(db);
  for (const t of tasks) {
    if (!t.deleted_at) continue;
    if (!isTrashExpired(t.deleted_at, t.trash_expires_at, new Date(now))) continue;
    if (await hardDeleteTask(db, t.project_id, t.id)) removed += 1;
  }
  const projects = await listDeletedProjects(db);
  for (const p of projects) {
    if (!p.deleted_at) continue;
    if (!isTrashExpired(p.deleted_at, p.trash_expires_at, new Date(now))) continue;
    if (await hardDeleteProject(db, p.id)) removed += 1;
  }
  const expiredPrompts = await listExpiredDeletedPrompts(db, now);
  for (const pr of expiredPrompts) {
    if (await hardDeletePrompt(db, pr.id)) removed += 1;
  }
  return removed;
}

export type TrashKind = "note" | "task" | "project" | "prompt";

export async function restoreTrashItem(
  db: D1Database,
  kind: TrashKind,
  id: string,
  projectId?: string | null,
): Promise<boolean> {
  if (kind === "note") {
    return Boolean(await restoreGlobalNote(db, id));
  }
  if (kind === "project") {
    return Boolean(await restoreProject(db, id));
  }
  if (kind === "prompt") {
    return Boolean(await restorePrompt(db, id));
  }
  if (kind === "task") {
    const pid = projectId;
    if (!pid) {
      const tasks = await listDeletedTasks(db);
      const hit = tasks.find((t) => t.id === id);
      if (!hit) return false;
      return Boolean(await restoreTask(db, hit.project_id, id));
    }
    return Boolean(await restoreTask(db, pid, id));
  }
  return false;
}

export async function permanentDeleteTrashItem(
  db: D1Database,
  kind: TrashKind,
  id: string,
  media?: R2Bucket | null,
  projectId?: string | null,
): Promise<boolean> {
  if (kind === "note") {
    const note = await getGlobalNote(db, id);
    if (!note) return false;
    if (media && note.cover_object_key) {
      try {
        await media.delete(note.cover_object_key);
      } catch {
        /* ignore */
      }
    }
    return deleteGlobalNote(db, id);
  }
  if (kind === "project") {
    return hardDeleteProject(db, id);
  }
  if (kind === "prompt") {
    return hardDeletePrompt(db, id);
  }
  if (kind === "task") {
    const pid = projectId;
    if (!pid) {
      const tasks = await listDeletedTasks(db);
      const hit = tasks.find((t) => t.id === id);
      if (!hit) return false;
      return hardDeleteTask(db, hit.project_id, id);
    }
    return hardDeleteTask(db, pid, id);
  }
  return false;
}
