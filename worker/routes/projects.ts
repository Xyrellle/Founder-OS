import {
  createProjectSchema,
  updateProjectSchema,
} from "../../src/lib/validation";
import * as projectsDb from "../db/projects";

export async function handleProjects(
  request: Request,
  env: Env,
  pathParts: string[],
): Promise<Response> {
  // pathParts: ["projects"] or ["projects", ":id"]
  const id = pathParts[1];

  if (request.method === "GET" && !id) {
    const projects = await projectsDb.listProjects(env.DB);
    return Response.json({ projects });
  }

  if (request.method === "POST" && !id) {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = createProjectSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 },
      );
    }
    const project = await projectsDb.createProject(env.DB, parsed.data);
    return Response.json({ project }, { status: 201 });
  }

  if (request.method === "GET" && id) {
    const project = await projectsDb.getProject(env.DB, id);
    if (!project) {
      return Response.json({ error: "Project not found" }, { status: 404 });
    }
    return Response.json({ project });
  }

  if (request.method === "PATCH" && id) {
    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return Response.json({ error: "Invalid JSON body" }, { status: 400 });
    }
    const parsed = updateProjectSchema.safeParse(body);
    if (!parsed.success) {
      return Response.json(
        { error: "Validation failed", details: parsed.error.flatten() },
        { status: 400 },
      );
    }
    if (Object.keys(parsed.data).length === 0) {
      return Response.json({ error: "No fields to update" }, { status: 400 });
    }
    const project = await projectsDb.updateProject(env.DB, id, parsed.data);
    if (!project) {
      return Response.json({ error: "Project not found" }, { status: 404 });
    }
    return Response.json({ project });
  }

  return Response.json({ error: "Method not allowed" }, { status: 405 });
}
