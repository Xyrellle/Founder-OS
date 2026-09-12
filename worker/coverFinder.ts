/**
 * Project Cover Finder — Pexels search + SSRF-safe image fetch.
 * API key is Worker secret only (PEXELS_API_KEY). No permanent hotlinks for covers.
 */

import { MEDIA_MAX_BYTES, sniffImageType, type AllowedImageType } from "./media";

export type CoverFinderPhoto = {
  id: string;
  provider: "pexels";
  thumbUrl: string;
  fullUrl: string;
  width: number;
  height: number;
  alt: string;
  photographer: string;
  photographerUrl: string;
  attribution: string;
};

const PEXELS_SEARCH = "https://api.pexels.com/v1/search";

/** Hosts allowed for backend image fetch (SSRF allowlist). */
const FETCH_HOST_ALLOWLIST = new Set([
  "images.pexels.com",
]);

export function hasCoverFinderKey(env: Env): boolean {
  return Boolean(env.PEXELS_API_KEY && env.PEXELS_API_KEY.trim());
}

export function normalizePexelsResults(raw: unknown): CoverFinderPhoto[] {
  if (!raw || typeof raw !== "object") return [];
  const photos = (raw as { photos?: unknown }).photos;
  if (!Array.isArray(photos)) return [];
  const out: CoverFinderPhoto[] = [];
  for (const item of photos) {
    if (!item || typeof item !== "object") continue;
    const id = (item as { id?: unknown }).id;
    const alt = (item as { alt?: unknown }).alt;
    const width = (item as { width?: unknown }).width;
    const height = (item as { height?: unknown }).height;
    const photographer = (item as { photographer?: unknown }).photographer;
    const photographerUrl = (item as { photographer_url?: unknown })
      .photographer_url;
    const src = (item as { src?: unknown }).src;
    if (!src || typeof src !== "object") continue;
    const medium = (src as { medium?: unknown }).medium;
    const large = (src as { large2x?: unknown }).large2x;
    const original = (src as { original?: unknown }).original;
    const full =
      (typeof large === "string" && large) ||
      (typeof original === "string" && original) ||
      "";
    const thumb =
      (typeof medium === "string" && medium) ||
      (typeof (src as { small?: unknown }).small === "string"
        ? ((src as { small: string }).small)
        : "") ||
      full;
    if (!full || !thumb) continue;
    if (!isAllowedCoverImageUrl(full) || !isAllowedCoverImageUrl(thumb)) continue;
    const name =
      typeof photographer === "string" && photographer.trim()
        ? photographer.trim()
        : "Unknown";
    const page =
      typeof photographerUrl === "string" ? photographerUrl.trim() : "";
    out.push({
      id: String(id ?? out.length),
      provider: "pexels",
      thumbUrl: thumb,
      fullUrl: full,
      width: typeof width === "number" ? width : 0,
      height: typeof height === "number" ? height : 0,
      alt: typeof alt === "string" ? alt.trim().slice(0, 200) : "",
      photographer: name.slice(0, 120),
      photographerUrl: page.slice(0, 300),
      attribution: `Photo by ${name} on Pexels`,
    });
  }
  return out.slice(0, 30);
}

export function isAllowedCoverImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    if (u.username || u.password) return false;
    const host = u.hostname.toLowerCase();
    if (!FETCH_HOST_ALLOWLIST.has(host)) return false;
    // Block obvious local / metadata targets even if somehow listed.
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host === "metadata.google.internal"
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

export async function searchCoverPhotos(
  env: Env,
  query: string,
  page = 1,
): Promise<
  | { ok: true; photos: CoverFinderPhoto[]; provider: "pexels" }
  | { ok: false; status: number; error: string; code?: string }
> {
  const key = env.PEXELS_API_KEY?.trim();
  if (!key) {
    return {
      ok: false,
      status: 503,
      code: "PROVIDER_NOT_CONFIGURED",
      error:
        "Search Photos needs PEXELS_API_KEY configured as a Worker secret (Dashboard → founder-os → Settings → Variables / Secrets, or: npx wrangler secret put PEXELS_API_KEY).",
    };
  }
  const q = query.trim().slice(0, 120);
  if (!q) {
    return { ok: false, status: 400, error: "Query required" };
  }
  const perPage = 20;
  const pageSafe = Math.min(Math.max(1, Math.floor(page) || 1), 20);
  const url = new URL(PEXELS_SEARCH);
  url.searchParams.set("query", q);
  url.searchParams.set("per_page", String(perPage));
  url.searchParams.set("page", String(pageSafe));
  url.searchParams.set("orientation", "landscape");

  let res: Response;
  try {
    res = await fetch(url.toString(), {
      headers: { Authorization: key, Accept: "application/json" },
    });
  } catch {
    return { ok: false, status: 502, error: "Cover search provider unreachable" };
  }

  if (!res.ok) {
    return {
      ok: false,
      status: 502,
      error: `Cover search failed (${res.status})`,
    };
  }

  const data: unknown = await res.json().catch(() => null);
  return {
    ok: true,
    provider: "pexels",
    photos: normalizePexelsResults(data),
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
  if (!isAllowedCoverImageUrl(url)) {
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

  // Followed redirects are rejected via redirect:"error"; still re-check final URL if present.
  if (res.url && !isAllowedCoverImageUrl(res.url)) {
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
    // Soft check — magic bytes win, but reject obvious non-images.
    if (!headerCt.startsWith("image/")) {
      return { error: "Unexpected content type", status: 400 };
    }
  }

  const ext = sniffed === "image/jpeg" ? "jpg" : sniffed === "image/png" ? "png" : "webp";
  return { bytes: buf, contentType: sniffed, ext };
}
