/** Appearance theme + theme presets for Founder OS (CSS data-theme + localStorage). */

export type Theme = "dark" | "light";

/** High-level Appearance Theme Preset (owns dark/light + stage engines). */
export type ThemePreset =
  | "founder-dark"
  | "founder-soft-light"
  | "liquid-fluid"
  | "matrix";

export const THEME_STORAGE_KEY = "founder-os-theme";
export const THEME_PRESET_KEY = "founder-os-theme-preset";
/** Legacy Background Effect key — migrated into Theme Preset. */
export const LEGACY_BACKGROUND_EFFECT_KEY = "founder-os-background-effect";

export const THEME_PRESETS: Record<
  ThemePreset,
  { label: string; description: string }
> = {
  "founder-dark": {
    label: "Founder Dark",
    description: "Cinematic emerald night",
  },
  "founder-soft-light": {
    label: "Founder Soft Light",
    description: "Dim daylight sage / stone glass",
  },
  "liquid-fluid": {
    label: "Liquid Fluid",
    description: "Mouse-reactive fluid canvas over the main stage",
  },
  matrix: {
    label: "Matrix",
    description: "Classic green digital rain over the main stage",
  },
};

export const THEME_PRESET_ORDER: ThemePreset[] = [
  "founder-dark",
  "founder-soft-light",
  "liquid-fluid",
  "matrix",
];

/** Parse a stored or attribute value; anything other than "light" → dark. */
export function parseTheme(value: string | null | undefined): Theme {
  return value === "light" ? "light" : "dark";
}

export function themeFromPreset(preset: ThemePreset): Theme {
  return preset === "founder-soft-light" ? "light" : "dark";
}

/** Presets that own the main stage visually (mute photo bg; XOR engines). */
export function presetOwnsMainStage(preset: ThemePreset): boolean {
  return preset === "liquid-fluid" || preset === "matrix";
}

export function parseThemePreset(
  value: string | null | undefined,
): ThemePreset {
  if (
    value === "founder-dark" ||
    value === "founder-soft-light" ||
    value === "liquid-fluid" ||
    value === "matrix"
  ) {
    return value;
  }
  // Legacy aliases
  if (value === "dark") return "founder-dark";
  if (value === "light") return "founder-soft-light";
  if (value === "liquid" || value === "liquid-fluid") return "liquid-fluid";
  return "founder-dark";
}

export function applyTheme(theme: Theme): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", theme);
}

export function applyThemePreset(preset: ThemePreset): void {
  if (typeof document === "undefined") return;
  const theme = themeFromPreset(preset);
  applyTheme(theme);
  document.documentElement.setAttribute("data-theme-preset", preset);
}

export function readStoredTheme(): Theme {
  try {
    return parseTheme(localStorage.getItem(THEME_STORAGE_KEY));
  } catch {
    return "dark";
  }
}

export function persistTheme(theme: Theme): void {
  try {
    localStorage.setItem(THEME_STORAGE_KEY, theme);
  } catch {
    /* private mode / quota — ignore */
  }
}

/**
 * Read theme preset. Migrates legacy backgroundEffect=liquid-fluid once.
 * Also syncs from founder-os-theme when preset key is missing.
 */
export function readStoredThemePreset(): ThemePreset {
  try {
    const stored = localStorage.getItem(THEME_PRESET_KEY);
    if (stored) return parseThemePreset(stored);

    // Migrate legacy Background Effect → Theme Preset
    const legacyFx = localStorage.getItem(LEGACY_BACKGROUND_EFFECT_KEY);
    if (legacyFx === "liquid-fluid") {
      localStorage.setItem(THEME_PRESET_KEY, "liquid-fluid");
      localStorage.setItem(LEGACY_BACKGROUND_EFFECT_KEY, "none");
      localStorage.setItem(THEME_STORAGE_KEY, "dark");
      return "liquid-fluid";
    }

    const theme = parseTheme(localStorage.getItem(THEME_STORAGE_KEY));
    const preset: ThemePreset =
      theme === "light" ? "founder-soft-light" : "founder-dark";
    localStorage.setItem(THEME_PRESET_KEY, preset);
    return preset;
  } catch {
    return "founder-dark";
  }
}

export function persistThemePreset(preset: ThemePreset): void {
  try {
    localStorage.setItem(THEME_PRESET_KEY, preset);
    localStorage.setItem(THEME_STORAGE_KEY, themeFromPreset(preset));
    // Ensure legacy effect key does not re-trigger migration
    if (localStorage.getItem(LEGACY_BACKGROUND_EFFECT_KEY) === "liquid-fluid") {
      localStorage.setItem(LEGACY_BACKGROUND_EFFECT_KEY, "none");
    }
  } catch {
    /* ignore */
  }
}

/** Toggle helper: Dark ↔ Soft Light; Liquid Fluid / Matrix → Soft Light. */
export function toggleThemePreset(current: ThemePreset): ThemePreset {
  if (current === "founder-soft-light") return "founder-dark";
  return "founder-soft-light";
}
