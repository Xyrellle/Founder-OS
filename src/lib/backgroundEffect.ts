/**
 * Legacy Background Effect storage.
 * Liquid Fluid moved to Theme Preset — keep parse helpers for migration/tests.
 */

export type BackgroundEffectStyle = "none" | "liquid-fluid";

export const BACKGROUND_EFFECT_KEY = "founder-os-background-effect";

export const BACKGROUND_EFFECTS: Record<
  BackgroundEffectStyle,
  { label: string; description: string }
> = {
  none: { label: "None", description: "No extra background motion" },
  "liquid-fluid": {
    label: "Liquid Fluid",
    description: "Migrated to Theme Preset · Liquid Fluid",
  },
};

export const BACKGROUND_EFFECT_ORDER: BackgroundEffectStyle[] = [
  "none",
  "liquid-fluid",
];

export function parseBackgroundEffect(
  value: string | null | undefined,
): BackgroundEffectStyle {
  if (value === "liquid-fluid") return "liquid-fluid";
  return "none";
}

export function readStoredBackgroundEffect(): BackgroundEffectStyle {
  try {
    return parseBackgroundEffect(localStorage.getItem(BACKGROUND_EFFECT_KEY));
  } catch {
    return "none";
  }
}

export function persistBackgroundEffect(value: BackgroundEffectStyle): void {
  try {
    localStorage.setItem(BACKGROUND_EFFECT_KEY, value);
  } catch {
    /* ignore */
  }
}

/** One-shot migrate liquid-fluid background effect → theme preset storage. */
export function migrateLegacyLiquidFluidToThemePreset(): boolean {
  try {
    if (localStorage.getItem(BACKGROUND_EFFECT_KEY) !== "liquid-fluid") {
      return false;
    }
    localStorage.setItem("founder-os-theme-preset", "liquid-fluid");
    localStorage.setItem("founder-os-theme", "dark");
    localStorage.setItem(BACKGROUND_EFFECT_KEY, "none");
    return true;
  } catch {
    return false;
  }
}
