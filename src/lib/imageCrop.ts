/** Lightweight crop / focal math — no image-edit libraries. */

export type FocalPoint = {
  /** Horizontal focus 0–1 (0 = left, 1 = right). */
  x: number;
  /** Vertical focus 0–1 (0 = top, 1 = bottom). */
  y: number;
  /** Zoom factor ≥ 1 (1 = cover fit). */
  zoom: number;
};

export const DEFAULT_FOCAL: FocalPoint = { x: 0.5, y: 0.5, zoom: 1 };

export function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0.5;
  return Math.min(1, Math.max(0, n));
}

export function clampZoom(n: number): number {
  if (!Number.isFinite(n)) return 1;
  return Math.min(3, Math.max(1, n));
}

export function normalizeFocal(raw: unknown): FocalPoint {
  if (!raw || typeof raw !== "object") return { ...DEFAULT_FOCAL };
  const o = raw as Record<string, unknown>;
  return {
    x: clamp01(typeof o.x === "number" ? o.x : Number(o.x)),
    y: clamp01(typeof o.y === "number" ? o.y : Number(o.y)),
    zoom: clampZoom(typeof o.zoom === "number" ? o.zoom : Number(o.zoom)),
  };
}

export function parseFocalJson(
  value: string | null | undefined,
): FocalPoint | null {
  if (value == null || value === "") return null;
  try {
    return normalizeFocal(JSON.parse(value));
  } catch {
    return null;
  }
}

export function serializeFocal(focal: FocalPoint): string {
  const n = normalizeFocal(focal);
  return JSON.stringify({ x: n.x, y: n.y, zoom: n.zoom });
}

/** CSS object-position / background-position from focal. */
export function focalToCssPosition(focal: FocalPoint): string {
  const n = normalizeFocal(focal);
  return `${(n.x * 100).toFixed(2)}% ${(n.y * 100).toFixed(2)}%`;
}

/** CSS background-size from zoom (cover baseline). */
export function focalToCssSize(focal: FocalPoint): string {
  const n = normalizeFocal(focal);
  const pct = (n.zoom * 100).toFixed(2);
  return `${pct}%`;
}

export type CropRect = {
  /** Source crop origin X in natural image pixels. */
  sx: number;
  sy: number;
  sw: number;
  sh: number;
};

/**
 * Compute a centered crop rect for a target aspect inside an image,
 * then offset by pan (normalized -1..1 relative to slack) and zoom.
 */
export function computeCropRect(args: {
  imageWidth: number;
  imageHeight: number;
  aspect: number;
  /** 0–1 focus in image space. */
  focusX: number;
  focusY: number;
  zoom: number;
}): CropRect {
  const { imageWidth: iw, imageHeight: ih, aspect } = args;
  const zoom = clampZoom(args.zoom);
  const fx = clamp01(args.focusX);
  const fy = clamp01(args.focusY);

  let baseW: number;
  let baseH: number;
  if (iw / ih > aspect) {
    baseH = ih;
    baseW = ih * aspect;
  } else {
    baseW = iw;
    baseH = iw / aspect;
  }

  const sw = Math.max(1, baseW / zoom);
  const sh = Math.max(1, baseH / zoom);

  const cx = fx * iw;
  const cy = fy * ih;
  let sx = cx - sw / 2;
  let sy = cy - sh / 2;
  sx = Math.min(Math.max(0, sx), Math.max(0, iw - sw));
  sy = Math.min(Math.max(0, sy), Math.max(0, ih - sh));

  return { sx, sy, sw, sh };
}

/** Draw crop to canvas and return Blob (webp preferred). */
export async function cropImageToBlob(
  image: CanvasImageSource & { width?: number; height?: number },
  rect: CropRect,
  opts?: { outSize?: number; mime?: string; quality?: number },
): Promise<Blob> {
  const outSize = opts?.outSize ?? 512;
  const mime = opts?.mime ?? "image/webp";
  const quality = opts?.quality ?? 0.9;
  const canvas = document.createElement("canvas");
  canvas.width = outSize;
  canvas.height = outSize;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(
    image,
    rect.sx,
    rect.sy,
    rect.sw,
    rect.sh,
    0,
    0,
    outSize,
    outSize,
  );
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), mime, quality);
  });
  if (!blob) throw new Error("Encode failed");
  return blob;
}

/** Landscape cover crop (not square). */
export async function cropCoverToBlob(
  image: CanvasImageSource,
  rect: CropRect,
  opts?: { outWidth?: number; outHeight?: number; mime?: string; quality?: number },
): Promise<Blob> {
  const outW = opts?.outWidth ?? 1280;
  const outH = opts?.outHeight ?? 720;
  const mime = opts?.mime ?? "image/webp";
  const quality = opts?.quality ?? 0.88;
  const canvas = document.createElement("canvas");
  canvas.width = outW;
  canvas.height = outH;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(
    image,
    rect.sx,
    rect.sy,
    rect.sw,
    rect.sh,
    0,
    0,
    outW,
    outH,
  );
  const blob = await new Promise<Blob | null>((resolve) => {
    canvas.toBlob((b) => resolve(b), mime, quality);
  });
  if (!blob) throw new Error("Encode failed");
  return blob;
}
