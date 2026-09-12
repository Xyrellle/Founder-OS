/**
 * Pexels Cover Search adapter — one provider implementation.
 * Key: Worker secret PEXELS_API_KEY only.
 */

import type {
  CoverSearchPhoto,
  CoverSearchProvider,
  CoverSearchResult,
} from "./types";

const PEXELS_SEARCH = "https://api.pexels.com/v1/search";
export const PEXELS_FETCH_HOSTS = ["images.pexels.com"] as const;

function isPexelsImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && u.hostname.toLowerCase() === "images.pexels.com";
  } catch {
    return false;
  }
}

export function normalizePexelsPhotos(raw: unknown): CoverSearchPhoto[] {
  if (!raw || typeof raw !== "object") return [];
  const photos = (raw as { photos?: unknown }).photos;
  if (!Array.isArray(photos)) return [];
  const out: CoverSearchPhoto[] = [];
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
        ? (src as { small: string }).small
        : "") ||
      full;
    if (!full || !thumb) continue;
    if (!isPexelsImageUrl(full) || !isPexelsImageUrl(thumb)) continue;
    const name =
      typeof photographer === "string" && photographer.trim()
        ? photographer.trim()
        : "Unknown";
    const page =
      typeof photographerUrl === "string" ? photographerUrl.trim() : "";
    out.push({
      id: `pexels-${String(id ?? out.length)}`,
      provider: "pexels",
      thumbUrl: thumb,
      fullUrl: full,
      width: typeof width === "number" ? width : 0,
      height: typeof height === "number" ? height : 0,
      alt: typeof alt === "string" ? alt.trim().slice(0, 200) : "",
      photographer: name.slice(0, 120),
      photographerUrl: page.slice(0, 300),
      attribution: `Photo by ${name} on Pexels`,
      license: "Pexels License",
    });
  }
  return out.slice(0, 30);
}

export const pexelsProvider: CoverSearchProvider = {
  id: "pexels",
  label: "Pexels",
  attributionRequired: true,
  secretName: "PEXELS_API_KEY",
  fetchHosts: PEXELS_FETCH_HOSTS,
  isAvailable(env) {
    return Boolean(env.PEXELS_API_KEY && env.PEXELS_API_KEY.trim());
  },
  async search(env, query, page): Promise<CoverSearchResult> {
    const key = env.PEXELS_API_KEY?.trim();
    if (!key) {
      return {
        ok: false,
        status: 503,
        code: "PROVIDER_NOT_CONFIGURED",
        error:
          "Pexels needs PEXELS_API_KEY configured as a Worker secret.",
      };
    }
    const q = query.trim().slice(0, 120);
    if (!q) return { ok: false, status: 400, error: "Query required" };
    const pageSafe = Math.min(Math.max(1, Math.floor(page) || 1), 20);
    const url = new URL(PEXELS_SEARCH);
    url.searchParams.set("query", q);
    url.searchParams.set("per_page", "20");
    url.searchParams.set("page", String(pageSafe));
    url.searchParams.set("orientation", "landscape");

    let res: Response;
    try {
      res = await fetch(url.toString(), {
        headers: { Authorization: key, Accept: "application/json" },
      });
    } catch {
      return { ok: false, status: 502, error: "Pexels unreachable" };
    }
    if (!res.ok) {
      return { ok: false, status: 502, error: `Pexels failed (${res.status})` };
    }
    const data: unknown = await res.json().catch(() => null);
    return {
      ok: true,
      provider: "pexels",
      photos: normalizePexelsPhotos(data),
    };
  },
};
