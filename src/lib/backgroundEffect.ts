/** Optional decorative background effect (localStorage). Layer over bg — never replaces it. */

export type BackgroundEffectStyle = "none" | "liquid-fluid";

export const BACKGROUND_EFFECT_KEY = "founder-os-background-effect";

export const BACKGROUND_EFFECTS: Record<
  BackgroundEffectStyle,
  { label: string; description: string }
> = {
  none: { label: "None", description: "No extra background motion" },
  "liquid-fluid": {
    label: "Liquid Fluid",
    description: "Soft drifting blurs over the background (lightweight CSS)",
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
