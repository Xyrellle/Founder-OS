/** Mouse-trail preference (localStorage). Default off. Color independent of accent. */

export type MouseTrailPreference = "on" | "off";

export type MouseTrailColorMode = "default" | "preset" | "custom";

/** Color presets — Emerald removed (effect styles replace that role). */
export type MouseTrailPreset =
  | "cyan"
  | "blue"
  | "purple"
  | "pink"
  | "red"
  | "orange"
  | "white";

export type MouseTrailEffectStyle =
  | "soft"
  | "glow"
  | "comet"
  | "spark"
  | "dots"
  | "ribbon";

export const MOUSE_TRAIL_STORAGE_KEY = "founder-os-mouse-trail";
export const MOUSE_TRAIL_COLOR_MODE_KEY = "founder-os-mouse-trail-color-mode";
export const MOUSE_TRAIL_PRESET_KEY = "founder-os-mouse-trail-preset";
export const MOUSE_TRAIL_CUSTOM_KEY = "founder-os-mouse-trail-custom";
export const MOUSE_TRAIL_EFFECT_KEY = "founder-os-mouse-trail-effect";

export const MOUSE_TRAIL_PRESETS: Record<
  MouseTrailPreset,
  { label: string; hex: string }
> = {
  cyan: { label: "Cyan", hex: "#22d3ee" },
  blue: { label: "Blue", hex: "#60a5fa" },
  purple: { label: "Purple", hex: "#c084fc" },
  pink: { label: "Pink", hex: "#f472b6" },
  red: { label: "Red", hex: "#f87171" },
  orange: { label: "Orange", hex: "#fb923c" },
  white: { label: "White", hex: "#f8fafc" },
};

export const MOUSE_TRAIL_EFFECTS: Record<
  MouseTrailEffectStyle,
  { label: string; description: string }
> = {
  soft: { label: "Soft", description: "Gentle fading dots" },
  glow: { label: "Glow", description: "Wider luminous halo" },
  comet: { label: "Comet", description: "Stretched motion streak" },
  spark: { label: "Spark", description: "Bright brief sparks" },
  dots: { label: "Dots", description: "Discrete point trail" },
  ribbon: { label: "Ribbon", description: "Smooth connected ribbon" },
};

export const MOUSE_TRAIL_EFFECT_ORDER: MouseTrailEffectStyle[] = [
  "soft",
  "glow",
  "comet",
  "spark",
  "dots",
  "ribbon",
];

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
  // Migrate legacy "emerald" → cyan
  if (value === "emerald") return "cyan";
  return "cyan";
}

export function parseMouseTrailEffect(
  value: string | null | undefined,
): MouseTrailEffectStyle {
  if (value && value in MOUSE_TRAIL_EFFECTS) {
    return value as MouseTrailEffectStyle;
  }
  return "soft";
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
    return "cyan";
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
  return "#22d3ee";
}

export function persistMouseTrailCustom(color: string): void {
  try {
    localStorage.setItem(MOUSE_TRAIL_CUSTOM_KEY, color);
  } catch {
    /* ignore */
  }
}

export function readStoredMouseTrailEffect(): MouseTrailEffectStyle {
  try {
    return parseMouseTrailEffect(localStorage.getItem(MOUSE_TRAIL_EFFECT_KEY));
  } catch {
    return "soft";
  }
}

export function persistMouseTrailEffect(effect: MouseTrailEffectStyle): void {
  try {
    localStorage.setItem(MOUSE_TRAIL_EFFECT_KEY, effect);
  } catch {
    /* ignore */
  }
}

export function resetMouseTrailColorPrefs(): void {
  persistMouseTrailColorMode("default");
  persistMouseTrailPreset("cyan");
  persistMouseTrailCustom("#22d3ee");
}

/** Resolve effective trail hex; null means use theme CSS defaults. */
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
