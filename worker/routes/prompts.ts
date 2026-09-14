import {
  bulkPromptsSchema,
  createPromptCollectionSchema,
  createPromptSchema,
  updatePromptCollectionSchema,
  updatePromptSchema,
} from "../../src/lib/validation";
import {
  bulkPrompts,
  createCollection,
  createPrompt,
  deleteCollection,
  duplicatePrompt,
  getPrompt,
  getVersion,
  hardDeletePrompt,
  insertVersionSnapshot,
  listAllPromptTags,
  listCollections,
  listPrompts,
  listVersions,
  recordPromptUse,
  restoreVersion,
  softDeletePrompt,
  updateCollection,
  updatePrompt,
} from "../db/prompts";
import { methodNotAllowed, notFound, readJson, validationError } from "./http";

export async function handlePrompts(
  request: Request,
  env: Env,
  parts: string[],
): Promise<Response> {
  // parts:
  // ["prompts"]
  // ["prompts", "collections"] | ["prompts", "collections", id]
  // ["prompts", "tags"]
  // ["prompts", "bulk"]
  // ["prompts", id]
  // ["prompts", id, "duplicate" | "use" | "versions" | "versions", versionId, "restore"]
  if (parts[0] !== "prompts") {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  // /api/prompts/tags
  if (parts.length === 2 && parts[1] === "tags") {
    if (request.method !== "GET") return methodNotAllowed();
    const tags = await listAllPromptTags(env.DB);
    return Response.json({ tags });
  }

  // /api/prompts/bulk
  if (parts.length === 2 && parts[1] === "bulk") {
    if (request.method !== "POST") return methodNotAllowed();
    const parsedBody = await readJson(request);
    if (!parsedBody.ok) return parsedBody.response;
    const parsed = bulkPromptsSchema.safeParse(parsedBody.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    if (
      (parsed.data.action === "trash" || parsed.data.action === "restore") &&
      request.headers.get("x-confirm-destructive") !== "1"
    ) {
      return Response.json(
        { error: "Destructive bulk action requires confirmation header" },
        { status: 400 },
      );
    }
    const result = await bulkPrompts(env.DB, parsed.data);
    return Response.json(result);
  }

  // /api/prompts/collections[...]
  if (parts[1] === "collections") {
    return handleCollections(request, env, parts.slice(1));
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
      const tagsRaw = url.searchParams.get("tags");
      const tags = tagsRaw
        ? tagsRaw
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
        : null;
      const collectionId = url.searchParams.get("collectionId");
      const uncategorized = url.searchParams.get("uncategorized") === "1";
      const projectId = url.searchParams.get("projectId");
      const unlinked = url.searchParams.get("unlinked") === "1";
      const q = url.searchParams.get("q");
      const sortRaw = url.searchParams.get("sort");
      const sort =
        sortRaw === "recent" ||
        sortRaw === "most_used" ||
        sortRaw === "title" ||
        sortRaw === "updated"
          ? sortRaw
          : "updated";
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
        tags,
        collectionId: collectionId || null,
        uncategorized: uncategorized || undefined,
        projectId: projectId || null,
        unlinked: unlinked || undefined,
        q: q || null,
        sort,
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

  // /api/prompts/:id/duplicate
  if (parts.length === 3 && parts[2] === "duplicate") {
    if (request.method !== "POST") return methodNotAllowed();
    const prompt = await duplicatePrompt(env.DB, id);
    if (!prompt) return notFound("Prompt");
    return Response.json({ prompt }, { status: 201 });
  }

  // /api/prompts/:id/use  { kind: "use" | "copy" }
  if (parts.length === 3 && parts[2] === "use") {
    if (request.method !== "POST") return methodNotAllowed();
    const parsedBody = await readJson(request);
    if (!parsedBody.ok) return parsedBody.response;
    const kind =
      (parsedBody.body as { kind?: string })?.kind === "copy" ? "copy" : "use";
    const prompt = await recordPromptUse(env.DB, id, kind);
    if (!prompt) return notFound("Prompt");
    return Response.json({ prompt });
  }

  // /api/prompts/:id/versions
  if (parts.length === 3 && parts[2] === "versions") {
    if (request.method === "GET") {
      const prompt = await getPrompt(env.DB, id);
      if (!prompt || prompt.deleted_at) return notFound("Prompt");
      const versions = await listVersions(env.DB, id);
      return Response.json({ versions });
    }
    if (request.method === "POST") {
      // Explicit snapshot (e.g. before enhance replace)
      const prompt = await getPrompt(env.DB, id);
      if (!prompt || prompt.deleted_at) return notFound("Prompt");
      const parsedBody = await readJson(request);
      const source =
        parsedBody.ok &&
        typeof (parsedBody.body as { source?: string })?.source === "string"
          ? (parsedBody.body as { source: string }).source.slice(0, 40)
          : "manual";
      const version = await insertVersionSnapshot(env.DB, id, source);
      return Response.json({ version }, { status: 201 });
    }
    return methodNotAllowed();
  }

  // /api/prompts/:id/versions/:versionId/restore
  if (
    parts.length === 5 &&
    parts[2] === "versions" &&
    parts[4] === "restore"
  ) {
    if (request.method !== "POST") return methodNotAllowed();
    const versionId = parts[3]!;
    const version = await getVersion(env.DB, versionId);
    if (!version || version.prompt_id !== id) return notFound("Version");
    const prompt = await restoreVersion(env.DB, id, versionId);
    if (!prompt) return notFound("Prompt");
    return Response.json({ prompt });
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
    const body = parsedBody.body as Record<string, unknown>;
    const snapshot =
      body.snapshot === false
        ? false
        : body.snapshot === true
          ? true
          : undefined;
    const source =
      typeof body.source === "string" ? body.source.slice(0, 40) : undefined;
    const { snapshot: _s, source: _src, ...rest } = body;
    const parsed = updatePromptSchema.safeParse(rest);
    if (!parsed.success) return validationError(parsed.error.flatten());
    const prompt = await updatePrompt(env.DB, id, parsed.data, {
      snapshot,
      source,
    });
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

async function handleCollections(
  request: Request,
  env: Env,
  parts: string[],
): Promise<Response> {
  // parts: ["collections"] | ["collections", id]
  if (parts.length === 1) {
    if (request.method === "GET") {
      const collections = await listCollections(env.DB);
      return Response.json({ collections });
    }
    if (request.method === "POST") {
      const parsedBody = await readJson(request);
      if (!parsedBody.ok) return parsedBody.response;
      const parsed = createPromptCollectionSchema.safeParse(parsedBody.body);
      if (!parsed.success) return validationError(parsed.error.flatten());
      const collection = await createCollection(env.DB, parsed.data);
      return Response.json({ collection }, { status: 201 });
    }
    return methodNotAllowed();
  }

  if (parts.length !== 2) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }
  const id = parts[1]!;

  if (request.method === "PATCH") {
    const parsedBody = await readJson(request);
    if (!parsedBody.ok) return parsedBody.response;
    const parsed = updatePromptCollectionSchema.safeParse(parsedBody.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    const collection = await updateCollection(env.DB, id, parsed.data);
    if (!collection) return notFound("Collection");
    return Response.json({ collection });
  }

  if (request.method === "DELETE") {
    const ok = await deleteCollection(env.DB, id);
    if (!ok) return notFound("Collection");
    return Response.json({ ok: true });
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
