/** Note appearance presets — independent of app Accent. */

export type NoteAppearanceId =
  | "default"
  | "amber"
  | "orange"
  | "rose"
  | "purple"
  | "blue"
  | "cyan"
  | "green"
  | "stone"
  | "custom";

export const NOTE_APPEARANCE_ORDER: NoteAppearanceId[] = [
  "default",
  "amber",
  "orange",
  "rose",
  "purple",
  "blue",
  "cyan",
  "green",
  "stone",
  "custom",
];

export const NOTE_APPEARANCES: Record<
  NoteAppearanceId,
  { label: string; soft: string; border: string; surface: string }
> = {
  default: {
    label: "Default",
    soft: "rgba(52, 211, 153, 0.08)",
    border: "rgba(52, 211, 153, 0.16)",
    surface: "rgba(22, 30, 26, 0.55)",
  },
  amber: {
    label: "Amber",
    soft: "rgba(251, 191, 36, 0.12)",
    border: "rgba(251, 191, 36, 0.28)",
    surface: "rgba(40, 32, 12, 0.55)",
  },
  orange: {
    label: "Orange",
    soft: "rgba(251, 146, 60, 0.12)",
    border: "rgba(251, 146, 60, 0.28)",
    surface: "rgba(42, 26, 12, 0.55)",
  },
  rose: {
    label: "Rose",
    soft: "rgba(251, 113, 133, 0.12)",
    border: "rgba(251, 113, 133, 0.28)",
    surface: "rgba(42, 18, 24, 0.55)",
  },
  purple: {
    label: "Purple",
    soft: "rgba(192, 132, 252, 0.12)",
    border: "rgba(192, 132, 252, 0.28)",
    surface: "rgba(32, 20, 42, 0.55)",
  },
  blue: {
    label: "Blue",
    soft: "rgba(96, 165, 250, 0.12)",
    border: "rgba(96, 165, 250, 0.28)",
    surface: "rgba(16, 28, 48, 0.55)",
  },
  cyan: {
    label: "Cyan",
    soft: "rgba(34, 211, 238, 0.12)",
    border: "rgba(34, 211, 238, 0.28)",
    surface: "rgba(12, 36, 42, 0.55)",
  },
  green: {
    label: "Green",
    soft: "rgba(74, 222, 128, 0.12)",
    border: "rgba(74, 222, 128, 0.28)",
    surface: "rgba(14, 36, 22, 0.55)",
  },
  stone: {
    label: "Stone",
    soft: "rgba(168, 162, 158, 0.12)",
    border: "rgba(168, 162, 158, 0.28)",
    surface: "rgba(32, 30, 28, 0.55)",
  },
  custom: {
    label: "Custom",
    soft: "rgba(52, 211, 153, 0.12)",
    border: "rgba(52, 211, 153, 0.28)",
    surface: "rgba(22, 30, 26, 0.55)",
  },
};

const HEX_RE = /^#([0-9a-fA-F]{6})$/;

/** Validate #RRGGBB only. */
export function isValidNoteHex(value: string | null | undefined): boolean {
  if (!value) return false;
  return HEX_RE.test(value.trim());
}

export function normalizeNoteHex(
  value: string | null | undefined,
): string | null {
  if (!value) return null;
  const v = value.trim();
  if (!HEX_RE.test(v)) return null;
  return `#${v.slice(1).toLowerCase()}`;
}

function hexToRgb(hex: string): { r: number; g: number; b: number } | null {
  const n = normalizeNoteHex(hex);
  if (!n) return null;
  return {
    r: parseInt(n.slice(1, 3), 16),
    g: parseInt(n.slice(3, 5), 16),
    b: parseInt(n.slice(5, 7), 16),
  };
}

/** Build soft/border/surface from custom hex (independent of app Accent). */
export function customNoteTones(hex: string | null | undefined): {
  soft: string;
  border: string;
  surface: string;
} {
  const rgb = hexToRgb(hex ?? "");
  if (!rgb) return NOTE_APPEARANCES.custom;
  const { r, g, b } = rgb;
  return {
    soft: `rgba(${r}, ${g}, ${b}, 0.14)`,
    border: `rgba(${r}, ${g}, ${b}, 0.32)`,
    surface: `rgba(${Math.round(r * 0.18)}, ${Math.round(g * 0.18)}, ${Math.round(b * 0.18)}, 0.58)`,
  };
}

export function parseNoteAppearance(
  value: string | null | undefined,
): NoteAppearanceId {
  if (value && value in NOTE_APPEARANCES) return value as NoteAppearanceId;
  return "default";
}

export function noteAppearanceStyle(
  appearance: NoteAppearanceId,
  customHex?: string | null,
): { soft: string; border: string; surface: string } {
  if (appearance === "custom") return customNoteTones(customHex);
  return NOTE_APPEARANCES[appearance];
}
