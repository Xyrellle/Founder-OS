/**
 * Project Cover Finder — CoverSearchProvider facade.
 * Private R2 covers only; SSRF allowlist; no permanent hotlinks; no HTML scraping.
 */

import { MEDIA_MAX_BYTES, sniffImageType, type AllowedImageType } from "./media";
import {
  hasAnyCoverSearchProvider,
  isAllowedCoverSearchImageUrl,
  listCoverSearchCapabilities,
  searchCoverImages,
  type CoverSearchPhoto,
} from "./coverSearch";
import { normalizePexelsPhotos } from "./coverSearch/pexels";

export type CoverFinderPhoto = CoverSearchPhoto;

/** @deprecated prefer isAllowedCoverSearchImageUrl — kept for tests. */
export function isAllowedCoverImageUrl(url: string): boolean {
  return isAllowedCoverSearchImageUrl(url);
}

/** @deprecated Pexels-only helper retained for unit tests. */
export function normalizePexelsResults(raw: unknown): CoverFinderPhoto[] {
  return normalizePexelsPhotos(raw);
}

export function hasCoverFinderKey(env: Env): boolean {
  // True if any search path can run (Commons is always available).
  return hasAnyCoverSearchProvider(env);
}

export function coverFinderStatusPayload(env: Env) {
  const capabilities = listCoverSearchCapabilities(env);
  const available = capabilities.filter((c) => c.available);
  return {
    configured: available.length > 0,
    provider: available[0]?.id ?? "none",
    providers: capabilities,
    attributionRequired: true,
  };
}

export async function searchCoverPhotos(
  env: Env,
  query: string,
  page = 1,
): Promise<
  | {
      ok: true;
      photos: CoverFinderPhoto[];
      provider: string;
      tried?: string[];
      sources?: string[];
      page?: number;
      hasMore?: boolean;
    }
  | { ok: false; status: number; error: string; code?: string; tried?: string[] }
> {
  const result = await searchCoverImages(env, query, page);
  if (!result.ok) {
    return {
      ok: false,
      status: result.status,
      error: result.error,
      code: result.code,
      tried: result.tried,
    };
  }
  return {
    ok: true,
    provider: result.provider,
    photos: result.photos,
    tried: result.tried,
    sources: "sources" in result ? result.sources : undefined,
    page: "page" in result ? result.page : undefined,
    hasMore: "hasMore" in result ? result.hasMore : undefined,
  };
}

export type FetchedCoverImage = {
  bytes: Uint8Array;
  contentType: AllowedImageType;
  ext: "jpg" | "png" | "webp";
};

/**
 * Fetch an approved remote image for crop → private R2.
 * Never stores a permanent hotlink as the project cover.
 */
export async function fetchCoverImageBytes(
  url: string,
): Promise<FetchedCoverImage | { error: string; status: number }> {
  if (!isAllowedCoverSearchImageUrl(url)) {
    return { error: "Image URL host not allowed", status: 400 };
  }

  let res: Response;
  try {
    res = await fetch(url, {
      redirect: "error",
      headers: { Accept: "image/jpeg,image/png,image/webp,image/*;q=0.8" },
    });
  } catch {
    return { error: "Could not fetch image", status: 502 };
  }

  if (!res.ok) {
    return { error: `Image fetch failed (${res.status})`, status: 502 };
  }

  if (res.url && !isAllowedCoverSearchImageUrl(res.url)) {
    return { error: "Image redirected to disallowed host", status: 400 };
  }

  const buf = new Uint8Array(await res.arrayBuffer());
  if (buf.byteLength < 24) {
    return { error: "Image too small", status: 400 };
  }
  if (buf.byteLength > MEDIA_MAX_BYTES) {
    return { error: "Image exceeds size limit", status: 400 };
  }

  const sniffed = sniffImageType(buf);
  if (!sniffed) {
    return { error: "Unsupported or unsafe image type", status: 400 };
  }

  const headerCt = (res.headers.get("content-type") ?? "")
    .split(";")[0]
    ?.trim()
    .toLowerCase();
  if (
    headerCt &&
    headerCt !== "application/octet-stream" &&
    !headerCt.startsWith("image/") &&
    headerCt !== sniffed
  ) {
    if (!headerCt.startsWith("image/")) {
      return { error: "Unexpected content type", status: 400 };
    }
  }

  const ext =
    sniffed === "image/jpeg" ? "jpg" : sniffed === "image/png" ? "png" : "webp";
  return { bytes: buf, contentType: sniffed, ext };
}
