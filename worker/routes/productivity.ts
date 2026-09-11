import {
  createGlobalNoteSchema,
  createInboxItemSchema,
  createNoteLabelSchema,
  updateBackgroundFocalSchema,
  updateGlobalNoteSchema,
  updateInboxItemSchema,
  updateNoteLabelSchema,
} from "../../src/lib/validation";
import * as globalNotesDb from "../db/globalNotes";
import * as inboxDb from "../db/inbox";
import * as noteLabelsDb from "../db/noteLabels";
import { updateBackgroundFocal } from "../db/profile";
import { methodNotAllowed, notFound, readJson, validationError } from "./http";

function focalToStore(
  v: { x: number; y: number; zoom: number } | null | undefined,
): string | null | undefined {
  if (v === undefined) return undefined;
  if (v === null) return null;
  return JSON.stringify({ x: v.x, y: v.y, zoom: v.zoom });
}

export async function handleBackgroundFocal(
  request: Request,
  env: Env,
): Promise<Response> {
  if (request.method !== "PATCH") return methodNotAllowed();
  const json = await readJson(request);
  if (!json.ok) return json.response;
  const parsed = updateBackgroundFocalSchema.safeParse(json.body);
  if (!parsed.success) return validationError(parsed.error.flatten());
  const profile = await updateBackgroundFocal(env.DB, {
    background_main_focal: focalToStore(parsed.data.background_main_focal),
    background_sidebar_focal: focalToStore(
      parsed.data.background_sidebar_focal,
    ),
  });
  return Response.json({ profile });
}

export async function handleGlobalNotes(
  request: Request,
  env: Env,
  parts: string[],
): Promise<Response> {
  // parts: ["global-notes"] | ["global-notes", ":id"] | ["global-notes", ":id", "cover"]
  const id = parts[1];

  if (!id) {
    if (request.method === "GET") {
      const url = new URL(request.url);
      const includeArchived = url.searchParams.get("includeArchived") === "1";
      const archivedOnly = url.searchParams.get("archivedOnly") === "1";
      const labelId = url.searchParams.get("labelId");
      const limitRaw = url.searchParams.get("limit");
      let limit = 200;
      if (limitRaw != null) {
        const n = Number(limitRaw);
        if (!Number.isFinite(n) || n < 1) {
          return Response.json(
            { error: "limit must be a positive integer" },
            { status: 400 },
          );
        }
        limit = Math.min(Math.floor(n), 500);
      }
      const notes = await globalNotesDb.listGlobalNotes(env.DB, {
        includeArchived,
        archivedOnly,
        limit,
        labelId: labelId || null,
      });
      return Response.json({ notes });
    }
    if (request.method === "POST") {
      const json = await readJson(request);
      if (!json.ok) return json.response;
      const parsed = createGlobalNoteSchema.safeParse(json.body);
      if (!parsed.success) return validationError(parsed.error.flatten());
      // Keep-style: allow empty draft notes (title/body optional on create).
      const note = await globalNotesDb.createGlobalNote(env.DB, parsed.data);
      return Response.json({ note }, { status: 201 });
    }
    return methodNotAllowed();
  }

  if (parts.length > 2) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (request.method === "GET") {
    const note = await globalNotesDb.getGlobalNote(env.DB, id);
    if (!note) return notFound("Note");
    return Response.json({ note });
  }
  if (request.method === "PATCH") {
    const json = await readJson(request);
    if (!json.ok) return json.response;
    const parsed = updateGlobalNoteSchema.safeParse(json.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    if (Object.keys(parsed.data).length === 0) {
      return Response.json({ error: "No fields to update" }, { status: 400 });
    }
    const note = await globalNotesDb.updateGlobalNote(env.DB, id, parsed.data);
    if (!note) return notFound("Note");
    return Response.json({ note });
  }
  if (request.method === "DELETE") {
    // Soft-delete (trash). Permanent delete via /api/trash/permanent.
    // Does not delete R2 cover on soft-delete.
    const note = await globalNotesDb.softDeleteGlobalNote(env.DB, id);
    if (!note) return notFound("Note");
    return Response.json({ note });
  }
  return methodNotAllowed();
}

export async function handleNoteLabels(
  request: Request,
  env: Env,
  parts: string[],
): Promise<Response> {
  // parts: ["note-labels"] | ["note-labels", ":id"]
  const id = parts[1];

  if (!id) {
    if (request.method === "GET") {
      const labels = await noteLabelsDb.listNoteLabels(env.DB);
      return Response.json({ labels });
    }
    if (request.method === "POST") {
      const json = await readJson(request);
      if (!json.ok) return json.response;
      const parsed = createNoteLabelSchema.safeParse(json.body);
      if (!parsed.success) return validationError(parsed.error.flatten());
      try {
        const label = await noteLabelsDb.createNoteLabel(env.DB, parsed.data);
        return Response.json({ label }, { status: 201 });
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (/UNIQUE|constraint/i.test(msg)) {
          return Response.json(
            { error: "A label with that name already exists" },
            { status: 409 },
          );
        }
        throw err;
      }
    }
    return methodNotAllowed();
  }

  if (parts.length > 2) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (request.method === "PATCH") {
    const json = await readJson(request);
    if (!json.ok) return json.response;
    const parsed = updateNoteLabelSchema.safeParse(json.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    try {
      const label = await noteLabelsDb.updateNoteLabel(
        env.DB,
        id,
        parsed.data,
      );
      if (!label) return notFound("Label");
      return Response.json({ label });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      if (/UNIQUE|constraint/i.test(msg)) {
        return Response.json(
          { error: "A label with that name already exists" },
          { status: 409 },
        );
      }
      throw err;
    }
  }
  if (request.method === "DELETE") {
    const ok = await noteLabelsDb.deleteNoteLabel(env.DB, id);
    if (!ok) return notFound("Label");
    return new Response(null, { status: 204 });
  }
  return methodNotAllowed();
}

export async function handleInbox(
  request: Request,
  env: Env,
  parts: string[],
): Promise<Response> {
  const id = parts[1];

  if (!id) {
    if (request.method === "GET") {
      const statusRaw = new URL(request.url).searchParams.get("status");
      let status: "OPEN" | "DONE" | undefined;
      if (statusRaw === "OPEN" || statusRaw === "DONE") status = statusRaw;
      const items = await inboxDb.listInboxItems(env.DB, { status });
      return Response.json({ items });
    }
    if (request.method === "POST") {
      const json = await readJson(request);
      if (!json.ok) return json.response;
      const parsed = createInboxItemSchema.safeParse(json.body);
      if (!parsed.success) return validationError(parsed.error.flatten());
      const item = await inboxDb.createInboxItem(env.DB, parsed.data);
      return Response.json({ item }, { status: 201 });
    }
    return methodNotAllowed();
  }

  if (parts.length > 2) {
    return Response.json({ error: "Not found" }, { status: 404 });
  }

  if (request.method === "PATCH") {
    const json = await readJson(request);
    if (!json.ok) return json.response;
    const parsed = updateInboxItemSchema.safeParse(json.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    const item = await inboxDb.updateInboxItem(env.DB, id, parsed.data);
    if (!item) return notFound("Inbox item");
    return Response.json({ item });
  }
  if (request.method === "DELETE") {
    const ok = await inboxDb.deleteInboxItem(env.DB, id);
    if (!ok) return notFound("Inbox item");
    return new Response(null, { status: 204 });
  }
  return methodNotAllowed();
}
