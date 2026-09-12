/**
 * CoverSearchProvider router — Google (if keys) → Pexels → Commons.
 * No Google HTML scraping. No arbitrary URL proxy.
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

/**
 * Search images across available providers.
 * Prefer configured Google CSE → Pexels → always-available Commons.
 */
export async function searchCoverImages(
  env: Env,
  query: string,
  page = 1,
): Promise<
  | {
      ok: true;
      provider: CoverSearchProviderId;
      photos: CoverSearchPhoto[];
      tried: CoverSearchProviderId[];
    }
  | { ok: false; status: number; error: string; code?: string; tried: CoverSearchProviderId[] }
> {
  const tried: CoverSearchProviderId[] = [];
  let lastFail: { status: number; error: string; code?: string } | null = null;

  for (const provider of PROVIDERS) {
    if (!provider.isAvailable(env)) continue;
    tried.push(provider.id);
    const result = await provider.search(env, query, page);
    if (result.ok) {
      if (result.photos.length > 0) {
        return {
          ok: true,
          provider: result.provider,
          photos: result.photos,
          tried,
        };
      }
      // empty — try next provider
      continue;
    }
    lastFail = {
      status: result.status,
      error: result.error,
      code: result.code,
    };
    // configured-but-broken → try next; not-configured already skipped
  }

  if (tried.length === 0) {
    return {
      ok: false,
      status: 503,
      code: "PROVIDER_NOT_CONFIGURED",
      error:
        "No cover search provider available. Set PEXELS_API_KEY (recommended) or GOOGLE_CSE_API_KEY+GOOGLE_CSE_CX; Commons is always attempted when reachable.",
      tried,
    };
  }

  // Commons is always available — if we got here with empty results, return empty ok from commons path
  if (!lastFail) {
    return { ok: true, provider: "commons", photos: [], tried };
  }
  return { ...lastFail, ok: false, tried };
}

export function hasAnyCoverSearchProvider(env: Env): boolean {
  // Commons is always "available" as keyless — so status configured=true when Commons works.
  return PROVIDERS.some((p) => p.isAvailable(env));
}
