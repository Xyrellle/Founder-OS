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
  accentVarsFromHex,
  analyzeImageAccent,
  applyAccentCssVars,
  clearAccentCssVars,
  normalizeHex,
  parseAccentMode,
  persistAccentColor,
  persistAccentMode,
  persistBackgroundMode,
  readStoredAccentColor,
  readStoredAccentMode,
  readStoredBackgroundMode,
  type AccentMode,
  type BackgroundMode,
} from "../lib/appearance";
import { profileBackgroundUrl } from "../lib/mediaUpload";
import { useFounderProfile } from "./FounderProfileProvider";
import { useTheme } from "./ThemeProvider";

type AppearanceContextValue = {
  backgroundMode: BackgroundMode;
  setBackgroundMode: (mode: BackgroundMode) => void;
  backgroundSrc: string | null;
  accentMode: AccentMode;
  accentColor: string;
  setAccentMode: (mode: AccentMode) => void;
  setAccentColor: (hex: string) => void;
  resetAccent: () => void;
};

const AppearanceContext = createContext<AppearanceContextValue | null>(null);

export function AppearanceProvider({ children }: { children: ReactNode }) {
  const { theme } = useTheme();
  const { profile } = useFounderProfile();
  const [backgroundMode, setBackgroundModeState] = useState<BackgroundMode>(
    () =>
      typeof window === "undefined" ? "default" : readStoredBackgroundMode(),
  );
  const [accentMode, setAccentModeState] = useState<AccentMode>(() =>
    typeof window === "undefined" ? "default" : readStoredAccentMode(),
  );
  const [accentColor, setAccentColorState] = useState<string>(() =>
    typeof window === "undefined" ? "#34d399" : readStoredAccentColor(),
  );

  const hasServerBackground = Boolean(profile?.background_object_key);
  const backgroundSrc =
    backgroundMode === "custom" && hasServerBackground
      ? profileBackgroundUrl(profile?.updated_at)
      : null;

  // If profile has a background key and mode was never set, prefer custom.
  useEffect(() => {
    if (hasServerBackground && backgroundMode === "default") {
      const stored = readStoredBackgroundMode();
      if (stored === "custom") return;
      // Keep default until user chooses custom; key alone doesn't force mode.
    }
  }, [hasServerBackground, backgroundMode]);

  useEffect(() => {
    persistBackgroundMode(backgroundMode);
  }, [backgroundMode]);

  useEffect(() => {
    persistAccentMode(accentMode);
    persistAccentColor(accentColor);
  }, [accentMode, accentColor]);

  // Apply custom background via CSS var on .app-shell
  useEffect(() => {
    const root = document.documentElement;
    if (backgroundSrc) {
      root.style.setProperty(
        "--founder-custom-bg",
        `url("${backgroundSrc}")`,
      );
      root.setAttribute("data-bg-mode", "custom");
    } else {
      root.style.removeProperty("--founder-custom-bg");
      root.setAttribute("data-bg-mode", "default");
    }
  }, [backgroundSrc, theme]);

  // Accent CSS vars (decorative only)
  useEffect(() => {
    let cancelled = false;

    async function run() {
      if (accentMode === "default") {
        clearAccentCssVars();
        return;
      }
      if (accentMode === "custom") {
        applyAccentCssVars(accentVarsFromHex(accentColor));
        return;
      }
      // auto
      const source =
        backgroundSrc ||
        (theme === "light" ? "/founder-light-bg.webp" : "/founder-main-bg.webp");
      const hex = await analyzeImageAccent(source);
      if (cancelled) return;
      if (hex) {
        applyAccentCssVars(accentVarsFromHex(hex));
      } else {
        clearAccentCssVars();
      }
    }

    void run();
    return () => {
      cancelled = true;
    };
  }, [accentMode, accentColor, backgroundSrc, theme]);

  const setBackgroundMode = useCallback((mode: BackgroundMode) => {
    setBackgroundModeState(mode);
  }, []);

  const setAccentMode = useCallback((mode: AccentMode) => {
    setAccentModeState(parseAccentMode(mode));
  }, []);

  const setAccentColor = useCallback((hex: string) => {
    const n = normalizeHex(hex);
    if (!n) return;
    setAccentColorState(n);
    setAccentModeState("custom");
  }, []);

  const resetAccent = useCallback(() => {
    setAccentModeState("default");
    setAccentColorState("#34d399");
    clearAccentCssVars();
  }, []);

  const value = useMemo(
    () => ({
      backgroundMode,
      setBackgroundMode,
      backgroundSrc,
      accentMode,
      accentColor,
      setAccentMode,
      setAccentColor,
      resetAccent,
    }),
    [
      backgroundMode,
      setBackgroundMode,
      backgroundSrc,
      accentMode,
      accentColor,
      setAccentMode,
      setAccentColor,
      resetAccent,
    ],
  );

  return (
    <AppearanceContext.Provider value={value}>
      {children}
    </AppearanceContext.Provider>
  );
}

export function useAppearance(): AppearanceContextValue {
  const ctx = useContext(AppearanceContext);
  if (!ctx) {
    throw new Error("useAppearance must be used within AppearanceProvider");
  }
  return ctx;
}
