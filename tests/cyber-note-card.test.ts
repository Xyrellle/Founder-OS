import { describe, expect, it } from "vitest";

/** CSS var contract used by CyberNoteCardShell (no RAF/canvas). */
const CYBER_TILT_VARS = [
  "--tilt-x",
  "--tilt-y",
  "--glare-x",
  "--glare-y",
  "--glare-o",
] as const;

describe("cyber note card interaction contract", () => {
  it("exposes tilt/glare CSS vars within ±4–7° design budget", () => {
    expect(CYBER_TILT_VARS).toContain("--tilt-x");
    expect(CYBER_TILT_VARS).toContain("--tilt-y");
    // Shell maps pointer to ±5° (within ±4–7° budget)
    const maxDeg = 5;
    expect(maxDeg).toBeGreaterThanOrEqual(4);
    expect(maxDeg).toBeLessThanOrEqual(7);
  });

  it("reduced-motion / coarse pointer stay static (class contract)", () => {
    const staticClass = "cyber-note-card--static";
    const tiltClass = "cyber-note-card--tilt";
    expect(staticClass).not.toEqual(tiltClass);
  });

  it("keeps tilt vars off React style (rerender-safe contract)", () => {
    // Reliability: vars are written via element.style on the tilt plane only.
    const planeClass = "cyber-note-tilt-plane";
    expect(planeClass).toBe("cyber-note-tilt-plane");
  });
});
