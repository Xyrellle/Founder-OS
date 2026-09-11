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
  applyMouseTrailColorVars,
  mouseTrailEnvironmentOk,
  parseMouseTrailColorMode,
  parseMouseTrailEffect,
  parseMouseTrailPreference,
  parseMouseTrailPreset,
  persistMouseTrailColorMode,
  persistMouseTrailCustom,
  persistMouseTrailEffect,
  persistMouseTrailPreference,
  persistMouseTrailPreset,
  readStoredMouseTrailColorMode,
  readStoredMouseTrailCustom,
  readStoredMouseTrailEffect,
  readStoredMouseTrailPreference,
  readStoredMouseTrailPreset,
  resetMouseTrailColorPrefs,
  resolveMouseTrailHex,
  type MouseTrailColorMode,
  type MouseTrailEffectStyle,
  type MouseTrailPreference,
  type MouseTrailPreset,
} from "../lib/mouseTrail";

type MouseTrailContextValue = {
  preference: MouseTrailPreference;
  enabled: boolean;
  environmentOk: boolean;
  setPreference: (next: MouseTrailPreference) => void;
  togglePreference: () => void;
  colorMode: MouseTrailColorMode;
  preset: MouseTrailPreset;
  customColor: string;
  setColorMode: (mode: MouseTrailColorMode) => void;
  setPreset: (preset: MouseTrailPreset) => void;
  setCustomColor: (hex: string) => void;
  resetColor: () => void;
  effectStyle: MouseTrailEffectStyle;
  setEffectStyle: (style: MouseTrailEffectStyle) => void;
};

const MouseTrailContext = createContext<MouseTrailContextValue | null>(null);

export function MouseTrailProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<MouseTrailPreference>(() =>
    typeof window === "undefined" ? "off" : readStoredMouseTrailPreference(),
  );
  const [environmentOk, setEnvironmentOk] = useState(false);
  const [colorMode, setColorModeState] = useState<MouseTrailColorMode>(() =>
    typeof window === "undefined" ? "default" : readStoredMouseTrailColorMode(),
  );
  const [preset, setPresetState] = useState<MouseTrailPreset>(() =>
    typeof window === "undefined" ? "cyan" : readStoredMouseTrailPreset(),
  );
  const [customColor, setCustomColorState] = useState<string>(() =>
    typeof window === "undefined" ? "#22d3ee" : readStoredMouseTrailCustom(),
  );
  const [effectStyle, setEffectStyleState] = useState<MouseTrailEffectStyle>(
    () =>
      typeof window === "undefined" ? "default" : readStoredMouseTrailEffect(),
  );

  useEffect(() => {
    function refreshEnv() {
      setEnvironmentOk(mouseTrailEnvironmentOk());
    }
    refreshEnv();
    const mqFine = window.matchMedia("(pointer: fine)");
    const mqCoarse = window.matchMedia("(pointer: coarse)");
    const mqMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    mqFine.addEventListener("change", refreshEnv);
    mqCoarse.addEventListener("change", refreshEnv);
    mqMotion.addEventListener("change", refreshEnv);
    return () => {
      mqFine.removeEventListener("change", refreshEnv);
      mqCoarse.removeEventListener("change", refreshEnv);
      mqMotion.removeEventListener("change", refreshEnv);
    };
  }, []);

  useEffect(() => {
    persistMouseTrailPreference(preference);
  }, [preference]);

  useEffect(() => {
    persistMouseTrailColorMode(colorMode);
    persistMouseTrailPreset(preset);
    persistMouseTrailCustom(customColor);
    persistMouseTrailEffect(effectStyle);
    const hex = resolveMouseTrailHex({
      mode: colorMode,
      preset,
      custom: customColor,
    });
    applyMouseTrailColorVars(hex);
    document.documentElement.setAttribute("data-trail-effect", effectStyle);
  }, [colorMode, preset, customColor, effectStyle]);

  const setPreference = useCallback((next: MouseTrailPreference) => {
    setPreferenceState(parseMouseTrailPreference(next));
  }, []);

  const togglePreference = useCallback(() => {
    setPreferenceState((prev) => (prev === "on" ? "off" : "on"));
  }, []);

  const setColorMode = useCallback((mode: MouseTrailColorMode) => {
    setColorModeState(parseMouseTrailColorMode(mode));
  }, []);

  const setPreset = useCallback((next: MouseTrailPreset) => {
    setPresetState(parseMouseTrailPreset(next));
    setColorModeState("preset");
  }, []);

  const setCustomColor = useCallback((hex: string) => {
    setCustomColorState(hex);
    setColorModeState("custom");
  }, []);

  const resetColor = useCallback(() => {
    resetMouseTrailColorPrefs();
    setColorModeState("default");
    setPresetState("cyan");
    setCustomColorState("#22d3ee");
  }, []);

  const setEffectStyle = useCallback((style: MouseTrailEffectStyle) => {
    setEffectStyleState(parseMouseTrailEffect(style));
  }, []);

  const enabled = preference === "on" && environmentOk;

  const value = useMemo(
    () => ({
      preference,
      enabled,
      environmentOk,
      setPreference,
      togglePreference,
      colorMode,
      preset,
      customColor,
      setColorMode,
      setPreset,
      setCustomColor,
      resetColor,
      effectStyle,
      setEffectStyle,
    }),
    [
      preference,
      enabled,
      environmentOk,
      setPreference,
      togglePreference,
      colorMode,
      preset,
      customColor,
      setColorMode,
      setPreset,
      setCustomColor,
      resetColor,
      effectStyle,
      setEffectStyle,
    ],
  );

  return (
    <MouseTrailContext.Provider value={value}>
      {children}
    </MouseTrailContext.Provider>
  );
}

export function useMouseTrail(): MouseTrailContextValue {
  const ctx = useContext(MouseTrailContext);
  if (!ctx) {
    throw new Error("useMouseTrail must be used within MouseTrailProvider");
  }
  return ctx;
}
