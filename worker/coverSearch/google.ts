/**
 * Google Custom Search (official API only) — optional, key-gated.
 * Not zero-budget forever; only used when GOOGLE_CSE_API_KEY + GOOGLE_CSE_CX are set.
 * No HTML scraping. No arbitrary URL proxy.
 */

import type {
  CoverSearchPhoto,
  CoverSearchProvider,
  CoverSearchResult,
} from "./types";

const CSE_URL = "https://www.googleapis.com/customsearch/v1";

/** Conservative allowlist for Google image CDN hosts when CSE returns them. */
export const GOOGLE_FETCH_HOSTS = [
  "encrypted-tbn0.gstatic.com",
  "encrypted-tbn1.gstatic.com",
  "encrypted-tbn2.gstatic.com",
  "encrypted-tbn3.gstatic.com",
  "lh3.googleusercontent.com",
] as const;

function hostAllowed(url: string, hosts: readonly string[]): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    return hosts.includes(u.hostname.toLowerCase());
  } catch {
    return false;
  }
}

export const googleProvider: CoverSearchProvider = {
  id: "google",
  label: "Google Images (CSE)",
  attributionRequired: true,
  secretName: "GOOGLE_CSE_API_KEY+GOOGLE_CSE_CX",
  fetchHosts: GOOGLE_FETCH_HOSTS,
  isAvailable(env) {
    return Boolean(
      env.GOOGLE_CSE_API_KEY?.trim() && env.GOOGLE_CSE_CX?.trim(),
    );
  },
  async search(env, query, page): Promise<CoverSearchResult> {
    const key = env.GOOGLE_CSE_API_KEY?.trim();
    const cx = env.GOOGLE_CSE_CX?.trim();
    if (!key || !cx) {
      return {
        ok: false,
        status: 503,
        code: "PROVIDER_NOT_CONFIGURED",
        error:
          "Google CSE needs GOOGLE_CSE_API_KEY and GOOGLE_CSE_CX Worker secrets.",
      };
    }
    const q = query.trim().slice(0, 120);
    if (!q) return { ok: false, status: 400, error: "Query required" };
    const pageSafe = Math.min(Math.max(1, Math.floor(page) || 1), 10);
    const start = (pageSafe - 1) * 10 + 1;

    const url = new URL(CSE_URL);
    url.searchParams.set("key", key);
    url.searchParams.set("cx", cx);
    url.searchParams.set("q", q);
    url.searchParams.set("searchType", "image");
    url.searchParams.set("num", "10");
    url.searchParams.set("start", String(start));
    url.searchParams.set("safe", "active");
    url.searchParams.set("imgSize", "large");
    url.searchParams.set("rights", "cc_publicdomain,cc_attribute,cc_sharealike");

    let res: Response;
    try {
      res = await fetch(url.toString(), {
        headers: { Accept: "application/json" },
      });
    } catch {
      return { ok: false, status: 502, error: "Google CSE unreachable" };
    }
    if (!res.ok) {
      return {
        ok: false,
        status: 502,
        error: `Google CSE failed (${res.status})`,
      };
    }
    const data: unknown = await res.json().catch(() => null);
    const items =
      data && typeof data === "object"
        ? (data as { items?: unknown }).items
        : null;
    if (!Array.isArray(items)) {
      return { ok: true, provider: "google", photos: [] };
    }

    const out: CoverSearchPhoto[] = [];
    for (const item of items) {
      if (!item || typeof item !== "object") continue;
      const link = (item as { link?: unknown }).link;
      const title = (item as { title?: unknown }).title;
      const image = (item as { image?: unknown }).image;
      const display = (item as { displayLink?: unknown }).displayLink;
      const thumb =
        image && typeof image === "object"
          ? (image as { thumbnailLink?: unknown }).thumbnailLink
          : null;
      const context =
        image && typeof image === "object"
          ? (image as { contextLink?: unknown }).contextLink
          : null;
      const width =
        image && typeof image === "object"
          ? (image as { width?: unknown }).width
          : 0;
      const height =
        image && typeof image === "object"
          ? (image as { height?: unknown }).height
          : 0;
      if (typeof link !== "string" || !link.startsWith("https://")) continue;
      // Only allow known Google CDN thumbs for grid; full URL must also be https.
      // Fetch path still SSRF-checked against union allowlist — drop if full host unknown.
      const thumbUrl =
        typeof thumb === "string" && thumb.startsWith("https://")
          ? thumb
          : link;
      // For Google CSE, full image may be third-party — we only keep if host is on
      // a conservative list OR we can use thumbnail as download source.
      const useFull = hostAllowed(link, GOOGLE_FETCH_HOSTS) ? link : null;
      const useThumb = hostAllowed(thumbUrl, GOOGLE_FETCH_HOSTS) ? thumbUrl : null;
      const download = useFull || useThumb;
      if (!download) continue;
      const credit =
        typeof display === "string" && display.trim()
          ? display.trim()
          : "Google Images";
      out.push({
        id: `google-${out.length}-${download.slice(-24)}`,
        provider: "google",
        thumbUrl: useThumb || download,
        fullUrl: download,
        width: typeof width === "number" ? width : 0,
        height: typeof height === "number" ? height : 0,
        alt: typeof title === "string" ? title.slice(0, 200) : "",
        photographer: credit.slice(0, 120),
        photographerUrl:
          typeof context === "string" ? context.slice(0, 300) : "",
        attribution: `Image via ${credit} (Google CSE)`,
        license: "Check source license",
      });
    }
    return { ok: true, provider: "google", photos: out.slice(0, 20) };
  },
};
