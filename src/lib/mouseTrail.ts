/** Mouse-trail preference (localStorage). Default off. Color independent of accent. */

export type MouseTrailPreference = "on" | "off";

export type MouseTrailColorMode = "default" | "preset" | "custom";

export type MouseTrailPreset =
  | "emerald"
  | "cyan"
  | "blue"
  | "purple"
  | "pink"
  | "red"
  | "orange"
  | "white";

export const MOUSE_TRAIL_STORAGE_KEY = "founder-os-mouse-trail";
export const MOUSE_TRAIL_COLOR_MODE_KEY = "founder-os-mouse-trail-color-mode";
export const MOUSE_TRAIL_PRESET_KEY = "founder-os-mouse-trail-preset";
export const MOUSE_TRAIL_CUSTOM_KEY = "founder-os-mouse-trail-custom";

export const MOUSE_TRAIL_PRESETS: Record<
  MouseTrailPreset,
  { label: string; hex: string }
> = {
  emerald: { label: "Emerald", hex: "#34d399" },
  cyan: { label: "Cyan", hex: "#22d3ee" },
  blue: { label: "Blue", hex: "#60a5fa" },
  purple: { label: "Purple", hex: "#c084fc" },
  pink: { label: "Pink", hex: "#f472b6" },
  red: { label: "Red", hex: "#f87171" },
  orange: { label: "Orange", hex: "#fb923c" },
  white: { label: "White", hex: "#f8fafc" },
};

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

export function parseMouseTrailColorMode(
  value: string | null | undefined,
): MouseTrailColorMode {
  if (value === "preset" || value === "custom" || value === "default") {
    return value;
  }
  return "default";
}

export function parseMouseTrailPreset(
  value: string | null | undefined,
): MouseTrailPreset {
  if (value && value in MOUSE_TRAIL_PRESETS) return value as MouseTrailPreset;
  return "emerald";
}

export function readStoredMouseTrailColorMode(): MouseTrailColorMode {
  try {
    return parseMouseTrailColorMode(
      localStorage.getItem(MOUSE_TRAIL_COLOR_MODE_KEY),
    );
  } catch {
    return "default";
  }
}

export function persistMouseTrailColorMode(mode: MouseTrailColorMode): void {
  try {
    localStorage.setItem(MOUSE_TRAIL_COLOR_MODE_KEY, mode);
  } catch {
    /* ignore */
  }
}

export function readStoredMouseTrailPreset(): MouseTrailPreset {
  try {
    return parseMouseTrailPreset(localStorage.getItem(MOUSE_TRAIL_PRESET_KEY));
  } catch {
    return "emerald";
  }
}

export function persistMouseTrailPreset(preset: MouseTrailPreset): void {
  try {
    localStorage.setItem(MOUSE_TRAIL_PRESET_KEY, preset);
  } catch {
    /* ignore */
  }
}

export function readStoredMouseTrailCustom(): string {
  try {
    const v = localStorage.getItem(MOUSE_TRAIL_CUSTOM_KEY);
    if (v && /^#[0-9a-fA-F]{6}$/.test(v)) return v;
  } catch {
    /* ignore */
  }
  return "#34d399";
}

export function persistMouseTrailCustom(color: string): void {
  try {
    localStorage.setItem(MOUSE_TRAIL_CUSTOM_KEY, color);
  } catch {
    /* ignore */
  }
}

export function resetMouseTrailColorPrefs(): void {
  persistMouseTrailColorMode("default");
  persistMouseTrailPreset("emerald");
  persistMouseTrailCustom("#34d399");
}

/** Resolve effective trail hex; null means use theme CSS defaults (Dark emerald / Soft Light sage). */
export function resolveMouseTrailHex(args: {
  mode: MouseTrailColorMode;
  preset: MouseTrailPreset;
  custom: string;
}): string | null {
  if (args.mode === "default") return null;
  if (args.mode === "preset") return MOUSE_TRAIL_PRESETS[args.preset].hex;
  return args.custom;
}

export function applyMouseTrailColorVars(
  hex: string | null,
  el: HTMLElement = document.documentElement,
): void {
  if (!hex) {
    for (const key of [
      "--mouse-trail-core",
      "--mouse-trail-mid",
      "--mouse-trail-glow",
      "--mouse-trail-halo",
      "--mouse-trail-pulse",
    ]) {
      el.style.removeProperty(key);
    }
    return;
  }
  const m = /^#?([0-9a-fA-F]{6})$/.exec(hex.trim());
  if (!m) return;
  const n = parseInt(m[1]!, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  el.style.setProperty("--mouse-trail-core", hex);
  el.style.setProperty(
    "--mouse-trail-mid",
    `color-mix(in srgb, ${hex} 78%, transparent)`,
  );
  el.style.setProperty("--mouse-trail-glow", `rgba(${r}, ${g}, ${b}, 0.42)`);
  el.style.setProperty("--mouse-trail-halo", `rgba(${r}, ${g}, ${b}, 0.22)`);
  el.style.setProperty("--mouse-trail-pulse", `rgba(${r}, ${g}, ${b}, 0.55)`);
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
