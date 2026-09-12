/** Client-side image prep: optional canvas resize to ~512×512 WebP, no new deps. */

export const CLIENT_MEDIA_MAX_BYTES = 5 * 1024 * 1024;
export const CLIENT_MEDIA_MAX_EDGE = 512;

const ALLOWED = new Set(["image/jpeg", "image/png", "image/webp"]);

export function assertClientImageFile(file: File): void {
  const type = (file.type || "").split(";")[0]!.trim().toLowerCase();
  if (type.includes("svg") || type === "image/svg+xml") {
    throw new Error("SVG uploads are not allowed");
  }
  if (!ALLOWED.has(type)) {
    throw new Error("Use a JPEG, PNG, or WebP image");
  }
  if (file.size > CLIENT_MEDIA_MAX_BYTES) {
    throw new Error("Image must be at most 5MB");
  }
}

/**
 * Resize/crop-fit into a square-ish max edge and encode as WebP when the browser
 * supports it; otherwise return the original file.
 */
export async function prepareImageForUpload(file: File): Promise<Blob> {
  assertClientImageFile(file);

  if (typeof createImageBitmap !== "function" || typeof document === "undefined") {
    return file;
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }

  const maxEdge = CLIENT_MEDIA_MAX_EDGE;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const blob: Blob | null = await new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), "image/webp", 0.9);
  });

  if (!blob || blob.size === 0 || blob.size > CLIENT_MEDIA_MAX_BYTES) {
    return file;
  }
  return blob;
}

export function profileAvatarUrl(updatedAt?: string | null): string {
  const v = updatedAt ? encodeURIComponent(updatedAt) : String(Date.now());
  return `/api/media/profile-avatar?v=${v}`;
}

export function projectIconUrl(
  projectId: string,
  updatedAt?: string | null,
): string {
  const v = updatedAt ? encodeURIComponent(updatedAt) : String(Date.now());
  return `/api/projects/${encodeURIComponent(projectId)}/icon?v=${v}`;
}

export const CLIENT_BACKGROUND_MAX_EDGE = 1920;

/** Resize background image to a large max edge; prefer WebP when possible. */
export async function prepareBackgroundImageForUpload(file: File): Promise<Blob> {
  assertClientImageFile(file);

  if (typeof createImageBitmap !== "function" || typeof document === "undefined") {
    return file;
  }

  let bitmap: ImageBitmap;
  try {
    bitmap = await createImageBitmap(file);
  } catch {
    return file;
  }

  const maxEdge = CLIENT_BACKGROUND_MAX_EDGE;
  const scale = Math.min(1, maxEdge / Math.max(bitmap.width, bitmap.height));
  const w = Math.max(1, Math.round(bitmap.width * scale));
  const h = Math.max(1, Math.round(bitmap.height * scale));

  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    bitmap.close();
    return file;
  }
  ctx.drawImage(bitmap, 0, 0, w, h);
  bitmap.close();

  const blob: Blob | null = await new Promise((resolve) => {
    canvas.toBlob((b) => resolve(b), "image/webp", 0.88);
  });

  if (!blob || blob.size === 0 || blob.size > CLIENT_MEDIA_MAX_BYTES) {
    return file;
  }
  return blob;
}

export function profileBackgroundUrl(updatedAt?: string | null): string {
  const v = updatedAt ? encodeURIComponent(updatedAt) : String(Date.now());
  return `/api/media/profile-background?v=${v}`;
}

export function projectCoverUrl(
  projectId: string,
  updatedAt?: string | null,
): string {
  const v = updatedAt ? encodeURIComponent(updatedAt) : String(Date.now());
  return `/api/projects/${encodeURIComponent(projectId)}/cover?v=${v}`;
}


export function globalNoteCoverUrl(
  noteId: string,
  updatedAt?: string | null,
): string {
  const v = updatedAt ? encodeURIComponent(updatedAt) : String(Date.now());
  return `/api/global-notes/${encodeURIComponent(noteId)}/cover?v=${v}`;
}

export const CLIENT_BACKGROUND_VIDEO_MAX_BYTES = 25 * 1024 * 1024;

const VIDEO_TYPES = new Set(["video/mp4", "video/webm"]);

/** Infer video background from R2 object key extension (no D1 migration). */
export function isBackgroundVideoKey(key: string | null | undefined): boolean {
  if (!key) return false;
  const lower = key.toLowerCase();
  return lower.endsWith(".mp4") || lower.endsWith(".webm");
}

export function assertClientBackgroundVideoFile(file: File): void {
  const type = (file.type || "").split(";")[0]!.trim().toLowerCase();
  const name = (file.name || "").toLowerCase();
  const okType = VIDEO_TYPES.has(type) || name.endsWith(".mp4") || name.endsWith(".webm");
  if (!okType) {
    throw new Error("Use an MP4 video (WebM also accepted)");
  }
  if (file.size > CLIENT_BACKGROUND_VIDEO_MAX_BYTES) {
    throw new Error("Video must be at most 25MB");
  }
}

/** Pass-through validation for background video — no canvas re-encode. */
export async function prepareBackgroundVideoForUpload(file: File): Promise<Blob> {
  assertClientBackgroundVideoFile(file);
  return file;
}
