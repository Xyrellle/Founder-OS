import {
  fetchCoverImageBytes,
  hasCoverFinderKey,
  searchCoverPhotos,
} from "../coverFinder";
import { methodNotAllowed, readJson, validationError } from "./http";

/** GET /api/cover-finder/status */
export async function handleCoverFinderStatus(env: Env): Promise<Response> {
  return Response.json({
    configured: hasCoverFinderKey(env),
    provider: "pexels",
    attributionRequired: true,
  });
}

/** GET /api/cover-finder/search?q=&page= */
export async function handleCoverFinderSearch(
  request: Request,
  env: Env,
): Promise<Response> {
  if (request.method !== "GET") return methodNotAllowed();
  const url = new URL(request.url);
  const q = url.searchParams.get("q") ?? url.searchParams.get("query") ?? "";
  const pageRaw = url.searchParams.get("page");
  const page = pageRaw ? Number(pageRaw) : 1;
  const result = await searchCoverPhotos(env, q, page);
  if (!result.ok) {
    return Response.json(
      { error: result.error, code: result.code ?? undefined },
      { status: result.status },
    );
  }
  return Response.json({
    provider: result.provider,
    photos: result.photos,
  });
}

/**
 * POST /api/cover-finder/fetch
 * Body: { url: string }
 * Returns image bytes for client cropper (not stored as hotlink).
 */
export async function handleCoverFinderFetch(
  request: Request,
  env: Env,
): Promise<Response> {
  if (request.method !== "POST") return methodNotAllowed();
  // Require key so anonymous SSRF attempts still need Access + secret presence.
  if (!hasCoverFinderKey(env)) {
    return Response.json(
      {
        error:
          "Search Photos needs PEXELS_API_KEY configured as a Worker secret.",
        code: "PROVIDER_NOT_CONFIGURED",
      },
      { status: 503 },
    );
  }

  const parsed = await readJson(request);
  if (!parsed.ok) return parsed.response;
  const urlRaw = (parsed.body as { url?: unknown }).url;
  if (typeof urlRaw !== "string" || !urlRaw.trim()) {
    return validationError({ url: "Required" });
  }

  const fetched = await fetchCoverImageBytes(urlRaw.trim());
  if ("error" in fetched) {
    return Response.json({ error: fetched.error }, { status: fetched.status });
  }

  return new Response(fetched.bytes, {
    headers: {
      "content-type": fetched.contentType,
      "cache-control": "no-store",
      "x-cover-ext": fetched.ext,
    },
  });
}
