import { createPortal } from "react-dom";
import {
  useCallback,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  clampZoom,
  computeCropRect,
  coverDisplaySize,
  clampCoverPan,
  cropCoverToBlob,
  cropImageToBlob,
  focalToPanZoom,
  panZoomToFocal,
  type FocalPoint,
} from "../lib/imageCrop";
import { useModalA11y } from "../lib/modalA11y";

export type MediaCropMode = "focal" | "square" | "cover";

type MediaCropModalProps = {
  open: boolean;
  title: string;
  imageUrl: string;
  mode: MediaCropMode;
  aspect?: number;
  initialFocal?: FocalPoint;
  confirmLabel?: string;
  onCancel: () => void;
  onConfirm: (result: {
    focal: FocalPoint;
    blob?: Blob;
  }) => void | Promise<void>;
};

/**
 * Traditional fixed-frame cropper: image moves under a dimmed viewport,
 * rule-of-thirds guides, zoom with cover clamp (never blank pixels).
 */
export default function MediaCropModal({
  open,
  title,
  imageUrl,
  mode,
  aspect = mode === "cover" ? 16 / 9 : 1,
  initialFocal,
  confirmLabel = "Save",
  onCancel,
  onConfirm,
}: MediaCropModalProps) {
  const titleId = useId();
  const busyRef = useRef(false);
  const onCancelRef = useRef(onCancel);
  onCancelRef.current = onCancel;
  const guardedCancel = useCallback(() => {
    if (busyRef.current) return;
    onCancelRef.current();
  }, []);
  const dialogRef = useModalA11y(open, guardedCancel);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const [natural, setNatural] = useState({ w: 0, h: 0 });
  const [frame, setFrame] = useState({ w: 0, h: 0 });
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  const frameAspect = mode === "square" ? 1 : aspect;

  const measureFrame = useCallback(() => {
    const el = viewportRef.current;
    if (!el) return;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      setFrame({ w: r.width, h: r.height });
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    setError(null);
    setBusy(false);
    busyRef.current = false;
    setReady(false);
    setNatural({ w: 0, h: 0 });
    setZoom(initialFocal?.zoom ?? 1);
    setPan({ x: 0, y: 0 });
  }, [open, imageUrl, initialFocal]);

  useLayoutEffect(() => {
    if (!open) return;
    measureFrame();
    const ro = new ResizeObserver(() => measureFrame());
    if (viewportRef.current) ro.observe(viewportRef.current);
    return () => ro.disconnect();
  }, [open, measureFrame, frameAspect, ready]);

  useEffect(() => {
    if (!ready || !natural.w || !frame.w) return;
    const next = focalToPanZoom({
      focal: initialFocal ?? { x: 0.5, y: 0.5, zoom: 1 },
      imageW: natural.w,
      imageH: natural.h,
      frameW: frame.w,
      frameH: frame.h,
    });
    setZoom(next.zoom);
    setPan({ x: next.panX, y: next.panY });
  }, [ready, natural.w, natural.h, frame.w, frame.h, initialFocal]);

  const display = coverDisplaySize(
    natural.w || 1,
    natural.h || 1,
    frame.w || 1,
    frame.h || 1,
    zoom,
  );

  const applyPan = useCallback(
    (x: number, y: number, z: number = zoom) => {
      if (!natural.w || !frame.w) {
        setPan({ x, y });
        return;
      }
      const size = coverDisplaySize(
        natural.w,
        natural.h,
        frame.w,
        frame.h,
        z,
      );
      setPan(
        clampCoverPan(x, y, size.w, size.h, frame.w, frame.h),
      );
    },
    [natural.w, natural.h, frame.w, frame.h, zoom],
  );

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!ready) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origX: pan.x,
        origY: pan.y,
      };
    },
    [pan.x, pan.y, ready],
  );

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const dx = e.clientX - drag.startX;
      const dy = e.clientY - drag.startY;
      applyPan(drag.origX + dx, drag.origY + dy);
    },
    [applyPan],
  );

  const endDrag = useCallback((e: ReactPointerEvent<HTMLDivElement>) => {
    if (dragRef.current?.pointerId === e.pointerId) {
      dragRef.current = null;
      try {
        e.currentTarget.releasePointerCapture(e.pointerId);
      } catch {
        /* ignore */
      }
    }
  }, []);

  function setZoomClamped(next: number) {
    const z = clampZoom(next);
    setZoom(z);
    applyPan(pan.x, pan.y, z);
  }

  function currentFocal(): FocalPoint {
    if (!natural.w || !frame.w) {
      return { x: 0.5, y: 0.5, zoom: clampZoom(zoom) };
    }
    return panZoomToFocal({
      panX: pan.x,
      panY: pan.y,
      zoom,
      imageW: natural.w,
      imageH: natural.h,
      frameW: frame.w,
      frameH: frame.h,
    });
  }

  async function handleConfirm() {
    setBusy(true);
    busyRef.current = true;
    setError(null);
    try {
      const img = imgRef.current;
      if (!img || !img.naturalWidth) {
        throw new Error("Image not ready");
      }
      const n = currentFocal();
      if (mode === "focal") {
        await onConfirm({ focal: n });
        return;
      }
      const rect = computeCropRect({
        imageWidth: img.naturalWidth,
        imageHeight: img.naturalHeight,
        aspect: mode === "square" ? 1 : aspect,
        focusX: n.x,
        focusY: n.y,
        zoom: n.zoom,
      });
      const blob =
        mode === "square"
          ? await cropImageToBlob(img, rect, { outSize: 512 })
          : await cropCoverToBlob(img, rect, {
              outWidth: 1280,
              outHeight: Math.round(1280 / aspect),
            });
      await onConfirm({ focal: n, blob });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Crop failed");
    } finally {
      setBusy(false);
      busyRef.current = false;
    }
  }

  if (!open) return null;

  const imgLeft = frame.w ? (frame.w - display.w) / 2 + pan.x : 0;
  const imgTop = frame.h ? (frame.h - display.h) / 2 + pan.y : 0;

  const node = (
    <div
      className="modal-backdrop media-crop-backdrop"
      role="presentation"
      data-layer="cropper"
      onClick={guardedCancel}
    >
      <div
        ref={dialogRef}
        className="modal card media-crop-dialog glass-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={titleId}>{title}</h2>
        <p className="muted media-crop-hint">
          Drag the image · scroll or slider to zoom · cover-locked (no empty
          edges)
          {mode === "focal"
            ? " · framing saved as metadata (one original image)"
            : mode === "square"
              ? " · saves a square crop (circle preview)"
              : " · saves a cover crop"}
        </p>
        <div
          className={`media-crop-stage${mode === "square" ? " is-circle" : ""}`}
        >
          <div
            ref={viewportRef}
            className={`media-crop-viewport media-crop-frame--${mode}${
              mode === "square" ? " is-circle-preview" : ""
            }${
              mode !== "square" && frameAspect < 1
                ? " is-portrait"
                : mode !== "square"
                  ? " is-landscape"
                  : ""
            }`}
            style={{ aspectRatio: String(frameAspect) }}
            data-crop-aspect={frameAspect < 1 ? "portrait" : "landscape"}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={endDrag}
            onPointerCancel={endDrag}
            onWheel={(e) => {
              e.preventDefault();
              const delta = e.deltaY > 0 ? -0.08 : 0.08;
              setZoomClamped(zoom + delta);
            }}
          >
            <img
              ref={imgRef}
              src={imageUrl}
              alt=""
              className="media-crop-image"
              style={{
                width: display.w || "100%",
                height: display.h || "100%",
                left: imgLeft,
                top: imgTop,
              }}
              draggable={false}
              onLoad={(e) => {
                const el = e.currentTarget;
                setNatural({ w: el.naturalWidth, h: el.naturalHeight });
                setReady(true);
                requestAnimationFrame(() => measureFrame());
              }}
            />
            <div className="media-crop-thirds" aria-hidden="true" />
          </div>
        </div>
        <label className="media-crop-zoom">
          <span className="muted">Zoom</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={zoom}
            onChange={(e) => setZoomClamped(Number(e.target.value))}
          />
        </label>
        {error ? <div className="error-banner">{error}</div> : null}
        <div className="form-actions modal-actions">
          <button
            type="button"
            className="btn"
            onClick={guardedCancel}
            disabled={busy}
          >
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleConfirm()}
            disabled={busy || !ready}
          >
            {busy ? "Saving…" : confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );

  return createPortal(node, document.body);
}
