import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { useLocation } from "react-router-dom";
import {
  type AiAssistPreference,
  projectIdFromPathname,
  readStoredAiAssistPreference,
} from "../lib/ai";
import AiAssistPanel from "./AiAssistPanel";

type AiAssistContextValue = {
  aiPref: AiAssistPreference;
  open: boolean;
  openAssist: (projectId?: string | null) => void;
  closeAssist: () => void;
};

const AiAssistContext = createContext<AiAssistContextValue | null>(null);

export function useAiAssist(): AiAssistContextValue {
  const ctx = useContext(AiAssistContext);
  if (!ctx) {
    throw new Error("useAiAssist must be used within AiAssistProvider");
  }
  return ctx;
}

/** Optional hook when provider may be absent (tests). */
export function useAiAssistOptional(): AiAssistContextValue | null {
  return useContext(AiAssistContext);
}

type AiAssistProviderProps = {
  children: ReactNode;
};

export default function AiAssistProvider({ children }: AiAssistProviderProps) {
  const { pathname } = useLocation();
  const [aiPref, setAiPref] = useState<AiAssistPreference>(() =>
    typeof window === "undefined" ? "on" : readStoredAiAssistPreference(),
  );
  const [open, setOpen] = useState(false);
  const [forcedProjectId, setForcedProjectId] = useState<string | null>(null);

  useEffect(() => {
    function refreshPref() {
      setAiPref(readStoredAiAssistPreference());
    }
    refreshPref();
    function onStorage(e: StorageEvent) {
      if (e.key === "founder-os-ai-assist" || e.key == null) refreshPref();
    }
    window.addEventListener("storage", onStorage);
    window.addEventListener("founder-os-ai-assist-change", refreshPref);
    return () => {
      window.removeEventListener("storage", onStorage);
      window.removeEventListener("founder-os-ai-assist-change", refreshPref);
    };
  }, []);

  useEffect(() => {
    if (aiPref === "off" && open) setOpen(false);
  }, [aiPref, open]);

  const routeProjectId = useMemo(
    () => projectIdFromPathname(pathname),
    [pathname],
  );

  const contextProjectId = forcedProjectId ?? routeProjectId;

  const openAssist = useCallback((projectId?: string | null) => {
    if (projectId != null && projectId !== "") {
      setForcedProjectId(projectId);
    } else {
      setForcedProjectId(null);
    }
    setOpen(true);
  }, []);

  const closeAssist = useCallback(() => {
    setOpen(false);
  }, []);

  // When navigating, clear forced override so route context wins next open.
  useEffect(() => {
    setForcedProjectId(null);
  }, [pathname]);

  const value = useMemo(
    () => ({ aiPref, open, openAssist, closeAssist }),
    [aiPref, open, openAssist, closeAssist],
  );

  return (
    <AiAssistContext.Provider value={value}>
      {children}
      {aiPref === "on" ? (
        <AiAssistPanel
          open={open}
          onClose={closeAssist}
          routeProjectId={routeProjectId}
          initialProjectId={contextProjectId}
        />
      ) : null}
    </AiAssistContext.Provider>
  );
}
