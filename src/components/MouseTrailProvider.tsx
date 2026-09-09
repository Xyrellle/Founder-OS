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
  mouseTrailEnvironmentOk,
  parseMouseTrailPreference,
  persistMouseTrailPreference,
  readStoredMouseTrailPreference,
  type MouseTrailPreference,
} from "../lib/mouseTrail";

type MouseTrailContextValue = {
  preference: MouseTrailPreference;
  enabled: boolean;
  /** Fine pointer + no reduced-motion — trail can run when preference is on. */
  environmentOk: boolean;
  setPreference: (next: MouseTrailPreference) => void;
  togglePreference: () => void;
};

const MouseTrailContext = createContext<MouseTrailContextValue | null>(null);

export function MouseTrailProvider({ children }: { children: ReactNode }) {
  const [preference, setPreferenceState] = useState<MouseTrailPreference>(() =>
    typeof window === "undefined" ? "off" : readStoredMouseTrailPreference(),
  );
  const [environmentOk, setEnvironmentOk] = useState(false);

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

  const setPreference = useCallback((next: MouseTrailPreference) => {
    setPreferenceState(parseMouseTrailPreference(next));
  }, []);

  const togglePreference = useCallback(() => {
    setPreferenceState((prev) => (prev === "on" ? "off" : "on"));
  }, []);

  const enabled = preference === "on" && environmentOk;

  const value = useMemo(
    () => ({
      preference,
      enabled,
      environmentOk,
      setPreference,
      togglePreference,
    }),
    [preference, enabled, environmentOk, setPreference, togglePreference],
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
