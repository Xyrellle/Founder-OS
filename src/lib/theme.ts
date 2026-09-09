/** Appearance theme for Founder OS (CSS data-theme + localStorage). */

export type Theme = "dark" | "light";

export const THEME_STORAGE_KEY = "founder-os-theme";

/** Parse a stored or attribute value; anything other than "light" → dark. */
export function parseTheme(value: string | null | undefined): Theme {
  return value === "light" ? "light" : "dark";
}

export function applyTheme(theme: Theme): void {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", theme);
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
