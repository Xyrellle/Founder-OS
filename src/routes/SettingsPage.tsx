import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { downloadBackup } from "../lib/api";
import FounderAvatar from "../components/FounderAvatar";
import { logoutViaAccess } from "../components/IdentityMenu";
import PremiumSwitch from "../components/PremiumSwitch";
import { useFounderProfile } from "../components/FounderProfileProvider";
import { useMouseTrail } from "../components/MouseTrailProvider";
import { useTheme } from "../components/ThemeProvider";
import {
  parseAiAssistPreference,
  persistAiAssistPreference,
  readStoredAiAssistPreference,
  type AiAssistPreference,
} from "../lib/ai";

export default function SettingsPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneAt, setDoneAt] = useState<string | null>(null);
  const { theme, toggleTheme } = useTheme();
  const {
    preference: trailPref,
    setPreference: setTrailPref,
    environmentOk: trailEnvOk,
  } = useMouseTrail();
  const { profile, avatarSrc } = useFounderProfile();
  const [aiPref, setAiPref] = useState<AiAssistPreference>(() =>
    typeof window === "undefined" ? "on" : readStoredAiAssistPreference(),
  );

  const themeLabelId = useId();
  const themeDescId = useId();
  const trailLabelId = useId();
  const trailDescId = useId();
  const aiLabelId = useId();
  const aiDescId = useId();

  const isLight = theme === "light";
  const trailOn = trailPref === "on";
  const trailDisabled = !trailEnvOk;
  const displayName = profile?.display_name?.trim() || "Founder";
  const roleTitle = profile?.role_title?.trim() || "";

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
