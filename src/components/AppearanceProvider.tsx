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
  DEFAULT_FOCAL,
  focalToCssPosition,
  focalToCssZoom,
  parseFocalJson,
  type FocalPoint,
} from "../lib/imageCrop";
import {
  isBackgroundVideoKey,
  profileBackgroundUrl,
} from "../lib/mediaUpload";
import {
  applyNeonEdgePreference,
  parseNeonEdgePreference,
  persistNeonEdgePreference,
  readStoredNeonEdgePreference,
  type NeonEdgePreference,
} from "../lib/neonEdge";
import { useFounderProfile } from "./FounderProfileProvider";
import { useTheme } from "./ThemeProvider";

type AppearanceContextValue = {
  backgroundMode: BackgroundMode;
  setBackgroundMode: (mode: BackgroundMode) => void;
  backgroundSrc: string | null;
  /** Non-null when custom background is an MP4/WebM (no migration — key ext). */
  backgroundVideoSrc: string | null;
  backgroundIsVideo: boolean;
  mainFocal: FocalPoint;
  sidebarFocal: FocalPoint;
  accentMode: AccentMode;
  accentColor: string;
  setAccentMode: (mode: AccentMode) => void;
  setAccentColor: (hex: string) => void;
  resetAccent: () => void;
  neonEdge: NeonEdgePreference;
  setNeonEdge: (pref: NeonEdgePreference) => void;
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
  const [neonEdge, setNeonEdgeState] = useState<NeonEdgePreference>(() =>
    typeof window === "undefined" ? "on" : readStoredNeonEdgePreference(),
  );

  const hasServerBackground = Boolean(profile?.background_object_key);
  const backgroundIsVideo = isBackgroundVideoKey(
    profile?.background_object_key,
  );
  const backgroundMediaUrl =
    backgroundMode === "custom" && hasServerBackground
      ? profileBackgroundUrl(profile?.updated_at)
      : null;
  const backgroundSrc = backgroundIsVideo ? null : backgroundMediaUrl;
  const backgroundVideoSrc = backgroundIsVideo ? backgroundMediaUrl : null;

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
    persistNeonEdgePreference(neonEdge);
    applyNeonEdgePreference(neonEdge);
  }, [neonEdge]);

  // Apply custom background + focal CSS vars (one R2 original).
  // Cover baseline + zoom scale — never percentage size that leaves gaps.
  // Liquid Fluid owns main visually via CSS mute; custom key/focals kept.
  useEffect(() => {
    const root = document.documentElement;
    const customActive = Boolean(backgroundSrc || backgroundVideoSrc);
    if (customActive) {
      if (backgroundSrc) {
        root.style.setProperty(
          "--founder-custom-bg",
          `url("${backgroundSrc}")`,
        );
      } else {
        root.style.removeProperty("--founder-custom-bg");
      }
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
  }, [backgroundSrc, backgroundVideoSrc, mainFocal, sidebarFocal]);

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
      // Video backgrounds: do not canvas-sample; fall back to theme art above.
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

  const setNeonEdge = useCallback((pref: NeonEdgePreference) => {
    setNeonEdgeState(parseNeonEdgePreference(pref));
  }, []);

  const value = useMemo(
    () => ({
      backgroundMode,
      setBackgroundMode,
      backgroundSrc,
      backgroundVideoSrc,
      backgroundIsVideo,
      mainFocal,
      sidebarFocal,
      accentMode,
      accentColor,
      setAccentMode,
      setAccentColor,
      resetAccent,
      neonEdge,
      setNeonEdge,
    }),
    [
      backgroundMode,
      setBackgroundMode,
      backgroundSrc,
      backgroundVideoSrc,
      backgroundIsVideo,
      mainFocal,
      sidebarFocal,
      accentMode,
      accentColor,
      setAccentMode,
      setAccentColor,
      resetAccent,
      neonEdge,
      setNeonEdge,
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
