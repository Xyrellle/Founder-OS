import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { fetchFounderProfile, updateFounderProfile } from "../lib/api";
import type {
  FounderProfileDTO,
  UpdateFounderProfileInput,
} from "../lib/validation";

type FounderProfileContextValue = {
  profile: FounderProfileDTO | null;
  loading: boolean;
  error: string | null;
  refresh: () => Promise<void>;
  save: (input: UpdateFounderProfileInput) => Promise<FounderProfileDTO>;
  setProfile: (profile: FounderProfileDTO) => void;
};

const FounderProfileContext = createContext<FounderProfileContextValue | null>(
  null,
);

const FALLBACK: FounderProfileDTO = {
  id: "founder",
  display_name: "Founder",
  role_title: "Founder",
  short_bio: "",
  created_at: "",
  updated_at: "",
};

export function FounderProfileProvider({ children }: { children: ReactNode }) {
  const [profile, setProfile] = useState<FounderProfileDTO | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const next = await fetchFounderProfile();
      setProfile(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load profile");
      setProfile((prev) => prev ?? FALLBACK);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const save = useCallback(async (input: UpdateFounderProfileInput) => {
    const next = await updateFounderProfile(input);
    setProfile(next);
    return next;
  }, []);

  const value = useMemo(
    () => ({
      profile,
      loading,
      error,
      refresh,
      save,
      setProfile,
    }),
    [profile, loading, error, refresh, save],
  );

  return (
    <FounderProfileContext.Provider value={value}>
      {children}
    </FounderProfileContext.Provider>
  );
}

export function useFounderProfile(): FounderProfileContextValue {
  const ctx = useContext(FounderProfileContext);
  if (!ctx) {
    throw new Error("useFounderProfile must be used within FounderProfileProvider");
  }
  return ctx;
}

export function useFounderDisplayName(): string {
  const { profile } = useFounderProfile();
  return profile?.display_name?.trim() || "Founder";
}
