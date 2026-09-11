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
import {
  parseBackgroundEffect,
  persistBackgroundEffect,
  readStoredBackgroundEffect,
  type BackgroundEffectStyle,
} from "../lib/backgroundEffect";
import {
  DEFAULT_FOCAL,
  focalToCssPosition,
  focalToCssZoom,
  parseFocalJson,
  type FocalPoint,
} from "../lib/imageCrop";
import { profileBackgroundUrl } from "../lib/mediaUpload";
import { useFounderProfile } from "./FounderProfileProvider";
import { useTheme } from "./ThemeProvider";

type AppearanceContextValue = {
  backgroundMode: BackgroundMode;
  setBackgroundMode: (mode: BackgroundMode) => void;
  backgroundSrc: string | null;
  mainFocal: FocalPoint;
  sidebarFocal: FocalPoint;
  accentMode: AccentMode;
  accentColor: string;
  setAccentMode: (mode: AccentMode) => void;
  setAccentColor: (hex: string) => void;
  resetAccent: () => void;
  backgroundEffect: BackgroundEffectStyle;
  setBackgroundEffect: (effect: BackgroundEffectStyle) => void;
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
  const [backgroundEffect, setBackgroundEffectState] =
    useState<BackgroundEffectStyle>(() =>
      typeof window === "undefined" ? "none" : readStoredBackgroundEffect(),
    );

  const hasServerBackground = Boolean(profile?.background_object_key);
  const backgroundSrc =
    backgroundMode === "custom" && hasServerBackground
      ? profileBackgroundUrl(profile?.updated_at)
      : null;

  const mainFocal =
    parseFocalJson(profile?.background_main_focal) ?? DEFAULT_FOCAL;
  const sidebarFocal =
    parseFocalJson(profile?.background_sidebar_focal) ?? DEFAULT_FOCAL;

  useEffect(() => {
    persistBackgroundMode(backgroundMode);
  }, [backgroundMode]);

  useEffect(() => {
    persistAccentMode(accentMode);
    persistAccentColor(accentColor);
  }, [accentMode, accentColor]);

  useEffect(() => {
    persistBackgroundEffect(backgroundEffect);
    document.documentElement.setAttribute(
      "data-bg-effect",
      backgroundEffect,
    );
  }, [backgroundEffect]);

  // Apply custom background + focal CSS vars (one R2 original).
  // Cover baseline + zoom scale — never percentage size that leaves gaps.
  useEffect(() => {
    const root = document.documentElement;
    if (backgroundSrc) {
      root.style.setProperty(
        "--founder-custom-bg",
        `url("${backgroundSrc}")`,
      );
      root.style.setProperty(
        "--founder-bg-main-position",
        focalToCssPosition(mainFocal),
      );
      root.style.setProperty(
        "--founder-bg-main-zoom",
        focalToCssZoom(mainFocal),
      );
      root.style.setProperty(
        "--founder-bg-sidebar-position",
        focalToCssPosition(sidebarFocal),
      );
      root.style.setProperty(
        "--founder-bg-sidebar-zoom",
        focalToCssZoom(sidebarFocal),
      );
      // Legacy size vars unused for cover path; keep harmless cover keyword.
      root.style.setProperty("--founder-bg-main-size", "cover");
      root.style.setProperty("--founder-bg-sidebar-size", "cover");
      root.setAttribute("data-bg-mode", "custom");
    } else {
      root.style.removeProperty("--founder-custom-bg");
      root.style.removeProperty("--founder-bg-main-position");
      root.style.removeProperty("--founder-bg-main-zoom");
      root.style.removeProperty("--founder-bg-sidebar-position");
      root.style.removeProperty("--founder-bg-sidebar-zoom");
      root.style.removeProperty("--founder-bg-main-size");
      root.style.removeProperty("--founder-bg-sidebar-size");
      root.setAttribute("data-bg-mode", "default");
    }
  }, [backgroundSrc, theme, mainFocal, sidebarFocal]);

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

  const setBackgroundEffect = useCallback((effect: BackgroundEffectStyle) => {
    setBackgroundEffectState(parseBackgroundEffect(effect));
  }, []);

  const value = useMemo(
    () => ({
      backgroundMode,
      setBackgroundMode,
      backgroundSrc,
      mainFocal,
      sidebarFocal,
      accentMode,
      accentColor,
      setAccentMode,
      setAccentColor,
      resetAccent,
      backgroundEffect,
      setBackgroundEffect,
    }),
    [
      backgroundMode,
      setBackgroundMode,
      backgroundSrc,
      mainFocal,
      sidebarFocal,
      accentMode,
      accentColor,
      setAccentMode,
      setAccentColor,
      resetAccent,
      backgroundEffect,
      setBackgroundEffect,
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
