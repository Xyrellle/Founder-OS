/** Cover Search provider contract — SSRF-safe; no arbitrary URL proxy. */

export type CoverSearchProviderId = "pexels" | "commons" | "google";

export type CoverSearchPhoto = {
  id: string;
  provider: CoverSearchProviderId;
  thumbUrl: string;
  fullUrl: string;
  width: number;
  height: number;
  alt: string;
  photographer: string;
  photographerUrl: string;
  attribution: string;
  license?: string;
};

export type CoverSearchCapability = {
  id: CoverSearchProviderId;
  label: string;
  /** Whether this provider can run (keys present or keyless). Never includes secret values. */
  available: boolean;
  attributionRequired: boolean;
  needsSecret?: string;
};

export type CoverSearchResult =
  | { ok: true; provider: CoverSearchProviderId; photos: CoverSearchPhoto[] }
  | { ok: false; status: number; error: string; code?: string };

export interface CoverSearchProvider {
  id: CoverSearchProviderId;
  label: string;
  attributionRequired: boolean;
  /** Secret env name if required (status only — never values). */
  secretName?: string;
  isAvailable(env: Env): boolean;
  /** Hosts allowed for image fetch for this provider. */
  fetchHosts: readonly string[];
  search(
    env: Env,
    query: string,
    page: number,
  ): Promise<CoverSearchResult>;
}
