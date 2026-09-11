/** Neon edge animation preference (localStorage). Default on. */

export type NeonEdgePreference = "on" | "off";

export const NEON_EDGE_STORAGE_KEY = "founder-os-neon-edge";

export function parseNeonEdgePreference(
  value: string | null | undefined,
): NeonEdgePreference {
  return value === "off" ? "off" : "on";
}

export function readStoredNeonEdgePreference(): NeonEdgePreference {
  try {
    return parseNeonEdgePreference(
      localStorage.getItem(NEON_EDGE_STORAGE_KEY),
    );
  } catch {
    return "on";
  }
}

export function persistNeonEdgePreference(pref: NeonEdgePreference): void {
  try {
    localStorage.setItem(NEON_EDGE_STORAGE_KEY, pref);
  } catch {
    /* ignore */
  }
}

/** Apply data attribute on documentElement for CSS. */
export function applyNeonEdgePreference(pref: NeonEdgePreference): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-neon-edge", pref);
}
