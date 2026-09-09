import {
  createCheckpointSchema,
  createDecisionSchema,
  createLinkSchema,
  createNoteSchema,
  createProjectSchema,
  createTaskSchema,
  pauseProjectSchema,
  resumeProjectSchema,
  updateLinkSchema,
  updateNoteSchema,
  updateProjectSchema,
  updateTaskSchema,
} from "../../src/lib/validation";
import * as projectsDb from "../db/projects";
import * as decisionsDb from "../db/decisions";
import * as notesDb from "../db/notes";
import * as linksDb from "../db/links";
import * as checkpointsDb from "../db/checkpoints";
import * as tasksDb from "../db/tasks";
import {
  methodNotAllowed,
  notFound,
  readJson,
  validationError,
} from "./http";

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
): Promise<Response> {
  // pathParts: ["projects"] | ["projects", ":id"] | ["projects", ":id", resource, ...]
  const id = pathParts[1];
  const resource = pathParts[2];
  const resourceId = pathParts[3];
  const action = pathParts[4];

  if (!id) {
    if (request.method === "GET") {
      const projects = await projectsDb.listProjects(env.DB);
      return Response.json({ projects });
    }
    if (request.method === "POST") {
      const json = await readJson(request);
      if (!json.ok) return json.response;
      const parsed = createProjectSchema.safeParse(json.body);
      if (!parsed.success) return validationError(parsed.error.flatten());
      const project = await projectsDb.createProject(env.DB, parsed.data);
      return Response.json({ project }, { status: 201 });
    }
    return methodNotAllowed();
  }

  if (!resource) {
    if (request.method === "GET") {
      const project = await projectsDb.getProject(env.DB, id);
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
      // Pause must go through /pause so a checkpoint is required.
      if (parsed.data.lifecycle_state === "PAUSED") {
        return Response.json(
          {
            error:
              "Use POST /api/projects/:id/pause with checkpoint fields to pause",
          },
          { status: 400 },
        );
      }
      const project = await projectsDb.updateProject(env.DB, id, parsed.data);
      if (!project) return notFound("Project");
      return Response.json({ project });
    }
    return methodNotAllowed();
  }

  const missing = await ensureProject(env, id);
  if (missing) return missing;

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
      const result = await decisionsDb.createDecision(
        env.DB,
        projectId,
        parsed.data,
      );
      if ("error" in result) {
        return Response.json({ error: result.error }, { status: result.status });
      }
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
    const note = await notesDb.updateNote(
      env.DB,
      projectId,
      noteId,
      parsed.data,
    );
    if (!note) return notFound("Note");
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
    const ok = await linksDb.deleteLink(env.DB, projectId, linkId);
    if (!ok) return notFound("Link");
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
    const task = await tasksDb.updateTask(
      env.DB,
      projectId,
      taskId,
      parsed.data,
    );
    if (!task) return notFound("Task");
    return Response.json({ task });
  }
  return methodNotAllowed();
}
