import {
  isMaterialNoteEdit,
  planProjectPatchEvents,
  planTaskStatusEvents,
} from "../../src/lib/activity";
import { guardPatchLifecycle } from "../../src/lib/domain";
import {
  createCheckpointSchema,
  createDecisionSchema,
  createLinkSchema,
  createNoteSchema,
  createProjectSchema,
  createTaskSchema,
  pauseProjectSchema,
  reopenProjectSchema,
  resumeProjectSchema,
  updateLinkSchema,
  updateNoteSchema,
  updateProjectSchema,
  updateTaskSchema,
} from "../../src/lib/validation";
import * as activityDb from "../db/activity";
import * as projectsDb from "../db/projects";
import * as decisionsDb from "../db/decisions";
import * as notesDb from "../db/notes";
import * as linksDb from "../db/links";
import * as checkpointsDb from "../db/checkpoints";
import * as tasksDb from "../db/tasks";
import { buildProjectMarkdownExport } from "../db/export";
import { slugFilename } from "../../src/lib/projectExchange";
import {
  methodNotAllowed,
  notFound,
  readJson,
  validationError,
} from "./http";
import { handleProjectCover, handleProjectIcon } from "./media";

async function ensureProject(
  env: Env,
  id: string,
): Promise<Response | null> {
  const project = await projectsDb.getProject(env.DB, id);
  if (!project) return notFound("Project");
  return null;
}

export async function handleProjects(
  request: Request,
  env: Env,
  pathParts: string[],
  opts?: { includeArchive?: boolean },
): Promise<Response> {
  // pathParts: ["projects"] | ["projects", ":id"] | ["projects", ":id", resource, ...]
  const id = pathParts[1];
  const resource = pathParts[2];
  const resourceId = pathParts[3];
  const action = pathParts[4];
  const includeArchive = opts?.includeArchive ?? false;

  if (!id) {
    if (request.method === "GET") {
      const projects = await projectsDb.listProjects(env.DB, { includeArchive });
      return Response.json({ projects });
    }
    if (request.method === "POST") {
      const json = await readJson(request);
      if (!json.ok) return json.response;
      const parsed = createProjectSchema.safeParse(json.body);
      if (!parsed.success) return validationError(parsed.error.flatten());
      const project = await projectsDb.createProject(env.DB, parsed.data);
      await activityDb.insertActivityEvent(env.DB, {
        projectId: project.id,
        eventType: "project.created",
        summary: `Created project “${project.name}”`,
        metadata: { lifecycle_state: project.lifecycle_state },
      });
      return Response.json({ project }, { status: 201 });
    }
    return methodNotAllowed();
  }

  if (resource === "icon" && !resourceId) {
    return handleProjectIcon(request, env, id);
  }

  if (resource === "cover" && !resourceId) {
    return handleProjectCover(request, env, id);
  }

  if (!resource) {
    if (request.method === "GET") {
      const project = await projectsDb.getProject(env.DB, id);
      if (!project || project.deleted_at) return notFound("Project");
      return Response.json({ project });
    }
    if (request.method === "DELETE") {
      const project = await projectsDb.softDeleteProject(env.DB, id);
      if (!project) return notFound("Project");
      return Response.json({ project });
    }
    if (request.method === "PATCH") {
      const json = await readJson(request);
      if (!json.ok) return json.response;
      const parsed = updateProjectSchema.safeParse(json.body);
      if (!parsed.success) return validationError(parsed.error.flatten());
      if (Object.keys(parsed.data).length === 0) {
        return Response.json({ error: "No fields to update" }, { status: 400 });
      }
      // Pause/close/reopen must use dedicated endpoints (confirmation + activity).
      const before = await projectsDb.getProject(env.DB, id);
      if (!before) return notFound("Project");
      const lifecycleGuard = guardPatchLifecycle({
        requestedLifecycle: parsed.data.lifecycle_state,
        currentLifecycle: before.lifecycle_state,
      });
      if (!lifecycleGuard.ok) {
        return Response.json({ error: lifecycleGuard.error }, { status: 400 });
      }
      const project = await projectsDb.updateProject(env.DB, id, parsed.data);
      if (!project) return notFound("Project");
      const events = planProjectPatchEvents(
        {
          name: before.name,
          lifecycle_state: before.lifecycle_state,
          needs_attention: before.needs_attention,
          next_action: before.next_action,
        },
        {
          name: project.name,
          lifecycle_state: project.lifecycle_state,
          needs_attention: project.needs_attention,
          next_action: project.next_action,
        },
      );
      await activityDb.logActivityEvents(env.DB, project.id, events);
      return Response.json({ project });
    }
    return methodNotAllowed();
  }

  const missing = await ensureProject(env, id);
  if (missing) return missing;

  if (resource === "export.md" && !resourceId) {
    if (request.method !== "GET") return methodNotAllowed();
    const result = await buildProjectMarkdownExport(env.DB, id);
    if (!result) return notFound("Project");
    const filename = slugFilename(result.project.name);
    return new Response(result.markdown, {
      status: 200,
      headers: {
        "Content-Type": "text/markdown; charset=utf-8",
        "Content-Disposition": `attachment; filename="${filename}"`,
      },
    });
  }

  if (resource === "pause" && !resourceId) {
    if (request.method !== "POST") return methodNotAllowed();
    const json = await readJson(request);
    if (!json.ok) return json.response;
    const parsed = pauseProjectSchema.safeParse(json.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    const result = await checkpointsDb.pauseProject(env.DB, id, parsed.data);
    if ("error" in result) {
      return Response.json({ error: result.error }, { status: result.status });
    }
    await activityDb.insertActivityEvent(env.DB, {
      projectId: id,
      eventType: "checkpoint.created",
      summary: `Checkpoint created while pausing “${result.project.name}”`,
      metadata: { checkpoint_id: result.checkpoint.id, via: "pause" },
    });
    await activityDb.insertActivityEvent(env.DB, {
      projectId: id,
      eventType: "project.paused",
      summary: `Paused project “${result.project.name}”`,
      metadata: { checkpoint_id: result.checkpoint.id },
    });
    return Response.json(result);
  }

  if (resource === "resume" && !resourceId) {
    if (request.method !== "POST") return methodNotAllowed();
    const json = await readJson(request);
    if (!json.ok) return json.response;
    const parsed = resumeProjectSchema.safeParse(json.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    const result = await checkpointsDb.resumeProject(env.DB, id, parsed.data);
    if ("error" in result) {
      return Response.json({ error: result.error }, { status: result.status });
    }
    await activityDb.insertActivityEvent(env.DB, {
      projectId: id,
      eventType: "project.resumed",
      summary: `Resumed project “${result.name}” as ${result.lifecycle_state}`,
      metadata: { lifecycle_state: result.lifecycle_state },
    });
    return Response.json({ project: result });
  }

  if (resource === "close" && !resourceId) {
    if (request.method !== "POST") return methodNotAllowed();
    const before = await projectsDb.getProject(env.DB, id);
    if (!before) return notFound("Project");
    const result = await projectsDb.closeProject(env.DB, id);
    if ("error" in result) {
      return Response.json({ error: result.error }, { status: result.status });
    }
    await activityDb.insertActivityEvent(env.DB, {
      projectId: id,
      eventType: "project.closed",
      summary: `Closed project “${result.name}”`,
      metadata: {
        from: before.lifecycle_state,
        to: result.lifecycle_state,
      },
    });
    return Response.json({ project: result });
  }

  if (resource === "reopen" && !resourceId) {
    if (request.method !== "POST") return methodNotAllowed();
    const json = await readJson(request);
    if (!json.ok) return json.response;
    const parsed = reopenProjectSchema.safeParse(json.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    const before = await projectsDb.getProject(env.DB, id);
    if (!before) return notFound("Project");
    const result = await projectsDb.reopenProject(
      env.DB,
      id,
      parsed.data.lifecycle_state,
    );
    if ("error" in result) {
      return Response.json({ error: result.error }, { status: result.status });
    }
    await activityDb.insertActivityEvent(env.DB, {
      projectId: id,
      eventType: "project.reopened",
      summary: `Reopened project “${result.name}” as ${result.lifecycle_state}`,
      metadata: {
        from: before.lifecycle_state,
        to: result.lifecycle_state,
      },
    });
    return Response.json({ project: result });
  }

  if (resource === "decisions") {
    return handleDecisions(request, env, id, resourceId);
  }
  if (resource === "notes") {
    return handleNotes(request, env, id, resourceId);
  }
  if (resource === "links") {
    return handleLinks(request, env, id, resourceId);
  }
  if (resource === "checkpoints") {
    return handleCheckpoints(request, env, id, resourceId);
  }
  if (resource === "tasks") {
    return handleTasks(request, env, id, resourceId, action);
  }

  return notFound();
}

async function handleDecisions(
  request: Request,
  env: Env,
  projectId: string,
  decisionId?: string,
): Promise<Response> {
  if (!decisionId) {
    if (request.method === "GET") {
      const decisions = await decisionsDb.listDecisions(env.DB, projectId);
      return Response.json({ decisions });
    }
    if (request.method === "POST") {
      const json = await readJson(request);
      if (!json.ok) return json.response;
      const parsed = createDecisionSchema.safeParse(json.body);
      if (!parsed.success) return validationError(parsed.error.flatten());
      const supersedesId = parsed.data.supersedes_decision_id;
      const result = await decisionsDb.createDecision(
        env.DB,
        projectId,
        parsed.data,
      );
      if ("error" in result) {
        return Response.json({ error: result.error }, { status: result.status });
      }
      if (supersedesId) {
        await activityDb.insertActivityEvent(env.DB, {
          projectId,
          eventType: "decision.superseded",
          summary: `Superseded decision ${supersedesId}`,
          metadata: {
            superseded_id: supersedesId,
            new_decision_id: result.decision.id,
          },
        });
      }
      await activityDb.insertActivityEvent(env.DB, {
        projectId,
        eventType: "decision.created",
        summary: `Created decision “${result.decision.title}”`,
        metadata: {
          decision_id: result.decision.id,
          supersedes_decision_id: result.decision.supersedes_decision_id,
        },
      });
      return Response.json(result, { status: 201 });
    }
    return methodNotAllowed();
  }

  if (request.method === "GET") {
    const decision = await decisionsDb.getDecision(
      env.DB,
      projectId,
      decisionId,
    );
    if (!decision) return notFound("Decision");
    return Response.json({ decision });
  }
  return methodNotAllowed();
}

async function handleNotes(
  request: Request,
  env: Env,
  projectId: string,
  noteId?: string,
): Promise<Response> {
  if (!noteId) {
    if (request.method === "GET") {
      const notes = await notesDb.listNotes(env.DB, projectId);
      return Response.json({ notes });
    }
    if (request.method === "POST") {
      const json = await readJson(request);
      if (!json.ok) return json.response;
      const parsed = createNoteSchema.safeParse(json.body);
      if (!parsed.success) return validationError(parsed.error.flatten());
      const note = await notesDb.createNote(env.DB, projectId, parsed.data);
      await activityDb.insertActivityEvent(env.DB, {
        projectId,
        eventType: "note.created",
        summary: `Created note${note.title ? ` “${note.title}”` : ""}`,
        metadata: { note_id: note.id, kind: note.kind },
      });
      return Response.json({ note }, { status: 201 });
    }
    return methodNotAllowed();
  }

  if (request.method === "PATCH") {
    const json = await readJson(request);
    if (!json.ok) return json.response;
    const parsed = updateNoteSchema.safeParse(json.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    if (Object.keys(parsed.data).length === 0) {
      return Response.json({ error: "No fields to update" }, { status: 400 });
    }
    const before = await notesDb.getNote(env.DB, projectId, noteId);
    if (!before) return notFound("Note");
    const note = await notesDb.updateNote(
      env.DB,
      projectId,
      noteId,
      parsed.data,
    );
    if (!note) return notFound("Note");
    if (
      isMaterialNoteEdit(
        { title: before.title, body: before.body, kind: before.kind },
        { title: note.title, body: note.body, kind: note.kind },
      )
    ) {
      await activityDb.insertActivityEvent(env.DB, {
        projectId,
        eventType: "note.materially_edited",
        summary: `Edited note${note.title ? ` “${note.title}”` : ""}`,
        metadata: { note_id: note.id },
      });
    }
    return Response.json({ note });
  }
  return methodNotAllowed();
}

async function handleLinks(
  request: Request,
  env: Env,
  projectId: string,
  linkId?: string,
): Promise<Response> {
  if (!linkId) {
    if (request.method === "GET") {
      const links = await linksDb.listLinks(env.DB, projectId);
      return Response.json({ links });
    }
    if (request.method === "POST") {
      const json = await readJson(request);
      if (!json.ok) return json.response;
      const parsed = createLinkSchema.safeParse(json.body);
      if (!parsed.success) return validationError(parsed.error.flatten());
      const link = await linksDb.createLink(env.DB, projectId, parsed.data);
      await activityDb.insertActivityEvent(env.DB, {
        projectId,
        eventType: "link.added",
        summary: `Added link ${link.label ?? link.kind}`,
        metadata: { link_id: link.id, kind: link.kind },
      });
      return Response.json({ link }, { status: 201 });
    }
    return methodNotAllowed();
  }

  if (request.method === "PATCH") {
    const json = await readJson(request);
    if (!json.ok) return json.response;
    const parsed = updateLinkSchema.safeParse(json.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    if (Object.keys(parsed.data).length === 0) {
      return Response.json({ error: "No fields to update" }, { status: 400 });
    }
    const link = await linksDb.updateLink(
      env.DB,
      projectId,
      linkId,
      parsed.data,
    );
    if (!link) return notFound("Link");
    return Response.json({ link });
  }

  if (request.method === "DELETE") {
    const existing = await linksDb.getLink(env.DB, projectId, linkId);
    if (!existing) return notFound("Link");
    const ok = await linksDb.deleteLink(env.DB, projectId, linkId);
    if (!ok) return notFound("Link");
    await activityDb.insertActivityEvent(env.DB, {
      projectId,
      eventType: "link.removed",
      summary: `Removed link ${existing.label ?? existing.kind}`,
      metadata: { link_id: existing.id, kind: existing.kind },
    });
    return new Response(null, { status: 204 });
  }
  return methodNotAllowed();
}

async function handleCheckpoints(
  request: Request,
  env: Env,
  projectId: string,
  checkpointId?: string,
): Promise<Response> {
  if (checkpointId) return methodNotAllowed();
  if (request.method === "GET") {
    const checkpoints = await checkpointsDb.listCheckpoints(env.DB, projectId);
    return Response.json({ checkpoints });
  }
  if (request.method === "POST") {
    const json = await readJson(request);
    if (!json.ok) return json.response;
    const parsed = createCheckpointSchema.safeParse(json.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    const checkpoint = await checkpointsDb.createCheckpoint(
      env.DB,
      projectId,
      parsed.data,
    );
    await activityDb.insertActivityEvent(env.DB, {
      projectId,
      eventType: "checkpoint.created",
      summary: checkpoint.summary
        ? `Checkpoint: ${checkpoint.summary.slice(0, 120)}`
        : "Checkpoint created",
      metadata: { checkpoint_id: checkpoint.id },
    });
    return Response.json({ checkpoint }, { status: 201 });
  }
  return methodNotAllowed();
}

async function handleTasks(
  request: Request,
  env: Env,
  projectId: string,
  taskId?: string,
  action?: string,
): Promise<Response> {
  if (!taskId) {
    if (request.method === "GET") {
      const tasks = await tasksDb.listTasks(env.DB, projectId);
      return Response.json({ tasks });
    }
    if (request.method === "POST") {
      const json = await readJson(request);
      if (!json.ok) return json.response;
      const parsed = createTaskSchema.safeParse(json.body);
      if (!parsed.success) return validationError(parsed.error.flatten());
      const task = await tasksDb.createTask(env.DB, projectId, parsed.data);
      await activityDb.insertActivityEvent(env.DB, {
        projectId,
        eventType: "task.created",
        summary: `Created task “${task.title}”`,
        metadata: { task_id: task.id, status: task.status },
      });
      if (task.status === "DONE") {
        await activityDb.insertActivityEvent(env.DB, {
          projectId,
          eventType: "task.completed",
          summary: `Completed task “${task.title}”`,
          metadata: { task_id: task.id, via: "create" },
        });
      }
      return Response.json({ task }, { status: 201 });
    }
    return methodNotAllowed();
  }

  if (action === "promote-to-next-action") {
    if (request.method !== "POST") return methodNotAllowed();
    const result = await tasksDb.promoteTaskToNextAction(
      env.DB,
      projectId,
      taskId,
    );
    if ("error" in result) {
      return Response.json({ error: result.error }, { status: result.status });
    }
    await activityDb.insertActivityEvent(env.DB, {
      projectId,
      eventType: "task.promoted_to_next_action",
      summary: `Promoted task “${result.task.title}” to next action`,
      metadata: { task_id: result.task.id },
    });
    await activityDb.insertActivityEvent(env.DB, {
      projectId,
      eventType: "project.next_action_changed",
      summary: `Next action updated on “${result.project.name}”`,
      metadata: {
        to: result.project.next_action,
        via: "promote-to-next-action",
        task_id: result.task.id,
      },
    });
    return Response.json(result);
  }

  if (action) return notFound();

  if (request.method === "PATCH") {
    const json = await readJson(request);
    if (!json.ok) return json.response;
    const parsed = updateTaskSchema.safeParse(json.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    if (Object.keys(parsed.data).length === 0) {
      return Response.json({ error: "No fields to update" }, { status: 400 });
    }
    const before = await tasksDb.getTask(env.DB, projectId, taskId);
    if (!before) return notFound("Task");
    const task = await tasksDb.updateTask(
      env.DB,
      projectId,
      taskId,
      parsed.data,
    );
    if (!task) return notFound("Task");
    const statusEvent = planTaskStatusEvents(
      before.status,
      task.status,
      task.title,
    );
    if (statusEvent) {
      await activityDb.logActivityEvents(env.DB, projectId, [
        {
          ...statusEvent,
          metadata: { ...statusEvent.metadata, task_id: task.id },
        },
      ]);
    }
    return Response.json({ task });
  }
  if (request.method === "DELETE") {
    const task = await tasksDb.softDeleteTask(env.DB, projectId, taskId);
    if (!task) return notFound("Task");
    return Response.json({ task });
  }
  return methodNotAllowed();
}
