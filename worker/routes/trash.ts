import { z } from "zod";
import {
  lazyCleanupExpiredTrash,
  listTrashItems,
  permanentDeleteTrashItem,
  restoreTrashItem,
} from "../db/trash";
import { methodNotAllowed, notFound, readJson, validationError } from "./http";

const restoreSchema = z
  .object({
    kind: z.enum(["note", "task", "project", "prompt"]),
    id: z.string().uuid(),
    project_id: z.string().uuid().optional().nullable(),
  })
  .strict();

export async function handleTrash(
  request: Request,
  env: Env,
  parts: string[],
): Promise<Response> {
  // parts: ["trash"] | ["trash", "restore"] | ["trash", "permanent"]
  const action = parts[1];

  if (!action) {
    if (request.method === "GET") {
      // Lazy cleanup on list — no background cron claimed.
      try {
        await lazyCleanupExpiredTrash(env.DB, env.MEDIA_BUCKET ?? null);
      } catch {
        /* non-fatal */
      }
      const items = await listTrashItems(env.DB);
      return Response.json({
        items,
        retentionDays: 30,
        cleanup: "lazy-on-access",
      });
    }
    return methodNotAllowed();
  }

  if (action === "restore" && parts.length === 2) {
    if (request.method !== "POST") return methodNotAllowed();
    const json = await readJson(request);
    if (!json.ok) return json.response;
    const parsed = restoreSchema.safeParse(json.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    const ok = await restoreTrashItem(
      env.DB,
      parsed.data.kind,
      parsed.data.id,
      parsed.data.project_id,
    );
    if (!ok) return notFound("Trash item");
    return Response.json({ ok: true });
  }

  if (action === "permanent" && parts.length === 2) {
    if (request.method !== "POST") return methodNotAllowed();
    const json = await readJson(request);
    if (!json.ok) return json.response;
    const parsed = restoreSchema.safeParse(json.body);
    if (!parsed.success) return validationError(parsed.error.flatten());
    const ok = await permanentDeleteTrashItem(
      env.DB,
      parsed.data.kind,
      parsed.data.id,
      env.MEDIA_BUCKET ?? null,
      parsed.data.project_id,
    );
    if (!ok) return notFound("Trash item");
    return Response.json({ ok: true });
  }

  return Response.json({ error: "Not found" }, { status: 404 });
}
