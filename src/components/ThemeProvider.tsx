import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import {
  applyThemePreset,
  parseTheme,
  parseThemePreset,
  persistThemePreset,
  readStoredThemePreset,
  themeFromPreset,
  toggleThemePreset as nextTogglePreset,
  type Theme,
  type ThemePreset,
} from "../lib/theme";

type ThemeContextValue = {
  theme: Theme;
  themePreset: ThemePreset;
  setTheme: (theme: Theme) => void;
  setThemePreset: (preset: ThemePreset) => void;
  toggleTheme: () => void;
};

const ThemeContext = createContext<ThemeContextValue | null>(null);

function readDomPreset(): ThemePreset {
  if (typeof document === "undefined") return "founder-dark";
  const attr = document.documentElement.getAttribute("data-theme-preset");
  if (attr) return parseThemePreset(attr);
  return parseTheme(
    document.documentElement.getAttribute("data-theme"),
  ) === "light"
    ? "founder-soft-light"
    : "founder-dark";
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [themePreset, setThemePresetState] = useState<ThemePreset>(() =>
    typeof window === "undefined" ? "founder-dark" : readStoredThemePreset(),
  );

  const theme = themeFromPreset(themePreset);

  useEffect(() => {
    applyThemePreset(themePreset);
    persistThemePreset(themePreset);
  }, [themePreset]);

  // Keep DOM in sync if bootstrap only set data-theme
  useEffect(() => {
    if (typeof document === "undefined") return;
    const boot = readDomPreset();
    if (
      !document.documentElement.getAttribute("data-theme-preset") &&
      boot !== themePreset
    ) {
      /* already hydrated from storage */
    }
  }, [themePreset]);

  const setThemePreset = useCallback((next: ThemePreset) => {
    setThemePresetState(parseThemePreset(next));
  }, []);

  const setTheme = useCallback((next: Theme) => {
    const t = parseTheme(next);
    setThemePresetState(
      t === "light" ? "founder-soft-light" : "founder-dark",
    );
  }, []);

  const toggleTheme = useCallback(() => {
    setThemePresetState((prev) => nextTogglePreset(prev));
  }, []);

  const value = useMemo(
    () => ({ theme, themePreset, setTheme, setThemePreset, toggleTheme }),
    [theme, themePreset, setTheme, setThemePreset, toggleTheme],
  );

  return (
    <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>
  );
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
