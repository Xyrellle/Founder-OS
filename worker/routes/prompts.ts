import {
  createPromptSchema,
  updatePromptSchema,
} from "../../src/lib/validation";
import {
  createPrompt,
  duplicatePrompt,
  getPrompt,
  hardDeletePrompt,
  listPrompts,
  softDeletePrompt,
  updatePrompt,
} from "../db/prompts";
import { methodNotAllowed, notFound, readJson, validationError } from "./http";

export async function handlePrompts(
  request: Request,
  env: Env,
  parts: string[],
): Promise<Response> {
  // parts: ["prompts"] | ["prompts", id] | ["prompts", id, "duplicate"]
  if (parts[0] !== "prompts") {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (parts.length === 1) {
    if (request.method === "GET") {
      const url = new URL(request.url);
      const includeArchived = url.searchParams.get("includeArchived") === "1";
      const archivedOnly = url.searchParams.get("archivedOnly") === "1";
      const pinned = url.searchParams.get("pinned") === "1";
      const targetAi = url.searchParams.get("targetAi");
      const category = url.searchParams.get("category");
      const tag = url.searchParams.get("tag");
      const q = url.searchParams.get("q");
      const limitRaw = url.searchParams.get("limit");
      let limit = 200;
      if (limitRaw != null) {
        const n = Number(limitRaw);
        if (Number.isFinite(n) && n > 0) limit = Math.min(Math.floor(n), 500);
      }
      const prompts = await listPrompts(env.DB, {
        includeArchived,
        archivedOnly,
        pinned: pinned || undefined,
        targetAi: targetAi || null,
        category: category || null,
        tag: tag || null,
        q: q || null,
        limit,
      });
      return Response.json({ prompts });
    }
    if (request.method === "POST") {
      const parsedBody = await readJson(request);
      if (!parsedBody.ok) return parsedBody.response;
      const parsed = createPromptSchema.safeParse(parsedBody.body);
      if (!parsed.success) return validationError(parsed.error.flatten());
      const prompt = await createPrompt(env.DB, parsed.data);
      return Response.json({ prompt }, { status: 201 });
    }
    return methodNotAllowed();
  }

  const id = parts[1]!;
  if (parts.length === 3 && parts[2] === "duplicate") {
    if (request.method !== "POST") return methodNotAllowed();
    const prompt = await duplicatePrompt(env.DB, id);
    if (!prompt) return notFound("Prompt");
    return Response.json({ prompt }, { status: 201 });
  }

  if (parts.length !== 2) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (request.method === "GET") {
    const prompt = await getPrompt(env.DB, id);
    if (!prompt || prompt.deleted_at) return notFound("Prompt");
    return Response.json({ prompt });
  }

  if (request.method === "PATCH") {
    const parsedBody = await readJson(request);
    if (!parsedBody.ok) return parsedBody.response;
    const parsed = updatePromptSchema.safeParse(parsedBody.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    const prompt = await updatePrompt(env.DB, id, parsed.data);
    if (!prompt) return notFound("Prompt");
    return Response.json({ prompt });
  }

  if (request.method === "DELETE") {
    const prompt = await softDeletePrompt(env.DB, id);
    if (!prompt) return notFound("Prompt");
    return Response.json({ prompt });
  }

  return methodNotAllowed();
}

/** Permanent delete used by trash route. */
export async function permanentDeletePrompt(
  env: Env,
  id: string,
): Promise<boolean> {
  return hardDeletePrompt(env.DB, id);
}
