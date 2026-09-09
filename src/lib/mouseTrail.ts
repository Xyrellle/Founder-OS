/** Mouse-trail preference (localStorage). Default off. */

export type MouseTrailPreference = "on" | "off";

export const MOUSE_TRAIL_STORAGE_KEY = "founder-os-mouse-trail";

/** Parse stored value; only exact "on" enables. Default off. */
export function parseMouseTrailPreference(
  value: string | null | undefined,
): MouseTrailPreference {
  return value === "on" ? "on" : "off";
}

export function readStoredMouseTrailPreference(): MouseTrailPreference {
  try {
    return parseMouseTrailPreference(
      localStorage.getItem(MOUSE_TRAIL_STORAGE_KEY),
    );
  } catch {
    return "off";
  }
}

export function persistMouseTrailPreference(
  value: MouseTrailPreference,
): void {
  try {
    localStorage.setItem(MOUSE_TRAIL_STORAGE_KEY, value);
  } catch {
    /* private mode / quota — ignore */
  }
}

/** True when the environment can show a fine-pointer trail. */
export function mouseTrailEnvironmentOk(): boolean {
  if (typeof window === "undefined" || typeof matchMedia === "undefined") {
    return false;
  }
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return false;
  if (matchMedia("(pointer: coarse)").matches) return false;
  if (!matchMedia("(pointer: fine)").matches) return false;
  return true;
}
