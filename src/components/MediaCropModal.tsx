import {
  useCallback,
  useEffect,
  useId,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  clamp01,
  clampZoom,
  computeCropRect,
  cropCoverToBlob,
  cropImageToBlob,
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
 * Lightweight pan/zoom cropper. Focal mode returns focus metadata only;
 * square/cover also encode a cropped Blob for R2 upload.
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
  const dialogRef = useModalA11y(open, onCancel);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const [focal, setFocal] = useState<FocalPoint>(
    initialFocal ?? { x: 0.5, y: 0.5, zoom: 1 },
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ready, setReady] = useState(false);
  const dragRef = useRef<{
    pointerId: number;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);

  useEffect(() => {
    if (!open) return;
    setFocal(initialFocal ?? { x: 0.5, y: 0.5, zoom: 1 });
    setError(null);
    setBusy(false);
    setReady(false);
  }, [open, imageUrl, initialFocal]);

  const onPointerDown = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      if (!ready) return;
      e.currentTarget.setPointerCapture(e.pointerId);
      dragRef.current = {
        pointerId: e.pointerId,
        startX: e.clientX,
        startY: e.clientY,
        origX: focal.x,
        origY: focal.y,
      };
    },
    [focal.x, focal.y, ready],
  );

  const onPointerMove = useCallback(
    (e: ReactPointerEvent<HTMLDivElement>) => {
      const drag = dragRef.current;
      if (!drag || drag.pointerId !== e.pointerId) return;
      const frame = e.currentTarget.getBoundingClientRect();
      const dx = (e.clientX - drag.startX) / Math.max(1, frame.width);
      const dy = (e.clientY - drag.startY) / Math.max(1, frame.height);
      const sensitivity = 1 / Math.max(1, focal.zoom);
      setFocal((prev) => ({
        ...prev,
        x: clamp01(drag.origX - dx * sensitivity),
        y: clamp01(drag.origY - dy * sensitivity),
      }));
    },
    [focal.zoom],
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

  async function handleConfirm() {
    setBusy(true);
    setError(null);
    try {
      const img = imgRef.current;
      if (!img || !img.naturalWidth) {
        throw new Error("Image not ready");
      }
      const n = {
        x: clamp01(focal.x),
        y: clamp01(focal.y),
        zoom: clampZoom(focal.zoom),
      };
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
    }
  }

  if (!open) return null;

  const frameAspect = mode === "square" ? 1 : aspect;
  const pos = `${(focal.x * 100).toFixed(2)}% ${(focal.y * 100).toFixed(2)}%`;

  return (
    <div
      className="modal-backdrop media-crop-backdrop"
      role="presentation"
      onClick={onCancel}
    >
      <div
        ref={dialogRef}
        className="modal card media-crop-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id={titleId}>{title}</h2>
        <p className="muted media-crop-hint">
          Drag to reframe · slider to zoom
          {mode === "focal"
            ? " · framing saved as metadata (one original image)"
            : mode === "square"
              ? " · saves a square crop (circle preview)"
              : " · saves a cover crop"}
        </p>
        <div
          className={`media-crop-frame media-crop-frame--${mode}${
            mode === "square" ? " is-circle-preview" : ""
          }`}
          style={{ aspectRatio: String(frameAspect) }}
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          onWheel={(e) => {
            e.preventDefault();
            const delta = e.deltaY > 0 ? -0.08 : 0.08;
            setFocal((prev) => ({
              ...prev,
              zoom: clampZoom(prev.zoom + delta),
            }));
          }}
        >
          <img
            ref={imgRef}
            src={imageUrl}
            alt=""
            className="media-crop-image"
            style={{
              objectPosition: pos,
              transform: `scale(${focal.zoom})`,
              transformOrigin: pos,
            }}
            draggable={false}
            onLoad={() => setReady(true)}
          />
        </div>
        <label className="media-crop-zoom">
          <span className="muted">Zoom</span>
          <input
            type="range"
            min={1}
            max={3}
            step={0.01}
            value={focal.zoom}
            onChange={(e) =>
              setFocal((prev) => ({
                ...prev,
                zoom: clampZoom(Number(e.target.value)),
              }))
            }
          />
        </label>
        {error ? <div className="error-banner">{error}</div> : null}
        <div className="form-actions modal-actions">
          <button
            type="button"
            className="btn"
            onClick={onCancel}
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
}
