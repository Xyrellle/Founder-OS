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
import {
  buildJarvisPageContext,
  type JarvisPageContext,
} from "../lib/jarvis";
import AiAssistPanel from "./AiAssistPanel";

export type AssistSurface = "assist" | "jarvis";

type AiAssistContextValue = {
  aiPref: AiAssistPreference;
  open: boolean;
  surface: AssistSurface;
  pageContext: JarvisPageContext;
  openAssist: (projectId?: string | null) => void;
  openJarvis: (projectId?: string | null) => void;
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
  const [surface, setSurface] = useState<AssistSurface>("assist");
  const [forcedProjectId, setForcedProjectId] = useState<string | null>(null);
  const [projectName, setProjectName] = useState<string | null>(null);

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

  const pageContext = useMemo(
    () =>
      buildJarvisPageContext({
        pathname,
        projectId: contextProjectId,
        projectName,
      }),
    [pathname, contextProjectId, projectName],
  );

  // Soft-resolve project name for context chip (minimal payload; UI only).
  useEffect(() => {
    if (!routeProjectId) {
      setProjectName(null);
      return;
    }
    let cancelled = false;
    void fetch(`/api/projects/${encodeURIComponent(routeProjectId)}`)
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { project?: { name?: string }; name?: string } | null) => {
        if (cancelled) return;
        const raw = data?.project?.name ?? data?.name;
        const name = typeof raw === "string" ? raw.trim() : null;
        setProjectName(name || null);
      })
      .catch(() => {
        if (!cancelled) setProjectName(null);
      });
    return () => {
      cancelled = true;
    };
  }, [routeProjectId]);

  const openAssist = useCallback((projectId?: string | null) => {
    if (projectId != null && projectId !== "") {
      setForcedProjectId(projectId);
    } else {
      setForcedProjectId(null);
    }
    setSurface("assist");
    setOpen(true);
  }, []);

  const openJarvis = useCallback((projectId?: string | null) => {
    if (projectId != null && projectId !== "") {
      setForcedProjectId(projectId);
    } else {
      setForcedProjectId(null);
    }
    setSurface("jarvis");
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
    () => ({
      aiPref,
      open,
      surface,
      pageContext,
      openAssist,
      openJarvis,
      closeAssist,
    }),
    [
      aiPref,
      open,
      surface,
      pageContext,
      openAssist,
      openJarvis,
      closeAssist,
    ],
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
          branding={surface}
          pageContext={pageContext}
        />
      ) : null}
    </AiAssistContext.Provider>
  );
}
