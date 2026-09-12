/**
 * CoverSearchProvider router — aggregate all available providers, rank, dedupe.
 * No Google HTML scraping. No arbitrary URL proxy. No first-result-wins.
 */

import { commonsProvider } from "./commons";
import { googleProvider } from "./google";
import { pexelsProvider } from "./pexels";
import type {
  CoverSearchCapability,
  CoverSearchPhoto,
  CoverSearchProvider,
  CoverSearchProviderId,
} from "./types";

export type { CoverSearchCapability, CoverSearchPhoto, CoverSearchProviderId };

const PROVIDERS: CoverSearchProvider[] = [
  googleProvider,
  pexelsProvider,
  commonsProvider,
];

const TARGET_MIN = 12;
const TARGET_MAX = 30;

export function listCoverSearchCapabilities(env: Env): CoverSearchCapability[] {
  return PROVIDERS.map((p) => ({
    id: p.id,
    label: p.label,
    available: p.isAvailable(env),
    attributionRequired: p.attributionRequired,
    needsSecret: p.secretName,
  }));
}

export function coverSearchFetchAllowlist(): Set<string> {
  const hosts = new Set<string>();
  for (const p of PROVIDERS) {
    for (const h of p.fetchHosts) hosts.add(h);
  }
  return hosts;
}

export function isAllowedCoverSearchImageUrl(url: string): boolean {
  try {
    const u = new URL(url);
    if (u.protocol !== "https:") return false;
    if (u.username || u.password) return false;
    const host = u.hostname.toLowerCase();
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host === "metadata.google.internal" ||
      host === "127.0.0.1"
    ) {
      return false;
    }
    return coverSearchFetchAllowlist().has(host);
  } catch {
    return false;
  }
}

/** Soft landscape / quality score — higher is better. */
export function scoreCoverPhoto(photo: CoverSearchPhoto): number {
  let score = 0;
  const w = photo.width || 0;
  const h = photo.height || 0;
  if (w >= 1600) score += 30;
  else if (w >= 1200) score += 22;
  else if (w >= 800) score += 14;
  else if (w >= 400) score += 6;
  else score -= 8;

  if (w > 0 && h > 0) {
    const ratio = w / h;
    if (ratio >= 1.2 && ratio <= 2.4) score += 18; // landscape soft pref
    else if (ratio >= 1.0) score += 8;
    else score -= 6; // portrait soft downrank
  }

  // Provider soft prefs (all still included)
  if (photo.provider === "pexels") score += 4;
  else if (photo.provider === "google") score += 2;
  else if (photo.provider === "commons") score += 3;

  if (photo.license && /cc0|public domain|pexels/i.test(photo.license)) {
    score += 3;
  }
  return score;
}

function normalizeDedupeKey(url: string): string {
  try {
    const u = new URL(url);
    // Strip size/query noise for commons thumbs vs full
    const path = u.pathname.replace(/\/thumb\//, "/").replace(/\/\d+px-/, "/");
    return `${u.hostname.toLowerCase()}${path}`.toLowerCase();
  } catch {
    return url.toLowerCase();
  }
}

/** Dedupe by full/thumb URL similarity, keep highest score. */
export function dedupeCoverPhotos(
  photos: CoverSearchPhoto[],
): CoverSearchPhoto[] {
  const best = new Map<string, { photo: CoverSearchPhoto; score: number }>();
  for (const photo of photos) {
    const key =
      normalizeDedupeKey(photo.fullUrl) ||
      normalizeDedupeKey(photo.thumbUrl) ||
      photo.id;
    const score = scoreCoverPhoto(photo);
    const prev = best.get(key);
    if (!prev || score > prev.score) {
      best.set(key, { photo, score });
    }
  }
  return [...best.values()]
    .sort((a, b) => b.score - a.score)
    .map((e) => e.photo);
}

/** Secondary query expansion — only when primary results are thin. */
export function secondaryCoverQuery(query: string): string | null {
  const q = query.trim();
  if (!q || q.length < 2) return null;
  const lower = q.toLowerCase();
  // Avoid stacking expansions
  if (
    /\b(landscape|wallpaper|cover|background|photo)\b/i.test(lower) ||
    q.split(/\s+/).length >= 5
  ) {
    return null;
  }
  return `${q} landscape`;
}

function filterQuality(photos: CoverSearchPhoto[]): CoverSearchPhoto[] {
  return photos.filter((p) => {
    if (!p.fullUrl || !p.thumbUrl) return false;
    // Soft drop tiny when dimensions known
    if (p.width > 0 && p.width < 320) return false;
    if (p.height > 0 && p.height < 200) return false;
    return true;
  });
}

/**
 * Search images across ALL available providers, then merge/rank/dedupe.
 * Page maps through to each provider for Load More.
 */
export async function searchCoverImages(
  env: Env,
  query: string,
  page = 1,
): Promise<
  | {
      ok: true;
      provider: string;
      photos: CoverSearchPhoto[];
      tried: CoverSearchProviderId[];
      sources: CoverSearchProviderId[];
      page: number;
      hasMore: boolean;
    }
  | {
      ok: false;
      status: number;
      error: string;
      code?: string;
      tried: CoverSearchProviderId[];
    }
> {
  const q = query.trim().slice(0, 120);
  if (!q) {
    return { ok: false, status: 400, error: "Query required", tried: [] };
  }

  const pageSafe = Math.min(Math.max(1, Math.floor(page) || 1), 20);
  const available = PROVIDERS.filter((p) => p.isAvailable(env));
  const tried: CoverSearchProviderId[] = available.map((p) => p.id);

  if (available.length === 0) {
    return {
      ok: false,
      status: 503,
      code: "PROVIDER_NOT_CONFIGURED",
      error:
        "No cover search provider available. Commons is normally built-in; check connectivity.",
      tried,
    };
  }

  const primary = await Promise.all(
    available.map((p) => p.search(env, q, pageSafe)),
  );

  let pooled: CoverSearchPhoto[] = [];
  const sources: CoverSearchProviderId[] = [];
  let lastFail: { status: number; error: string; code?: string } | null = null;

  for (const result of primary) {
    if (result.ok) {
      if (result.photos.length > 0) {
        sources.push(result.provider);
        pooled.push(...result.photos);
      }
    } else {
      lastFail = {
        status: result.status,
        error: result.error,
        code: result.code,
      };
    }
  }

  // Secondary expansion only on page 1 when thin
  if (pageSafe === 1 && pooled.length < TARGET_MIN) {
    const expanded = secondaryCoverQuery(q);
    if (expanded) {
      const secondary = await Promise.all(
        available.map((p) => p.search(env, expanded, 1)),
      );
      for (const result of secondary) {
        if (result.ok && result.photos.length > 0) {
          if (!sources.includes(result.provider)) sources.push(result.provider);
          pooled.push(...result.photos);
        }
      }
    }
  }

  pooled = filterQuality(pooled);
  const ranked = dedupeCoverPhotos(pooled).slice(0, TARGET_MAX);

  if (ranked.length === 0) {
    if (lastFail && sources.length === 0 && tried.length > 0) {
      // All providers failed hard
      const allFailed = primary.every((r) => !r.ok);
      if (allFailed) {
        return { ...lastFail, ok: false, tried };
      }
    }
    return {
      ok: true,
      provider: sources.join("+") || "merged",
      photos: [],
      tried,
      sources,
      page: pageSafe,
      hasMore: false,
    };
  }

  return {
    ok: true,
    provider: sources.length ? sources.join("+") : "merged",
    photos: ranked,
    tried,
    sources,
    page: pageSafe,
    // Providers generally paginate; allow Load More when we filled near target
    hasMore: ranked.length >= Math.min(TARGET_MIN, 8) && pageSafe < 10,
  };
}

export function hasAnyCoverSearchProvider(env: Env): boolean {
  return PROVIDERS.some((p) => p.isAvailable(env));
}
