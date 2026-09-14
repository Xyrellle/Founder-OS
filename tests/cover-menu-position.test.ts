import { describe, expect, it } from "vitest";
import {
  COVER_MENU_ESTIMATED_HEIGHT,
  COVER_MENU_MIN_WIDTH,
  computeCoverMenuPosition,
} from "../src/lib/coverMenuPosition";

const menu = { width: COVER_MENU_MIN_WIDTH, height: COVER_MENU_ESTIMATED_HEIGHT };
const viewport = { width: 1280, height: 800 };
const topbarInset = 56;

function triggerAt(partial: {
  top: number;
  left?: number;
  width?: number;
  height?: number;
}) {
  const width = partial.width ?? 96;
  const height = partial.height ?? 32;
  const left = partial.left ?? 1100;
  return {
    top: partial.top,
    bottom: partial.top + height,
    left,
    right: left + width,
    width,
    height,
  };
}

describe("computeCoverMenuPosition", () => {
  it("opens downward when there is space below", () => {
    const pos = computeCoverMenuPosition({
      trigger: triggerAt({ top: 200 }),
      menu,
      viewport,
      topbarInset,
    });
    expect(pos.placement).toBe("below");
    expect(pos.top).toBeGreaterThan(triggerAt({ top: 200 }).bottom);
    expect(pos.top + pos.maxHeight).toBeLessThanOrEqual(viewport.height - 8);
  });

  it("flips upward when space below is insufficient", () => {
    // Trigger near bottom of viewport
    const pos = computeCoverMenuPosition({
      trigger: triggerAt({ top: 720 }),
      menu,
      viewport,
      topbarInset,
    });
    expect(pos.placement).toBe("above");
    expect(pos.top).toBeGreaterThanOrEqual(topbarInset);
    expect(pos.top + pos.maxHeight).toBeLessThanOrEqual(720);
  });

  it("never places menu under the sticky topbar when flipping up", () => {
    // Trigger just below topbar — almost no room above or below for full menu
    const pos = computeCoverMenuPosition({
      trigger: triggerAt({ top: 70 }),
      menu: { width: COVER_MENU_MIN_WIDTH, height: 200 },
      viewport: { width: 400, height: 200 },
      topbarInset: 56,
      gap: 6,
      pad: 8,
    });
    expect(pos.top).toBeGreaterThanOrEqual(56);
  });

  it("right-aligns to trigger and stays in viewport horizontally", () => {
    const t = triggerAt({ top: 300, left: 1200, width: 80 });
    const pos = computeCoverMenuPosition({
      trigger: t,
      menu,
      viewport,
      topbarInset,
    });
    expect(pos.left + menu.width).toBeLessThanOrEqual(viewport.width - 8);
    expect(pos.left).toBeGreaterThanOrEqual(8);
  });

  it("clamps left edge on narrow mobile viewports", () => {
    const pos = computeCoverMenuPosition({
      trigger: triggerAt({ top: 180, left: 8, width: 88 }),
      menu,
      viewport: { width: 360, height: 640 },
      topbarInset: 48,
    });
    expect(pos.left).toBeGreaterThanOrEqual(8);
    expect(pos.left + menu.width).toBeLessThanOrEqual(360 - 8);
  });

  it("prefers below when both sides fit", () => {
    const pos = computeCoverMenuPosition({
      trigger: triggerAt({ top: 400 }),
      menu,
      viewport,
      topbarInset,
    });
    expect(pos.placement).toBe("below");
  });
});
