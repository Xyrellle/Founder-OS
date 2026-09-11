/** Appearance prefs: accent (localStorage) + helpers for custom background CSS. */

export type AccentMode = "default" | "auto" | "custom";

export type AccentPreset =
  | "emerald"
  | "cyan"
  | "blue"
  | "purple"
  | "pink"
  | "red"
  | "orange"
  | "white";

export const ACCENT_MODE_STORAGE_KEY = "founder-os-accent-mode";
export const ACCENT_COLOR_STORAGE_KEY = "founder-os-accent-color";
export const BACKGROUND_MODE_STORAGE_KEY = "founder-os-background-mode";

export type BackgroundMode = "default" | "custom";

export const ACCENT_PRESETS: Record<
  AccentPreset,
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

export const ACCENT_PRESET_ORDER: AccentPreset[] = [
  "emerald",
  "cyan",
  "blue",
  "purple",
  "pink",
  "red",
  "orange",
  "white",
];

/** CSS custom properties applied for custom/auto accent (cleared on Default). */
export const ACCENT_CSS_VAR_KEYS = [
  "--accent",
  "--accent-soft",
  "--accent-strong",
  "--accent-dim",
  "--accent-glow",
  "--accent-border",
  "--accent-border-hover",
  "--accent-surface",
  "--accent-focus",
  "--accent-selected",
  "--accent-icon",
  "--border",
  "--border-strong",
  "--border-subtle",
  "--edge-emerald",
  "--sidebar-neon-base",
  "--sidebar-neon-bright",
  "--sidebar-neon-soft",
  "--sidebar-neon-mid",
  "--sidebar-neon-glow",
  "--sidebar-neon-glow-soft",
  "--sidebar-neon-drop",
  "--search-edge-glow",
  "--search-glow-soft",
  "--search-glow-mid",
] as const;

export function parseAccentMode(value: string | null | undefined): AccentMode {
  if (value === "auto" || value === "custom" || value === "default") return value;
  return "default";
}

export function parseBackgroundMode(
  value: string | null | undefined,
): BackgroundMode {
  return value === "custom" ? "custom" : "default";
}

export function readStoredAccentMode(): AccentMode {
  try {
    return parseAccentMode(localStorage.getItem(ACCENT_MODE_STORAGE_KEY));
  } catch {
    return "default";
  }
}

export function persistAccentMode(mode: AccentMode): void {
  try {
    localStorage.setItem(ACCENT_MODE_STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
}

export function normalizeHex(value: string): string | null {
  const trimmed = value.trim();
  const short = /^#?([0-9a-fA-F]{3})$/.exec(trimmed);
  if (short) {
    const s = short[1]!;
    return (
      "#" +
      s
        .split("")
        .map((c) => c + c)
        .join("")
        .toLowerCase()
    );
  }
  const full = /^#?([0-9a-fA-F]{6})$/.exec(trimmed);
  if (!full) return null;
  return "#" + full[1]!.toLowerCase();
}

export function readStoredAccentColor(): string {
  try {
    const v = localStorage.getItem(ACCENT_COLOR_STORAGE_KEY);
    const n = v ? normalizeHex(v) : null;
    if (n) return n;
  } catch {
    /* ignore */
  }
  return "#34d399";
}

export function persistAccentColor(color: string): void {
  try {
    localStorage.setItem(ACCENT_COLOR_STORAGE_KEY, color);
  } catch {
    /* ignore */
  }
}

export function readStoredBackgroundMode(): BackgroundMode {
  try {
    return parseBackgroundMode(
      localStorage.getItem(BACKGROUND_MODE_STORAGE_KEY),
    );
  } catch {
    return "default";
  }
}

export function persistBackgroundMode(mode: BackgroundMode): void {
  try {
    localStorage.setItem(BACKGROUND_MODE_STORAGE_KEY, mode);
  } catch {
    /* ignore */
  }
}

function rgba(r: number, g: number, b: number, a: number): string {
  return `rgba(${Math.round(r)}, ${Math.round(g)}, ${Math.round(b)}, ${a})`;
}

/** Soften a hex into related decorative accent CSS vars (not status colors). */
export function accentVarsFromHex(hex: string): Record<string, string> {
  const rgb = hexToRgb(hex) ?? { r: 52, g: 211, b: 153 };
  const soft = lighten(rgb, 0.18);
  const strong = darken(rgb, 0.18);
  const neonBase = darken(rgb, 0.72);
  const neonBright = darken(rgb, 0.08);
  const neonSoft = lighten(rgb, 0.35);
  const neonMid = darken(rgb, 0.12);
  const { r, g, b } = rgb;
  return {
    "--accent": hex,
    "--accent-soft": rgbToHex(soft),
    "--accent-strong": rgbToHex(strong),
    "--accent-dim": rgba(r, g, b, 0.14),
    "--accent-glow": rgba(r, g, b, 0.22),
    "--accent-border": rgba(r, g, b, 0.14),
    "--accent-border-hover": rgba(r, g, b, 0.32),
    "--accent-surface": rgba(r, g, b, 0.12),
    "--accent-focus": rgba(r, g, b, 0.55),
    "--accent-selected": rgba(r, g, b, 0.22),
    "--accent-icon": hex,
    "--border": rgba(r, g, b, 0.12),
    "--border-strong": rgba(r, g, b, 0.24),
    "--border-subtle": rgba(r, g, b, 0.08),
    "--edge-emerald": rgba(r, g, b, 0.36),
    "--sidebar-neon-base": rgbToHex(neonBase),
    "--sidebar-neon-bright": rgbToHex(neonBright),
    "--sidebar-neon-soft": rgbToHex(neonSoft),
    "--sidebar-neon-mid": rgbToHex(neonMid),
    "--sidebar-neon-glow": rgba(r, g, b, 0.55),
    "--sidebar-neon-glow-soft": rgba(
      soft.r,
      soft.g,
      soft.b,
      0.32,
    ),
    "--sidebar-neon-drop": rgba(r, g, b, 0.35),
    "--search-edge-glow": rgba(r, g, b, 0.55),
    "--search-glow-soft": rgba(r, g, b, 0.16),
    "--search-glow-mid": rgba(r, g, b, 0.1),
  };
}

export function hexToRgb(
  hex: string,
): { r: number; g: number; b: number } | null {
  const n = normalizeHex(hex);
  if (!n) return null;
  const num = parseInt(n.slice(1), 16);
  return { r: (num >> 16) & 255, g: (num >> 8) & 255, b: num & 255 };
}

function rgbToHex({ r, g, b }: { r: number; g: number; b: number }): string {
  const clamp = (n: number) => Math.max(0, Math.min(255, Math.round(n)));
  return (
    "#" +
    [clamp(r), clamp(g), clamp(b)]
      .map((x) => x.toString(16).padStart(2, "0"))
      .join("")
  );
}

function lighten(
  rgb: { r: number; g: number; b: number },
  amount: number,
): { r: number; g: number; b: number } {
  return {
    r: rgb.r + (255 - rgb.r) * amount,
    g: rgb.g + (255 - rgb.g) * amount,
    b: rgb.b + (255 - rgb.b) * amount,
  };
}

function darken(
  rgb: { r: number; g: number; b: number },
  amount: number,
): { r: number; g: number; b: number } {
  return {
    r: rgb.r * (1 - amount),
    g: rgb.g * (1 - amount),
    b: rgb.b * (1 - amount),
  };
}

/**
 * Average dominant-ish color from an image URL via canvas (decorative only).
 * Returns null when canvas/CORS/decode fails.
 */
export async function analyzeImageAccent(
  imageUrl: string,
): Promise<string | null> {
  if (typeof document === "undefined") return null;
  try {
    const img = new Image();
    img.crossOrigin = "use-credentials";
    const loaded = new Promise<void>((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("image load failed"));
    });
    img.src = imageUrl;
    await loaded;
    const canvas = document.createElement("canvas");
    const size = 32;
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    let r = 0;
    let g = 0;
    let b = 0;
    let count = 0;
    for (let i = 0; i < data.length; i += 4) {
      const a = data[i + 3] ?? 0;
      if (a < 128) continue;
      const rr = data[i] ?? 0;
      const gg = data[i + 1] ?? 0;
      const bb = data[i + 2] ?? 0;
      // Skip near-black / near-white for nicer accents
      const max = Math.max(rr, gg, bb);
      const min = Math.min(rr, gg, bb);
      if (max < 40 || min > 230) continue;
      r += rr;
      g += gg;
      b += bb;
      count += 1;
    }
    if (!count) return null;
    return rgbToHex({
      r: r / count,
      g: g / count,
      b: b / count,
    });
  } catch {
    return null;
  }
}

export function clearAccentCssVars(el: HTMLElement = document.documentElement): void {
  for (const key of ACCENT_CSS_VAR_KEYS) {
    el.style.removeProperty(key);
  }
}

export function applyAccentCssVars(
  vars: Record<string, string>,
  el: HTMLElement = document.documentElement,
): void {
  for (const [k, v] of Object.entries(vars)) {
    el.style.setProperty(k, v);
  }
}
