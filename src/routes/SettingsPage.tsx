import { useId, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  deleteProfileBackground,
  downloadBackup,
  uploadProfileBackground,
} from "../lib/api";
import FounderAvatar from "../components/FounderAvatar";
import { logoutViaAccess } from "../components/IdentityMenu";
import PremiumSwitch from "../components/PremiumSwitch";
import { useAppearance } from "../components/AppearanceProvider";
import { useFounderProfile } from "../components/FounderProfileProvider";
import { useMouseTrail } from "../components/MouseTrailProvider";
import { useTheme } from "../components/ThemeProvider";
import {
  parseAiAssistPreference,
  persistAiAssistPreference,
  readStoredAiAssistPreference,
  type AiAssistPreference,
} from "../lib/ai";
import { prepareBackgroundImageForUpload } from "../lib/mediaUpload";
import {
  MOUSE_TRAIL_PRESETS,
  type MouseTrailPreset,
} from "../lib/mouseTrail";

export default function SettingsPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneAt, setDoneAt] = useState<string | null>(null);
  const [bgBusy, setBgBusy] = useState(false);
  const [bgError, setBgError] = useState<string | null>(null);
  const bgInputRef = useRef<HTMLInputElement | null>(null);

  const { theme, toggleTheme } = useTheme();
  const {
    preference: trailPref,
    setPreference: setTrailPref,
    environmentOk: trailEnvOk,
    colorMode: trailColorMode,
    preset: trailPreset,
    customColor: trailCustom,
    setColorMode: setTrailColorMode,
    setPreset: setTrailPreset,
    setCustomColor: setTrailCustom,
    resetColor: resetTrailColor,
  } = useMouseTrail();
  const {
    backgroundMode,
    setBackgroundMode,
    backgroundSrc,
    accentMode,
    accentColor,
    setAccentMode,
    setAccentColor,
    resetAccent,
  } = useAppearance();
  const { profile, avatarSrc, setProfile } = useFounderProfile();
  const [aiPref, setAiPref] = useState<AiAssistPreference>(() =>
    typeof window === "undefined" ? "on" : readStoredAiAssistPreference(),
  );

  const themeLabelId = useId();
  const themeDescId = useId();
  const bgLabelId = useId();
  const accentLabelId = useId();
  const trailLabelId = useId();
  const trailDescId = useId();
  const trailColorLabelId = useId();
  const aiLabelId = useId();
  const aiDescId = useId();

  const isLight = theme === "light";
  const trailOn = trailPref === "on";
  const trailDisabled = !trailEnvOk;
  const displayName = profile?.display_name?.trim() || "Founder";
  const roleTitle = profile?.role_title?.trim() || "";
  const hasCustomBg = Boolean(profile?.background_object_key);

  async function onExport() {
    setBusy(true);
    setError(null);
    try {
      await downloadBackup();
      setDoneAt(new Date().toLocaleTimeString());
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setBusy(false);
    }
  }

  async function onBackgroundFile(file: File | null) {
    if (!file) return;
    setBgBusy(true);
    setBgError(null);
    try {
      const blob = await prepareBackgroundImageForUpload(file);
      const next = await uploadProfileBackground(blob);
      setProfile(next);
      setBackgroundMode("custom");
    } catch (err: unknown) {
      setBgError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBgBusy(false);
      if (bgInputRef.current) bgInputRef.current.value = "";
    }
  }

  async function onResetBackground() {
    setBgBusy(true);
    setBgError(null);
    try {
      if (hasCustomBg) {
        const next = await deleteProfileBackground();
        setProfile(next);
      }
      setBackgroundMode("default");
    } catch (err: unknown) {
      setBgError(err instanceof Error ? err.message : "Reset failed");
    } finally {
      setBgBusy(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p className="page-subtitle">
            Appearance, profile, projects, and account.
          </p>
        </div>
      </div>

      <div className="settings-grid">
        <section className="card settings-card glass-panel panel-card">
          <h2>Appearance</h2>
          <ul className="settings-rows">
            <li className="settings-row">
              <div className="settings-row-copy">
                <div id={themeLabelId} className="settings-row-title">
                  Theme
                </div>
                <p id={themeDescId} className="settings-row-desc muted">
                  {isLight ? "Light" : "Dark"}. Saved on this device.
                </p>
              </div>
              <PremiumSwitch
                variant="theme"
                checked={isLight}
                onChange={() => toggleTheme()}
                aria-labelledby={themeLabelId}
                aria-describedby={themeDescId}
                aria-label={
                  isLight
                    ? "Switch to dark appearance"
                    : "Switch to light appearance"
                }
                title={isLight ? "Light" : "Dark"}
              />
            </li>

            <li className="settings-row settings-row--stack settings-row--compact-controls">
              <div className="settings-row-copy">
                <div id={bgLabelId} className="settings-row-title">
                  Background
                </div>
                <p className="settings-row-desc muted">
                  Default theme art or a private custom image (JPEG/PNG/WebP).
                </p>
              </div>
              <div className="settings-appearance-sub" role="group" aria-labelledby={bgLabelId}>
                <button
                  type="button"
                  className={`settings-chip${backgroundMode === "default" ? " is-active" : ""}`}
                  aria-pressed={backgroundMode === "default"}
                  onClick={() => setBackgroundMode("default")}
                >
                  Default
                </button>
                <button
                  type="button"
                  className={`settings-chip${backgroundMode === "custom" ? " is-active" : ""}`}
                  aria-pressed={backgroundMode === "custom"}
                  disabled={!hasCustomBg}
                  onClick={() => hasCustomBg && setBackgroundMode("custom")}
                >
                  Custom
                </button>
                <button
                  type="button"
                  className="settings-chip"
                  disabled={bgBusy}
                  onClick={() => bgInputRef.current?.click()}
                >
                  {hasCustomBg ? "Replace" : "Upload"}
                </button>
                <button
                  type="button"
                  className="settings-chip"
                  disabled={bgBusy || (!hasCustomBg && backgroundMode === "default")}
                  onClick={() => void onResetBackground()}
                >
                  Reset
                </button>
                <input
                  ref={bgInputRef}
                  className="settings-inline-file"
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  hidden
                  onChange={(e) =>
                    void onBackgroundFile(e.target.files?.[0] ?? null)
                  }
                />
              </div>
              {backgroundSrc ? (
                <p className="muted" style={{ margin: "0.35rem 0 0", fontSize: "0.8rem" }}>
                  Custom background active.
                </p>
              ) : null}
              {bgError ? <div className="error-banner">{bgError}</div> : null}
            </li>

            <li className="settings-row settings-row--stack settings-row--compact-controls">
              <div className="settings-row-copy">
                <div id={accentLabelId} className="settings-row-title">
                  Accent
                </div>
                <p className="settings-row-desc muted">
                  Decorative highlights only — status colors stay semantic.
                </p>
              </div>
              <div className="settings-appearance-sub" role="group" aria-labelledby={accentLabelId}>
                <button
                  type="button"
                  className={`settings-chip${accentMode === "default" ? " is-active" : ""}`}
                  aria-pressed={accentMode === "default"}
                  onClick={() => setAccentMode("default")}
                >
                  Default
                </button>
                <button
                  type="button"
                  className={`settings-chip${accentMode === "auto" ? " is-active" : ""}`}
                  aria-pressed={accentMode === "auto"}
                  onClick={() => setAccentMode("auto")}
                >
                  Auto
                </button>
                <button
                  type="button"
                  className={`settings-chip${accentMode === "custom" ? " is-active" : ""}`}
                  aria-pressed={accentMode === "custom"}
                  onClick={() => setAccentMode("custom")}
                >
                  Custom
                </button>
                <input
                  type="color"
                  className="settings-color-swatch"
                  value={accentColor}
                  aria-label="Custom accent color"
                  onChange={(e) => setAccentColor(e.target.value)}
                />
                <button
                  type="button"
                  className="settings-chip"
                  onClick={() => resetAccent()}
                >
                  Reset
                </button>
              </div>
            </li>

            <li className="settings-row">
              <div className="settings-row-copy">
                <div id={trailLabelId} className="settings-row-title">
                  Mouse trail
                </div>
                <p id={trailDescId} className="settings-row-desc muted">
                  Soft magnetic pointer follower while you move.
                  {trailDisabled ? " Desktop only on this device." : null}
                </p>
              </div>
              <div className="settings-row-control">
                {trailDisabled ? (
                  <span className="settings-desktop-only muted">Desktop only</span>
                ) : null}
                <PremiumSwitch
                  variant="plain"
                  checked={trailOn && !trailDisabled}
                  disabled={trailDisabled}
                  onChange={(next) => setTrailPref(next ? "on" : "off")}
                  aria-labelledby={trailLabelId}
                  aria-describedby={trailDescId}
                  aria-label={
                    trailDisabled
                      ? "Mouse trail unavailable — desktop only"
                      : trailOn
                        ? "Turn off mouse trail"
                        : "Turn on mouse trail"
                  }
                  title={
                    trailDisabled
                      ? "Desktop only"
                      : trailOn
                        ? "Mouse trail on"
                        : "Mouse trail off"
                  }
                />
              </div>
            </li>

            <li className="settings-row settings-row--stack settings-row--compact-controls">
              <div className="settings-row-copy">
                <div id={trailColorLabelId} className="settings-row-title">
                  Trail color
                </div>
                <p className="settings-row-desc muted">
                  Independent from accent. Default follows theme emerald / sage.
                </p>
              </div>
              <div
                className="settings-appearance-sub"
                role="group"
                aria-labelledby={trailColorLabelId}
              >
                <button
                  type="button"
                  className={`settings-chip${trailColorMode === "default" ? " is-active" : ""}`}
                  aria-pressed={trailColorMode === "default"}
                  onClick={() => setTrailColorMode("default")}
                >
                  Default
                </button>
                {(Object.keys(MOUSE_TRAIL_PRESETS) as MouseTrailPreset[]).map(
                  (key) => (
                    <button
                      key={key}
                      type="button"
                      className={`settings-chip${trailColorMode === "preset" && trailPreset === key ? " is-active" : ""}`}
                      aria-pressed={
                        trailColorMode === "preset" && trailPreset === key
                      }
                      title={MOUSE_TRAIL_PRESETS[key].label}
                      onClick={() => setTrailPreset(key)}
                    >
                      {MOUSE_TRAIL_PRESETS[key].label}
                    </button>
                  ),
                )}
                <button
                  type="button"
                  className={`settings-chip${trailColorMode === "custom" ? " is-active" : ""}`}
                  aria-pressed={trailColorMode === "custom"}
                  onClick={() => setTrailColorMode("custom")}
                >
                  Custom
                </button>
                <input
                  type="color"
                  className="settings-color-swatch"
                  value={trailCustom}
                  aria-label="Custom trail color"
                  onChange={(e) => setTrailCustom(e.target.value)}
                />
                <button
                  type="button"
                  className="settings-chip"
                  onClick={() => resetTrailColor()}
                >
                  Reset
                </button>
              </div>
            </li>
          </ul>
        </section>

        <section className="card settings-card glass-panel panel-card">
          <h2>AI Assist</h2>
          <ul className="settings-rows">
            <li className="settings-row">
              <div className="settings-row-copy">
                <div id={aiLabelId} className="settings-row-title">
                  Show AI Assist
                </div>
                <p id={aiDescId} className="settings-row-desc muted">
                  Optional ✦ helper in the top bar and on project pages. Off
                  hides both. Never runs until you click. Saved on this device.
                </p>
                <p className="settings-row-desc muted" style={{ marginTop: "0.55rem" }}>
                  Automatic · Free only. Cloudflare preferred; external
                  fallbacks may receive project context when needed.
                </p>
              </div>
              <PremiumSwitch
                variant="plain"
                checked={aiPref === "on"}
                onChange={(next) => {
                  const value = parseAiAssistPreference(next ? "on" : "off");
                  setAiPref(value);
                  persistAiAssistPreference(value);
                  window.dispatchEvent(
                    new Event("founder-os-ai-assist-change"),
                  );
                }}
                aria-labelledby={aiLabelId}
                aria-describedby={aiDescId}
                aria-label={
                  aiPref === "on"
                    ? "Turn off AI Assist"
                    : "Turn on AI Assist"
                }
                title={aiPref === "on" ? "AI Assist on" : "AI Assist off"}
              />
            </li>
          </ul>
        </section>

        <section className="card settings-card glass-panel panel-card">
          <h2>Profile</h2>
          <div className="settings-profile-preview">
            <FounderAvatar displayName={displayName} src={avatarSrc} size="md" />
            <div className="settings-profile-meta">
              <div className="settings-profile-name">{displayName}</div>
              <div className="muted settings-profile-role">
                {roleTitle || "Private founder"}
              </div>
            </div>
          </div>
          <p className="settings-inline-action">
            <Link to="/profile" className="settings-archive-link">
              Open Profile
            </Link>
          </p>
        </section>

        <section className="card settings-card glass-panel panel-card">
          <h2>Projects</h2>
          <p className="settings-row-desc muted" style={{ marginTop: 0 }}>
            Browse finished work kept out of the active library.
          </p>
          <p className="settings-inline-action">
            <Link to="/projects" className="settings-archive-link">
              View archived
            </Link>
          </p>
        </section>

        <section className="card settings-card glass-panel panel-card">
          <h2>Data &amp; Backup</h2>
          <div className="settings-row settings-row--stack">
            <div className="settings-row-copy">
              <div className="settings-row-title">Export My Data</div>
              <p className="settings-row-desc muted">
                Download a backup of your profile, projects, tasks, notes, and
                updates. Media keys only — no image blobs.
              </p>
            </div>
            <div className="settings-row-control settings-row-control--start">
              {error ? <div className="error-banner">{error}</div> : null}
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void onExport()}
              >
                {busy ? "Exporting…" : "Export My Data"}
              </button>
              {doneAt ? (
                <p className="muted" style={{ marginTop: "0.5rem", marginBottom: 0 }}>
                  Download started at {doneAt}
                </p>
              ) : null}
            </div>
          </div>
        </section>

        <section className="card settings-card glass-panel panel-card settings-card--account">
          <h2>Account</h2>
          <p className="settings-row-desc muted" style={{ marginTop: 0 }}>
            End your Cloudflare Access session on this device.
          </p>
          <button
            type="button"
            className="btn settings-logout-btn"
            onClick={() => logoutViaAccess()}
          >
            Log out
          </button>
        </section>
      </div>
    </>
  );
}
