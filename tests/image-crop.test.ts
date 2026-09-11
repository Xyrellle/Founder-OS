import { describe, expect, it } from "vitest";
import {
  clamp01,
  clampCoverPan,
  clampZoom,
  computeCropRect,
  coverDisplaySize,
  focalToPanZoom,
  normalizeFocal,
  panZoomToFocal,
  parseFocalJson,
  serializeFocal,
  SIDEBAR_BACKGROUND_ASPECT,
  MAIN_BACKGROUND_ASPECT,
} from "../src/lib/imageCrop";

describe("focal parse/normalize", () => {
  it("clamps and serializes", () => {
    expect(clamp01(1.5)).toBe(1);
    expect(clamp01(-1)).toBe(0);
    expect(clampZoom(0.2)).toBe(1);
    expect(clampZoom(9)).toBe(3);
    const f = normalizeFocal({ x: 0.25, y: 0.75, zoom: 1.5 });
    expect(f).toEqual({ x: 0.25, y: 0.75, zoom: 1.5 });
    expect(parseFocalJson(serializeFocal(f))).toEqual(f);
    expect(parseFocalJson("nope")).toBeNull();
  });
});

describe("aspects", () => {
  it("uses landscape main and portrait sidebar", () => {
    expect(MAIN_BACKGROUND_ASPECT).toBeCloseTo(16 / 9, 5);
    expect(SIDEBAR_BACKGROUND_ASPECT).toBeLessThan(0.5);
    expect(SIDEBAR_BACKGROUND_ASPECT).toBeGreaterThan(0.2);
  });
});

describe("computeCropRect", () => {
  it("keeps crop inside image bounds", () => {
    const rect = computeCropRect({
      imageWidth: 1000,
      imageHeight: 500,
      aspect: 1,
      focusX: 0.5,
      focusY: 0.5,
      zoom: 1,
    });
    expect(rect.sw).toBeCloseTo(500, 0);
    expect(rect.sh).toBeCloseTo(500, 0);
    expect(rect.sx).toBeGreaterThanOrEqual(0);
    expect(rect.sy).toBeGreaterThanOrEqual(0);
    expect(rect.sx + rect.sw).toBeLessThanOrEqual(1000 + 0.01);
    expect(rect.sy + rect.sh).toBeLessThanOrEqual(500 + 0.01);
  });

  it("zooms in around focus", () => {
    const wide = computeCropRect({
      imageWidth: 1000,
      imageHeight: 1000,
      aspect: 1,
      focusX: 0.2,
      focusY: 0.8,
      zoom: 2,
    });
    expect(wide.sw).toBeCloseTo(500, 0);
    expect(wide.sx).toBeLessThan(250);
  });
});

describe("cover clamp", () => {
  it("never allows blank pixels when panning", () => {
    const frameW = 200;
    const frameH = 400;
    const size = coverDisplaySize(1000, 500, frameW, frameH, 1);
    expect(size.w).toBeGreaterThanOrEqual(frameW - 0.01);
    expect(size.h).toBeGreaterThanOrEqual(frameH - 0.01);
    const pan = clampCoverPan(9999, -9999, size.w, size.h, frameW, frameH);
    expect(Math.abs(pan.x)).toBeLessThanOrEqual((size.w - frameW) / 2 + 0.01);
    expect(Math.abs(pan.y)).toBeLessThanOrEqual((size.h - frameH) / 2 + 0.01);
  });

  it("round-trips focal ↔ pan/zoom (stable under cover clamp)", () => {
    const focal = { x: 0.45, y: 0.55, zoom: 1.4 };
    const mid = focalToPanZoom({
      focal,
      imageW: 1200,
      imageH: 800,
      frameW: 320,
      frameH: 180,
    });
    const back = panZoomToFocal({
      panX: mid.panX,
      panY: mid.panY,
      zoom: mid.zoom,
      imageW: 1200,
      imageH: 800,
      frameW: 320,
      frameH: 180,
    });
    expect(back.zoom).toBeCloseTo(focal.zoom, 5);
    expect(back.x).toBeCloseTo(focal.x, 2);
    expect(back.y).toBeCloseTo(focal.y, 2);
    // Idempotent after clamp
    const mid2 = focalToPanZoom({
      focal: back,
      imageW: 1200,
      imageH: 800,
      frameW: 320,
      frameH: 180,
    });
    const back2 = panZoomToFocal({
      panX: mid2.panX,
      panY: mid2.panY,
      zoom: mid2.zoom,
      imageW: 1200,
      imageH: 800,
      frameW: 320,
      frameH: 180,
    });
    expect(back2.x).toBeCloseTo(back.x, 5);
    expect(back2.y).toBeCloseTo(back.y, 5);
  });
});

describe("sidebar portrait cover", () => {
  it("keeps cover fill for tall sidebar aspect", () => {
    const frameW = 248;
    const frameH = 900;
    expect(SIDEBAR_BACKGROUND_ASPECT).toBeCloseTo(frameW / frameH, 5);
    const size = coverDisplaySize(1600, 900, frameW, frameH, 1);
    expect(size.w).toBeGreaterThanOrEqual(frameW - 0.01);
    expect(size.h).toBeGreaterThanOrEqual(frameH - 0.01);
    const pan = clampCoverPan(5000, -5000, size.w, size.h, frameW, frameH);
    expect(Math.abs(pan.x)).toBeLessThanOrEqual((size.w - frameW) / 2 + 0.01);
    expect(Math.abs(pan.y)).toBeLessThanOrEqual((size.h - frameH) / 2 + 0.01);
    const rect = computeCropRect({
      imageWidth: 1600,
      imageHeight: 900,
      aspect: SIDEBAR_BACKGROUND_ASPECT,
      focusX: 0.5,
      focusY: 0.4,
      zoom: 1.2,
    });
    expect(rect.sw / rect.sh).toBeCloseTo(SIDEBAR_BACKGROUND_ASPECT, 3);
    expect(rect.sx).toBeGreaterThanOrEqual(0);
    expect(rect.sy).toBeGreaterThanOrEqual(0);
    expect(rect.sx + rect.sw).toBeLessThanOrEqual(1600 + 0.01);
    expect(rect.sy + rect.sh).toBeLessThanOrEqual(900 + 0.01);
  });
});
