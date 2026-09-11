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

/** Main app background crop frame — landscape. */
export const MAIN_BACKGROUND_ASPECT = 16 / 9;

/**
 * Desktop sidebar rail proportions (~15.5rem × 100vh).
 * Narrow portrait so the cropper matches the real sidebar.
 */
export const SIDEBAR_BACKGROUND_ASPECT = 248 / 900;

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

/**
 * Zoom multiplier for cover-based layers (1 = exact cover).
 * Prefer pairing with object-fit/background-size: cover + transform scale.
 */
export function focalToCssZoom(focal: FocalPoint): string {
  return String(clampZoom(normalizeFocal(focal).zoom));
}

/**
 * @deprecated Prefer cover + focalToCssZoom. Kept for callers that still
 * set background-size; returns cover-safe percentage (≥100%).
 */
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
 * Compute a cover crop rect for a target aspect inside an image,
 * zoomed in around the focus. Always stays inside image bounds
 * (no blank pixels).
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

/** Display size of an image covering a frame at the given zoom (≥ cover). */
export function coverDisplaySize(
  imageW: number,
  imageH: number,
  frameW: number,
  frameH: number,
  zoom: number,
): { w: number; h: number } {
  const z = clampZoom(zoom);
  const cover = Math.max(frameW / Math.max(1, imageW), frameH / Math.max(1, imageH));
  return { w: imageW * cover * z, h: imageH * cover * z };
}

/**
 * Clamp pan so the scaled image always covers the frame (never blank pixels).
 * pan is image-center offset from frame-center in CSS pixels.
 */
export function clampCoverPan(
  panX: number,
  panY: number,
  displayW: number,
  displayH: number,
  frameW: number,
  frameH: number,
): { x: number; y: number } {
  const maxX = Math.max(0, (displayW - frameW) / 2);
  const maxY = Math.max(0, (displayH - frameH) / 2);
  return {
    x: Math.min(maxX, Math.max(-maxX, panX)),
    y: Math.min(maxY, Math.max(-maxY, panY)),
  };
}

/** Convert cover pan/zoom display state → FocalPoint. */
export function panZoomToFocal(args: {
  panX: number;
  panY: number;
  zoom: number;
  imageW: number;
  imageH: number;
  frameW: number;
  frameH: number;
}): FocalPoint {
  const zoom = clampZoom(args.zoom);
  const { w: dw, h: dh } = coverDisplaySize(
    args.imageW,
    args.imageH,
    args.frameW,
    args.frameH,
    zoom,
  );
  const pan = clampCoverPan(
    args.panX,
    args.panY,
    dw,
    dh,
    args.frameW,
    args.frameH,
  );
  const scale = dw / Math.max(1, args.imageW);
  const imgLeft = (args.frameW - dw) / 2 + pan.x;
  const imgTop = (args.frameH - dh) / 2 + pan.y;
  const sx = -imgLeft / scale;
  const sy = -imgTop / scale;
  const sw = args.frameW / scale;
  const sh = args.frameH / scale;
  return {
    x: clamp01((sx + sw / 2) / Math.max(1, args.imageW)),
    y: clamp01((sy + sh / 2) / Math.max(1, args.imageH)),
    zoom,
  };
}

/** Convert FocalPoint → cover pan for the cropper display. */
export function focalToPanZoom(args: {
  focal: FocalPoint;
  imageW: number;
  imageH: number;
  frameW: number;
  frameH: number;
}): { panX: number; panY: number; zoom: number } {
  const focal = normalizeFocal(args.focal);
  const rect = computeCropRect({
    imageWidth: args.imageW,
    imageHeight: args.imageH,
    aspect: args.frameW / Math.max(1, args.frameH),
    focusX: focal.x,
    focusY: focal.y,
    zoom: focal.zoom,
  });
  const { w: dw, h: dh } = coverDisplaySize(
    args.imageW,
    args.imageH,
    args.frameW,
    args.frameH,
    focal.zoom,
  );
  const scale = dw / Math.max(1, args.imageW);
  // Image left such that crop sx maps to frame 0
  const imgLeft = -rect.sx * scale;
  const imgTop = -rect.sy * scale;
  const panX = imgLeft - (args.frameW - dw) / 2;
  const panY = imgTop - (args.frameH - dh) / 2;
  const pan = clampCoverPan(panX, panY, dw, dh, args.frameW, args.frameH);
  return { panX: pan.x, panY: pan.y, zoom: focal.zoom };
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
