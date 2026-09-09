export async function readJson(
  request: Request,
): Promise<{ ok: true; body: unknown } | { ok: false; response: Response }> {
  try {
    const body: unknown = await request.json();
    return { ok: true, body };
  } catch {
    return {
      ok: false,
      response: Response.json({ error: "Invalid JSON body" }, { status: 400 }),
    };
  }
}

export function validationError(details: unknown): Response {
  return Response.json(
    { error: "Validation failed", details },
    { status: 400 },
  );
}

export function methodNotAllowed(): Response {
  return Response.json({ error: "Method not allowed" }, { status: 405 });
}

export function notFound(entity = "Resource"): Response {
  return Response.json({ error: `${entity} not found` }, { status: 404 });
}
