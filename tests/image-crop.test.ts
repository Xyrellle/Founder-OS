import { describe, expect, it } from "vitest";
import {
  clamp01,
  clampZoom,
  computeCropRect,
  normalizeFocal,
  parseFocalJson,
  serializeFocal,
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
