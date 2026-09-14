import type { ActivityEventDTO } from "./activity";
import type { DashboardPayload } from "./dashboard";
import type { SearchResultDTO } from "./search";
import type {
  CheckpointDTO,
  CreateCheckpointInput,
  CreateDecisionInput,
  CreateLinkInput,
  CreateNoteInput,
  CreateProjectInput,
  CreateTaskInput,
  DecisionDTO,
  CreateGlobalNoteInput,
  CreateInboxItemParsed,
  FounderProfileDTO,
  GlobalNoteDTO,
  NoteLabelDTO,
  CreateNoteLabelParsed,
  UpdateNoteLabelParsed,
  InboxItemDTO,
  NoteDTO,
  PauseProjectInput,
  ProjectDTO,
  ProjectLinkDTO,
  ResumeItemDTO,
  ResumeProjectInput,
  TaskDTO,
  UpdateFounderProfileInput,
  UpdateGlobalNoteParsed,
  UpdateInboxItemParsed,
  UpdateLinkInput,
  UpdateNoteInput,
  UpdateProjectInput,
  UpdateTaskInput,
  BulkPromptsParsed,
  CreatePromptCollectionParsed,
  CreatePromptInput,
  CreatePromptParsed,
  PromptCollectionDTO,
  PromptDTO,
  PromptVersionDTO,
  UpdatePromptCollectionParsed,
  UpdatePromptParsed,
} from "./validation";
import type { TrashItemDTO } from "./trash";
import type { FocalPoint } from "./imageCrop";
import { messageFromApiErrorBody } from "./apiErrors";

async function parseJson<T>(res: Response): Promise<T> {
  if (res.status === 204) {
    return undefined as T;
  }
  const data: unknown = await res.json();
  if (!res.ok) {
    throw new Error(messageFromApiErrorBody(data, res.status));
  }
  return data as T;
}

function projectPath(id: string, ...rest: string[]): string {
  const base = `/api/projects/${encodeURIComponent(id)}`;
  if (rest.length === 0) return base;
  return `${base}/${rest.map(encodeURIComponent).join("/")}`;
}

function withIncludeArchive(
  params: URLSearchParams,
  includeArchive?: boolean,
): void {
  if (includeArchive) params.set("includeArchive", "1");
}

export async function fetchProjects(args?: {
  includeArchive?: boolean;
}): Promise<ProjectDTO[]> {
  const params = new URLSearchParams();
  withIncludeArchive(params, args?.includeArchive);
  const qs = params.toString();
  const res = await fetch(`/api/projects${qs ? `?${qs}` : ""}`);
  const data = await parseJson<{ projects: ProjectDTO[] }>(res);
  return data.projects;
}

export async function fetchDashboard(args?: {
  activityLimit?: number;
  includeArchive?: boolean;
}): Promise<DashboardPayload> {
  const params = new URLSearchParams();
  if (args?.activityLimit != null) {
    params.set("activityLimit", String(args.activityLimit));
  }
  withIncludeArchive(params, args?.includeArchive);
  const qs = params.toString();
  const res = await fetch(`/api/dashboard${qs ? `?${qs}` : ""}`);
  return parseJson<DashboardPayload>(res);
}

export type TaskWithProjectDTO = TaskDTO & { project_name: string };
export type NoteWithProjectDTO = NoteDTO & { project_name: string };

export async function fetchAllTasks(args?: {
  status?: "OPEN" | "DONE";
  limit?: number;
  includeArchive?: boolean;
}): Promise<TaskWithProjectDTO[]> {
  const params = new URLSearchParams();
  if (args?.status) params.set("status", args.status);
  if (args?.limit != null) params.set("limit", String(args.limit));
  withIncludeArchive(params, args?.includeArchive);
  const qs = params.toString();
  const res = await fetch(`/api/tasks${qs ? `?${qs}` : ""}`);
  const data = await parseJson<{ tasks: TaskWithProjectDTO[] }>(res);
  return data.tasks;
}

export async function fetchAllNotes(args?: {
  limit?: number;
  includeArchive?: boolean;
}): Promise<NoteWithProjectDTO[]> {
  const params = new URLSearchParams();
  if (args?.limit != null) params.set("limit", String(args.limit));
  withIncludeArchive(params, args?.includeArchive);
  const qs = params.toString();
  const res = await fetch(`/api/notes${qs ? `?${qs}` : ""}`);
  const data = await parseJson<{ notes: NoteWithProjectDTO[] }>(res);
  return data.notes;
}

export async function fetchProject(id: string): Promise<ProjectDTO> {
  const res = await fetch(projectPath(id));
  const data = await parseJson<{ project: ProjectDTO }>(res);
  return data.project;
}

export async function createProject(
  input: CreateProjectInput,
): Promise<ProjectDTO> {
  const res = await fetch("/api/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ project: ProjectDTO }>(res);
  return data.project;
}

export async function updateProject(
  id: string,
  input: UpdateProjectInput,
): Promise<ProjectDTO> {
  const res = await fetch(projectPath(id), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ project: ProjectDTO }>(res);
  return data.project;
}

export async function fetchHealth(): Promise<{ ok: boolean; service: string }> {
  const res = await fetch("/api/health");
  return parseJson(res);
}

export async function fetchDecisions(projectId: string): Promise<DecisionDTO[]> {
  const res = await fetch(projectPath(projectId, "decisions"));
  const data = await parseJson<{ decisions: DecisionDTO[] }>(res);
  return data.decisions;
}

export async function createDecision(
  projectId: string,
  input: CreateDecisionInput,
): Promise<DecisionDTO> {
  const res = await fetch(projectPath(projectId, "decisions"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ decision: DecisionDTO }>(res);
  return data.decision;
}

export async function fetchNotes(projectId: string): Promise<NoteDTO[]> {
  const res = await fetch(projectPath(projectId, "notes"));
  const data = await parseJson<{ notes: NoteDTO[] }>(res);
  return data.notes;
}

export async function createNote(
  projectId: string,
  input: CreateNoteInput,
): Promise<NoteDTO> {
  const res = await fetch(projectPath(projectId, "notes"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ note: NoteDTO }>(res);
  return data.note;
}

export async function updateNote(
  projectId: string,
  noteId: string,
  input: UpdateNoteInput,
): Promise<NoteDTO> {
  const res = await fetch(projectPath(projectId, "notes", noteId), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ note: NoteDTO }>(res);
  return data.note;
}

export async function fetchLinks(projectId: string): Promise<ProjectLinkDTO[]> {
  const res = await fetch(projectPath(projectId, "links"));
  const data = await parseJson<{ links: ProjectLinkDTO[] }>(res);
  return data.links;
}

export async function createLink(
  projectId: string,
  input: CreateLinkInput,
): Promise<ProjectLinkDTO> {
  const res = await fetch(projectPath(projectId, "links"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ link: ProjectLinkDTO }>(res);
  return data.link;
}

export async function updateLink(
  projectId: string,
  linkId: string,
  input: UpdateLinkInput,
): Promise<ProjectLinkDTO> {
  const res = await fetch(projectPath(projectId, "links", linkId), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ link: ProjectLinkDTO }>(res);
  return data.link;
}

export async function deleteLink(
  projectId: string,
  linkId: string,
): Promise<void> {
  const res = await fetch(projectPath(projectId, "links", linkId), {
    method: "DELETE",
  });
  await parseJson(res);
}

export async function fetchCheckpoints(
  projectId: string,
): Promise<CheckpointDTO[]> {
  const res = await fetch(projectPath(projectId, "checkpoints"));
  const data = await parseJson<{ checkpoints: CheckpointDTO[] }>(res);
  return data.checkpoints;
}

export async function createCheckpoint(
  projectId: string,
  input: CreateCheckpointInput,
): Promise<CheckpointDTO> {
  const res = await fetch(projectPath(projectId, "checkpoints"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ checkpoint: CheckpointDTO }>(res);
  return data.checkpoint;
}

export async function pauseProject(
  projectId: string,
  input: PauseProjectInput,
): Promise<{ project: ProjectDTO; checkpoint: CheckpointDTO }> {
  const res = await fetch(projectPath(projectId, "pause"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return parseJson(res);
}

export async function resumeProject(
  projectId: string,
  input: ResumeProjectInput,
): Promise<ProjectDTO> {
  const res = await fetch(projectPath(projectId, "resume"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ project: ProjectDTO }>(res);
  return data.project;
}


export async function closeProject(projectId: string): Promise<ProjectDTO> {
  const res = await fetch(projectPath(projectId, "close"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({}),
  });
  const data = await parseJson<{ project: ProjectDTO }>(res);
  return data.project;
}

export async function reopenProject(
  projectId: string,
  input: ResumeProjectInput,
): Promise<ProjectDTO> {
  const res = await fetch(projectPath(projectId, "reopen"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ project: ProjectDTO }>(res);
  return data.project;
}


export async function fetchResumeItems(args?: {
  includeArchive?: boolean;
}): Promise<ResumeItemDTO[]> {
  const params = new URLSearchParams();
  withIncludeArchive(params, args?.includeArchive);
  const qs = params.toString();
  const res = await fetch(`/api/resume${qs ? `?${qs}` : ""}`);
  const data = await parseJson<{ items: ResumeItemDTO[] }>(res);
  return data.items;
}

export async function fetchTasks(projectId: string): Promise<TaskDTO[]> {
  const res = await fetch(projectPath(projectId, "tasks"));
  const data = await parseJson<{ tasks: TaskDTO[] }>(res);
  return data.tasks;
}

export async function createTask(
  projectId: string,
  input: CreateTaskInput,
): Promise<TaskDTO> {
  const res = await fetch(projectPath(projectId, "tasks"), {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ task: TaskDTO }>(res);
  return data.task;
}

export async function updateTask(
  projectId: string,
  taskId: string,
  input: UpdateTaskInput,
): Promise<TaskDTO> {
  const res = await fetch(projectPath(projectId, "tasks", taskId), {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ task: TaskDTO }>(res);
  return data.task;
}

export async function promoteTaskToNextAction(
  projectId: string,
  taskId: string,
): Promise<{ task: TaskDTO; project: ProjectDTO }> {
  const res = await fetch(
    projectPath(projectId, "tasks", taskId, "promote-to-next-action"),
    { method: "POST" },
  );
  return parseJson(res);
}

export async function fetchSearch(args: {
  q: string;
  type?: string;
  projectId?: string;
  limit?: number;
  includeArchive?: boolean;
}): Promise<SearchResultDTO[]> {
  const params = new URLSearchParams();
  params.set("q", args.q);
  if (args.type) params.set("type", args.type);
  if (args.projectId) params.set("projectId", args.projectId);
  if (args.limit != null) params.set("limit", String(args.limit));
  withIncludeArchive(params, args.includeArchive);
  const res = await fetch(`/api/search?${params.toString()}`);
  const data = await parseJson<{ results: SearchResultDTO[] }>(res);
  return data.results;
}

export async function fetchActivity(args?: {
  limit?: number;
  projectId?: string;
  includeArchive?: boolean;
}): Promise<ActivityEventDTO[]> {
  const params = new URLSearchParams();
  if (args?.limit != null) params.set("limit", String(args.limit));
  if (args?.projectId) params.set("projectId", args.projectId);
  withIncludeArchive(params, args?.includeArchive);
  const qs = params.toString();
  const res = await fetch(`/api/activity${qs ? `?${qs}` : ""}`);
  const data = await parseJson<{ events: ActivityEventDTO[] }>(res);
  return data.events;
}

export async function downloadBackup(): Promise<void> {
  const res = await fetch("/api/export/backup");
  if (!res.ok) {
    await parseJson(res);
    return;
  }
  const blob = await res.blob();
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = /filename="([^"]+)"/.exec(disposition);
  const filename = match?.[1] ?? "founder-os-backup.json";
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

export async function fetchProjectMarkdown(projectId: string): Promise<{
  markdown: string;
  filename: string;
}> {
  const res = await fetch(projectPath(projectId, "export.md"));
  if (!res.ok) {
    await parseJson(res);
    return { markdown: "", filename: "project-founder-os.md" };
  }
  const markdown = await res.text();
  const disposition = res.headers.get("Content-Disposition") ?? "";
  const match = /filename="([^"]+)"/.exec(disposition);
  const filename = match?.[1] ?? "project-founder-os.md";
  return { markdown, filename };
}

export async function downloadProjectMarkdown(
  projectId: string,
  fallbackName = "project",
): Promise<void> {
  const { markdown, filename } = await fetchProjectMarkdown(projectId);
  const blob = new Blob([markdown], { type: "text/markdown;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename || `${fallbackName}-founder-os.md`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}


export async function fetchFounderProfile(): Promise<FounderProfileDTO> {
  const res = await fetch("/api/profile");
  const data = await parseJson<{ profile: FounderProfileDTO }>(res);
  return data.profile;
}

export async function updateFounderProfile(
  input: UpdateFounderProfileInput,
): Promise<FounderProfileDTO> {
  const res = await fetch("/api/profile", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ profile: FounderProfileDTO }>(res);
  return data.profile;
}


export async function uploadProfileAvatar(blob: Blob): Promise<FounderProfileDTO> {
  const form = new FormData();
  const type = blob.type || "image/webp";
  const ext =
    type === "image/png" ? "png" : type === "image/jpeg" ? "jpg" : "webp";
  form.append("file", blob, `avatar.${ext}`);
  const res = await fetch("/api/media/profile-avatar", {
    method: "PUT",
    body: form,
  });
  const data = await parseJson<{ profile: FounderProfileDTO }>(res);
  return data.profile;
}

export async function deleteProfileAvatar(): Promise<FounderProfileDTO> {
  const res = await fetch("/api/media/profile-avatar", { method: "DELETE" });
  const data = await parseJson<{ profile: FounderProfileDTO }>(res);
  return data.profile;
}

export async function uploadProjectIcon(
  projectId: string,
  blob: Blob,
): Promise<ProjectDTO> {
  const form = new FormData();
  const type = blob.type || "image/webp";
  const ext =
    type === "image/png" ? "png" : type === "image/jpeg" ? "jpg" : "webp";
  form.append("file", blob, `icon.${ext}`);
  const res = await fetch(
    `/api/projects/${encodeURIComponent(projectId)}/icon`,
    { method: "PUT", body: form },
  );
  const data = await parseJson<{ project: ProjectDTO }>(res);
  return data.project;
}

export async function deleteProjectIcon(projectId: string): Promise<ProjectDTO> {
  const res = await fetch(
    `/api/projects/${encodeURIComponent(projectId)}/icon`,
    { method: "DELETE" },
  );
  const data = await parseJson<{ project: ProjectDTO }>(res);
  return data.project;
}

export async function uploadProfileBackground(blob: Blob): Promise<FounderProfileDTO> {
  const form = new FormData();
  const type = blob.type || "image/webp";
  const ext =
    type === "video/mp4"
      ? "mp4"
      : type === "video/webm"
        ? "webm"
        : type === "image/png"
          ? "png"
          : type === "image/jpeg"
            ? "jpg"
            : "webp";
  form.append("file", blob, `background.${ext}`);
  const res = await fetch("/api/media/profile-background", {
    method: "PUT",
    body: form,
  });
  const data = await parseJson<{ profile: FounderProfileDTO }>(res);
  return data.profile;
}

export async function deleteProfileBackground(): Promise<FounderProfileDTO> {
  const res = await fetch("/api/media/profile-background", { method: "DELETE" });
  const data = await parseJson<{ profile: FounderProfileDTO }>(res);
  return data.profile;
}

export async function updateBackgroundFocal(input: {
  background_main_focal?: FocalPoint | null;
  background_sidebar_focal?: FocalPoint | null;
}): Promise<FounderProfileDTO> {
  const res = await fetch("/api/profile/background-focal", {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ profile: FounderProfileDTO }>(res);
  return data.profile;
}

export async function uploadProjectCover(
  projectId: string,
  blob: Blob,
): Promise<ProjectDTO> {
  const form = new FormData();
  const type = blob.type || "image/webp";
  const ext =
    type === "image/png" ? "png" : type === "image/jpeg" ? "jpg" : "webp";
  form.append("file", blob, `cover.${ext}`);
  const res = await fetch(
    `/api/projects/${encodeURIComponent(projectId)}/cover`,
    { method: "PUT", body: form },
  );
  const data = await parseJson<{ project: ProjectDTO }>(res);
  return data.project;
}

export async function deleteProjectCover(projectId: string): Promise<ProjectDTO> {
  const res = await fetch(
    `/api/projects/${encodeURIComponent(projectId)}/cover`,
    { method: "DELETE" },
  );
  const data = await parseJson<{ project: ProjectDTO }>(res);
  return data.project;
}

export async function fetchGlobalNotes(args?: {
  includeArchived?: boolean;
  archivedOnly?: boolean;
  limit?: number;
  labelId?: string | null;
}): Promise<GlobalNoteDTO[]> {
  const params = new URLSearchParams();
  if (args?.includeArchived) params.set("includeArchived", "1");
  if (args?.archivedOnly) params.set("archivedOnly", "1");
  if (args?.limit) params.set("limit", String(args.limit));
  if (args?.labelId) params.set("labelId", args.labelId);
  const q = params.toString();
  const res = await fetch(`/api/global-notes${q ? `?${q}` : ""}`);
  const data = await parseJson<{ notes: GlobalNoteDTO[] }>(res);
  return data.notes;
}

export async function createGlobalNote(
  input: CreateGlobalNoteInput,
): Promise<GlobalNoteDTO> {
  const res = await fetch("/api/global-notes", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ note: GlobalNoteDTO }>(res);
  return data.note;
}

export async function updateGlobalNote(
  id: string,
  input: UpdateGlobalNoteParsed,
): Promise<GlobalNoteDTO> {
  const res = await fetch(`/api/global-notes/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ note: GlobalNoteDTO }>(res);
  return data.note;
}

export async function deleteGlobalNote(id: string): Promise<GlobalNoteDTO | void> {
  const res = await fetch(`/api/global-notes/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  if (res.status === 204) {
    await parseJson<undefined>(res);
    return;
  }
  const data = await parseJson<{ note?: GlobalNoteDTO }>(res);
  return data.note;
}

export async function fetchInboxItems(args?: {
  status?: "OPEN" | "DONE";
}): Promise<InboxItemDTO[]> {
  const params = new URLSearchParams();
  if (args?.status) params.set("status", args.status);
  const q = params.toString();
  const res = await fetch(`/api/inbox${q ? `?${q}` : ""}`);
  const data = await parseJson<{ items: InboxItemDTO[] }>(res);
  return data.items;
}

export async function createInboxItem(
  input: CreateInboxItemParsed,
): Promise<InboxItemDTO> {
  const res = await fetch("/api/inbox", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ item: InboxItemDTO }>(res);
  return data.item;
}

export async function updateInboxItem(
  id: string,
  input: UpdateInboxItemParsed,
): Promise<InboxItemDTO> {
  const res = await fetch(`/api/inbox/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ item: InboxItemDTO }>(res);
  return data.item;
}

export async function deleteInboxItem(id: string): Promise<void> {
  const res = await fetch(`/api/inbox/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  await parseJson<undefined>(res);
}

export async function createProjectTask(
  projectId: string,
  title: string,
): Promise<TaskDTO> {
  const res = await fetch(
    `/api/projects/${encodeURIComponent(projectId)}/tasks`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ title }),
    },
  );
  const data = await parseJson<{ task: TaskDTO }>(res);
  return data.task;
}

export async function uploadGlobalNoteCover(
  noteId: string,
  blob: Blob,
): Promise<GlobalNoteDTO> {
  const form = new FormData();
  const type = blob.type || "image/webp";
  const ext =
    type === "image/png" ? "png" : type === "image/jpeg" ? "jpg" : "webp";
  form.append("file", blob, `cover.${ext}`);
  const res = await fetch(
    `/api/global-notes/${encodeURIComponent(noteId)}/cover`,
    { method: "PUT", body: form },
  );
  const data = await parseJson<{ note: GlobalNoteDTO }>(res);
  return data.note;
}

export async function deleteGlobalNoteCover(
  noteId: string,
): Promise<GlobalNoteDTO> {
  const res = await fetch(
    `/api/global-notes/${encodeURIComponent(noteId)}/cover`,
    { method: "DELETE" },
  );
  const data = await parseJson<{ note: GlobalNoteDTO }>(res);
  return data.note;
}

export async function fetchNoteLabels(): Promise<NoteLabelDTO[]> {
  const res = await fetch("/api/note-labels");
  const data = await parseJson<{ labels: NoteLabelDTO[] }>(res);
  return data.labels;
}

export async function createNoteLabel(
  input: CreateNoteLabelParsed,
): Promise<NoteLabelDTO> {
  const res = await fetch("/api/note-labels", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ label: NoteLabelDTO }>(res);
  return data.label;
}

export async function updateNoteLabel(
  id: string,
  input: UpdateNoteLabelParsed,
): Promise<NoteLabelDTO> {
  const res = await fetch(`/api/note-labels/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ label: NoteLabelDTO }>(res);
  return data.label;
}

export async function deleteNoteLabel(id: string): Promise<void> {
  const res = await fetch(`/api/note-labels/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  await parseJson<undefined>(res);
}


export async function fetchTrash(): Promise<{
  items: TrashItemDTO[];
  retentionDays: number;
  cleanup: string;
}> {
  const res = await fetch("/api/trash");
  return parseJson(res);
}

export async function restoreTrashItem(input: {
  kind: "note" | "task" | "project" | "prompt";
  id: string;
  project_id?: string | null;
}): Promise<void> {
  const res = await fetch("/api/trash/restore", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  await parseJson(res);
}

export async function permanentDeleteTrashItem(input: {
  kind: "note" | "task" | "project" | "prompt";
  id: string;
  project_id?: string | null;
}): Promise<void> {
  const res = await fetch("/api/trash/permanent", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  await parseJson(res);
}

export async function softDeleteProject(id: string): Promise<ProjectDTO> {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  const data = await parseJson<{ project: ProjectDTO }>(res);
  return data.project;
}

export async function softDeleteTask(
  projectId: string,
  taskId: string,
): Promise<TaskDTO> {
  const res = await fetch(
    `/api/projects/${encodeURIComponent(projectId)}/tasks/${encodeURIComponent(taskId)}`,
    { method: "DELETE" },
  );
  const data = await parseJson<{ task: TaskDTO }>(res);
  return data.task;
}


/* —— Prompt Lab —— */

export async function fetchPrompts(args?: {
  includeArchived?: boolean;
  archivedOnly?: boolean;
  pinned?: boolean;
  targetAi?: string | null;
  category?: string | null;
  tag?: string | null;
  tags?: string[] | null;
  collectionId?: string | null;
  uncategorized?: boolean;
  projectId?: string | null;
  unlinked?: boolean;
  q?: string | null;
  sort?: "updated" | "recent" | "most_used" | "title";
  limit?: number;
}): Promise<PromptDTO[]> {
  const params = new URLSearchParams();
  if (args?.includeArchived) params.set("includeArchived", "1");
  if (args?.archivedOnly) params.set("archivedOnly", "1");
  if (args?.pinned) params.set("pinned", "1");
  if (args?.targetAi) params.set("targetAi", args.targetAi);
  if (args?.category) params.set("category", args.category);
  if (args?.tag) params.set("tag", args.tag);
  if (args?.tags?.length) params.set("tags", args.tags.join(","));
  if (args?.collectionId) params.set("collectionId", args.collectionId);
  if (args?.uncategorized) params.set("uncategorized", "1");
  if (args?.projectId) params.set("projectId", args.projectId);
  if (args?.unlinked) params.set("unlinked", "1");
  if (args?.q) params.set("q", args.q);
  if (args?.sort) params.set("sort", args.sort);
  if (args?.limit) params.set("limit", String(args.limit));
  const qs = params.toString();
  const res = await fetch(`/api/prompts${qs ? `?${qs}` : ""}`);
  const data = await parseJson<{ prompts: PromptDTO[] }>(res);
  return data.prompts;
}

export async function fetchPrompt(id: string): Promise<PromptDTO> {
  const res = await fetch(`/api/prompts/${encodeURIComponent(id)}`);
  const data = await parseJson<{ prompt: PromptDTO }>(res);
  return data.prompt;
}

export async function createPrompt(
  input: CreatePromptInput | CreatePromptParsed,
): Promise<PromptDTO> {
  const res = await fetch("/api/prompts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ prompt: PromptDTO }>(res);
  return data.prompt;
}

export async function updatePrompt(
  id: string,
  input: UpdatePromptParsed & { snapshot?: boolean; source?: string },
): Promise<PromptDTO> {
  const res = await fetch(`/api/prompts/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ prompt: PromptDTO }>(res);
  return data.prompt;
}

export async function deletePrompt(id: string): Promise<PromptDTO> {
  const res = await fetch(`/api/prompts/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  const data = await parseJson<{ prompt: PromptDTO }>(res);
  return data.prompt;
}

export async function duplicatePrompt(id: string): Promise<PromptDTO> {
  const res = await fetch(
    `/api/prompts/${encodeURIComponent(id)}/duplicate`,
    { method: "POST" },
  );
  const data = await parseJson<{ prompt: PromptDTO }>(res);
  return data.prompt;
}

export async function recordPromptUse(
  id: string,
  kind: "use" | "copy" = "use",
): Promise<PromptDTO> {
  const res = await fetch(`/api/prompts/${encodeURIComponent(id)}/use`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kind }),
  });
  const data = await parseJson<{ prompt: PromptDTO }>(res);
  return data.prompt;
}

export async function fetchPromptCollections(): Promise<PromptCollectionDTO[]> {
  const res = await fetch("/api/prompts/collections");
  const data = await parseJson<{ collections: PromptCollectionDTO[] }>(res);
  return data.collections;
}

export async function createPromptCollection(
  input: CreatePromptCollectionParsed,
): Promise<PromptCollectionDTO> {
  const res = await fetch("/api/prompts/collections", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ collection: PromptCollectionDTO }>(res);
  return data.collection;
}

export async function updatePromptCollection(
  id: string,
  input: UpdatePromptCollectionParsed,
): Promise<PromptCollectionDTO> {
  const res = await fetch(`/api/prompts/collections/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ collection: PromptCollectionDTO }>(res);
  return data.collection;
}

export async function deletePromptCollection(id: string): Promise<void> {
  const res = await fetch(`/api/prompts/collections/${encodeURIComponent(id)}`, {
    method: "DELETE",
  });
  await parseJson<{ ok: boolean }>(res);
}

export async function fetchPromptTags(): Promise<string[]> {
  const res = await fetch("/api/prompts/tags");
  const data = await parseJson<{ tags: string[] }>(res);
  return data.tags;
}

export async function bulkPromptsAction(
  input: BulkPromptsParsed,
): Promise<{ affected: number }> {
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
  };
  if (input.action === "trash" || input.action === "restore") {
    headers["x-confirm-destructive"] = "1";
  }
  const res = await fetch("/api/prompts/bulk", {
    method: "POST",
    headers,
    body: JSON.stringify(input),
  });
  return parseJson<{ affected: number }>(res);
}

export async function fetchPromptVersions(
  promptId: string,
): Promise<PromptVersionDTO[]> {
  const res = await fetch(
    `/api/prompts/${encodeURIComponent(promptId)}/versions`,
  );
  const data = await parseJson<{ versions: PromptVersionDTO[] }>(res);
  return data.versions;
}

export async function createPromptVersionSnapshot(
  promptId: string,
  source = "manual",
): Promise<PromptVersionDTO> {
  const res = await fetch(
    `/api/prompts/${encodeURIComponent(promptId)}/versions`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source }),
    },
  );
  const data = await parseJson<{ version: PromptVersionDTO }>(res);
  return data.version;
}

export async function restorePromptVersion(
  promptId: string,
  versionId: string,
): Promise<PromptDTO> {
  const res = await fetch(
    `/api/prompts/${encodeURIComponent(promptId)}/versions/${encodeURIComponent(versionId)}/restore`,
    { method: "POST" },
  );
  const data = await parseJson<{ prompt: PromptDTO }>(res);
  return data.prompt;
}
