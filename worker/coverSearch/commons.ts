/**
 * Wikimedia Commons Cover Search — keyless fallback (no HTML scraping).
 * Uses official MediaWiki API only. Licensing filters prefer freely licensed images.
 */

import type {
  CoverSearchPhoto,
  CoverSearchProvider,
  CoverSearchResult,
} from "./types";

const MW_API = "https://commons.wikimedia.org/w/api.php";
export const COMMONS_FETCH_HOSTS = [
  "upload.wikimedia.org",
  "commons.wikimedia.org",
] as const;

function isCommonsImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    const host = u.hostname.toLowerCase();
    return host === "upload.wikimedia.org" || host === "commons.wikimedia.org";
  } catch {
    return false;
  }
}

/** Prefer CC / public-domain style licenses when MediaWiki returns them. */
function licenseLooksFree(license: string): boolean {
  const lower = license.toLowerCase();
  if (!lower) return true; // unknown — keep but mark
  if (lower.includes("all rights reserved")) return false;
  if (lower.includes("copyrighted") && !lower.includes("cc")) return false;
  return (
    lower.includes("cc0") ||
    lower.includes("public domain") ||
    lower.includes("pd-") ||
    lower.includes("cc-by") ||
    lower.includes("cc by") ||
    lower.includes("creative commons") ||
    lower.includes("gfdl")
  );
}

export const commonsProvider: CoverSearchProvider = {
  id: "commons",
  label: "Wikimedia Commons",
  attributionRequired: true,
  fetchHosts: COMMONS_FETCH_HOSTS,
  isAvailable() {
    return true;
  },
  async search(_env, query, page): Promise<CoverSearchResult> {
    const q = query.trim().slice(0, 120);
    if (!q) return { ok: false, status: 400, error: "Query required" };
    const pageSafe = Math.min(Math.max(1, Math.floor(page) || 1), 10);
    const offset = (pageSafe - 1) * 24;

    // Prefer bitmap files (jpeg/png/webp) via MediaWiki search syntax — no HTML scrape.
    const gsr =
      /filetype:|filemime:/i.test(q) ? q : `${q} filetype:bitmap`;

    const url = new URL(MW_API);
    url.searchParams.set("action", "query");
    url.searchParams.set("format", "json");
    url.searchParams.set("generator", "search");
    url.searchParams.set("gsrsearch", gsr);
    url.searchParams.set("gsrnamespace", "6"); // File:
    url.searchParams.set("gsrlimit", "24");
    url.searchParams.set("gsroffset", String(offset));
    url.searchParams.set(
      "prop",
      "imageinfo|info",
    );
    url.searchParams.set(
      "iiprop",
      "url|size|mime|extmetadata|user",
    );
    url.searchParams.set("iiurlwidth", "400");
    url.searchParams.set("origin", "*");

    let res: Response;
    try {
      res = await fetch(url.toString(), {
        headers: {
          Accept: "application/json",
          "User-Agent": "FounderOS-CoverSearch/1.0 (private founder tool)",
        },
      });
    } catch {
      return { ok: false, status: 502, error: "Commons unreachable" };
    }
    if (!res.ok) {
      return { ok: false, status: 502, error: `Commons failed (${res.status})` };
    }

    const data: unknown = await res.json().catch(() => null);
    const pages =
      data &&
      typeof data === "object" &&
      (data as { query?: { pages?: Record<string, unknown> } }).query?.pages;
    if (!pages || typeof pages !== "object") {
      return { ok: true, provider: "commons", photos: [] };
    }

    const out: CoverSearchPhoto[] = [];
    for (const pageObj of Object.values(pages)) {
      if (!pageObj || typeof pageObj !== "object") continue;
      const pageid = (pageObj as { pageid?: unknown }).pageid;
      const title = (pageObj as { title?: unknown }).title;
      const infos = (pageObj as { imageinfo?: unknown }).imageinfo;
      if (!Array.isArray(infos) || !infos[0] || typeof infos[0] !== "object")
        continue;
      const info = infos[0] as Record<string, unknown>;
      const mime = typeof info.mime === "string" ? info.mime : "";
      if (!mime.startsWith("image/")) continue;
      if (mime.includes("svg") || mime.includes("gif") || mime.includes("tif"))
        continue;
      const width = typeof info.width === "number" ? info.width : 0;
      const height = typeof info.height === "number" ? info.height : 0;
      // Soft quality floor when MediaWiki returns dimensions
      if (width > 0 && width < 400) continue;
      if (height > 0 && height < 240) continue;
      const full =
        (typeof info.url === "string" && info.url) ||
        (typeof info.thumburl === "string" && info.thumburl) ||
        "";
      const thumb =
        (typeof info.thumburl === "string" && info.thumburl) || full;
      if (!full || !isCommonsImageUrl(full) || !isCommonsImageUrl(thumb))
        continue;

      const meta =
        info.extmetadata && typeof info.extmetadata === "object"
          ? (info.extmetadata as Record<string, { value?: string }>)
          : {};
      const licenseShort =
        meta.LicenseShortName?.value ||
        meta.License?.value ||
        meta.UsageTerms?.value ||
        "";
      if (licenseShort && !licenseLooksFree(licenseShort)) continue;

      const artistRaw = meta.Artist?.value || "";
      const artist = artistRaw
        .replace(/<[^>]+>/g, "")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 120) || (typeof info.user === "string" ? info.user : "Commons");
      const desc =
        (typeof title === "string" ? title.replace(/^File:/, "") : "") ||
        meta.ImageDescription?.value?.replace(/<[^>]+>/g, "").slice(0, 200) ||
        "";

      out.push({
        id: `commons-${String(pageid ?? out.length)}`,
        provider: "commons",
        thumbUrl: thumb,
        fullUrl: full,
        width,
        height,
        alt: desc.slice(0, 200),
        photographer: artist,
        photographerUrl: "https://commons.wikimedia.org/",
        attribution: `Image: ${artist} via Wikimedia Commons`,
        license: licenseShort.slice(0, 120) || "Wikimedia Commons",
      });
    }
    return { ok: true, provider: "commons", photos: out.slice(0, 30) };
  },
};
