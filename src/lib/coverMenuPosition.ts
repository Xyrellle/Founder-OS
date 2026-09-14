/**
 * Adaptive Cover ▾ menu placement (portal + collision).
 * Prefer below; flip above only when space below is insufficient.
 * Never place under the sticky top utility bar; keep fully in viewport.
 */

export type RectLike = {
  top: number;
  bottom: number;
  left: number;
  right: number;
  width: number;
  height: number;
};

export type CoverMenuPlacement = "below" | "above";

export type CoverMenuPosition = {
  top: number;
  left: number;
  placement: CoverMenuPlacement;
  maxHeight: number;
};

export type CoverMenuPositionInput = {
  trigger: RectLike;
  /** Measured or estimated menu box. */
  menu: { width: number; height: number };
  viewport: { width: number; height: number };
  /**
   * Y inset from viewport top that must stay clear (sticky topbar bottom).
   * Menu must not render above this line.
   */
  topbarInset: number;
  gap?: number;
  pad?: number;
};

export const COVER_MENU_GAP = 6;
export const COVER_MENU_VIEWPORT_PAD = 8;
/** ~3 actions; refined after mount via getBoundingClientRect. */
export const COVER_MENU_ESTIMATED_HEIGHT = 140;
export const COVER_MENU_MIN_WIDTH = 176; // 11rem @ 16px

/**
 * Pure collision placement for the Cover ▾ floating menu.
 */
export function computeCoverMenuPosition(
  input: CoverMenuPositionInput,
): CoverMenuPosition {
  const gap = input.gap ?? COVER_MENU_GAP;
  const pad = input.pad ?? COVER_MENU_VIEWPORT_PAD;
  const { trigger, menu, viewport } = input;
  const topbarInset = Math.max(pad, input.topbarInset);

  const spaceBelow = viewport.height - trigger.bottom - pad;
  const spaceAbove = trigger.top - topbarInset;

  const need = menu.height + gap;
  const canBelow = spaceBelow >= need;
  const canAbove = spaceAbove >= need;

  let placement: CoverMenuPlacement;
  if (canBelow) {
    placement = "below";
  } else if (canAbove) {
    placement = "above";
  } else {
    // Insufficient on both sides — pick the larger pocket.
    placement = spaceBelow >= spaceAbove ? "below" : "above";
  }

  const maxHeight = Math.max(
    48,
    Math.min(
      menu.height,
      placement === "below"
        ? Math.max(48, spaceBelow - gap)
        : Math.max(48, spaceAbove - gap),
    ),
  );

  let top: number;
  if (placement === "below") {
    top = trigger.bottom + gap;
    const maxTop = viewport.height - pad - maxHeight;
    if (top > maxTop) top = Math.max(topbarInset, maxTop);
  } else {
    top = trigger.top - gap - maxHeight;
    if (top < topbarInset) top = topbarInset;
    const maxTop = viewport.height - pad - maxHeight;
    if (top > maxTop) top = Math.max(topbarInset, maxTop);
  }

  // Right-align to trigger (legacy `.cover-menu { right: 0 }`), then clamp.
  let left = trigger.right - menu.width;
  const maxLeft = viewport.width - pad - menu.width;
  if (left > maxLeft) left = Math.max(pad, maxLeft);
  if (left < pad) left = pad;

  return { top, left, placement, maxHeight };
}

/**
 * Sticky top utility bar bottom edge in viewport coords (or CSS --topbar-height).
 */
export function readTopbarInset(
  doc: Document = document,
  win: Window = window,
): number {
  const bar = doc.querySelector(".top-utility-bar");
  if (bar) {
    const r = bar.getBoundingClientRect();
    if (r.height > 0 && r.bottom > 0) {
      return Math.ceil(r.bottom);
    }
  }
  const raw = win
    .getComputedStyle(doc.documentElement)
    .getPropertyValue("--topbar-height")
    .trim();
  if (raw.endsWith("rem")) {
    const rem = parseFloat(raw);
    const root =
      parseFloat(win.getComputedStyle(doc.documentElement).fontSize) || 16;
    return Number.isFinite(rem) ? Math.ceil(rem * root) : 56;
  }
  if (raw.endsWith("px")) {
    const px = parseFloat(raw);
    return Number.isFinite(px) ? Math.ceil(px) : 56;
  }
  return 56;
}
