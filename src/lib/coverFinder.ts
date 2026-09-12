/** Client helpers for Project Cover Finder (Search Images → crop → private R2). */

export type CoverFinderProviderId = "pexels" | "commons" | "google";

export type CoverFinderPhoto = {
  id: string;
  provider: CoverFinderProviderId | string;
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

export type CoverFinderProviderStatus = {
  id: string;
  label: string;
  available: boolean;
  attributionRequired: boolean;
  needsSecret?: string;
};

export type CoverFinderStatus = {
  configured: boolean;
  provider: string;
  attributionRequired: boolean;
  providers?: CoverFinderProviderStatus[];
};

async function parseJsonError(res: Response): Promise<never> {
  const data: unknown = await res.json().catch(() => null);
  const message =
    typeof data === "object" &&
    data !== null &&
    "error" in data &&
    typeof (data as { error: unknown }).error === "string"
      ? (data as { error: string }).error
      : `Request failed (${res.status})`;
  const err = new Error(message) as Error & { code?: string; status?: number };
  if (
    typeof data === "object" &&
    data !== null &&
    "code" in data &&
    typeof (data as { code: unknown }).code === "string"
  ) {
    err.code = (data as { code: string }).code;
  }
  err.status = res.status;
  throw err;
}

export async function fetchCoverFinderStatus(): Promise<CoverFinderStatus> {
  const res = await fetch("/api/cover-finder/status");
  if (!res.ok) await parseJsonError(res);
  return (await res.json()) as CoverFinderStatus;
}

export async function searchCoverPhotos(
  query: string,
  page = 1,
): Promise<{
  provider: string;
  photos: CoverFinderPhoto[];
  tried?: string[];
  sources?: string[];
  page?: number;
  hasMore?: boolean;
}> {
  const params = new URLSearchParams({
    q: query.trim(),
    page: String(page),
  });
  const res = await fetch(`/api/cover-finder/search?${params}`);
  if (!res.ok) await parseJsonError(res);
  return (await res.json()) as {
    provider: string;
    photos: CoverFinderPhoto[];
    tried?: string[];
    sources?: string[];
    page?: number;
    hasMore?: boolean;
  };
}

/** Backend-validated fetch → blob for cropper (never hotlink as cover). */
export async function fetchCoverImageBlob(url: string): Promise<Blob> {
  const res = await fetch("/api/cover-finder/fetch", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url }),
  });
  if (!res.ok) await parseJsonError(res);
  const ct = res.headers.get("content-type") || "image/jpeg";
  const buf = await res.arrayBuffer();
  return new Blob([buf], { type: ct });
}


/** Suggested chips from project name — never auto-sends private content. */
export function coverSearchChips(projectName: string): string[] {
  const raw = projectName.trim();
  if (!raw) return ["landscape", "abstract", "workspace"];
  const words = raw
    .split(/[\s/_.:\-]+/)
    .map((w) => w.trim())
    .filter((w) => w.length >= 3 && w.length <= 24)
    .slice(0, 4);
  const chips = [...words];
  if (!chips.some((c) => /landscape/i.test(c))) chips.push("landscape");
  return chips.slice(0, 5);
}
