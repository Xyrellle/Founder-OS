import { useId, useState } from "react";
import { Link } from "react-router-dom";
import { downloadBackup } from "../lib/api";
import PremiumSwitch from "../components/PremiumSwitch";
import { useMouseTrail } from "../components/MouseTrailProvider";
import { useTheme } from "../components/ThemeProvider";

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

  const themeLabelId = useId();
  const themeDescId = useId();
  const trailLabelId = useId();
  const trailDescId = useId();

  const isLight = theme === "light";
  const trailOn = trailPref === "on";
  const trailDisabled = !trailEnvOk;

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
            Preferences and backup for your private Founder OS.
          </p>
        </div>
      </div>

      <section className="card settings-section panel-card">
        <h2>Appearance</h2>
        <ul className="settings-rows">
          <li className="settings-row">
            <div className="settings-row-copy">
              <div id={themeLabelId} className="settings-row-title">
                Theme
              </div>
              <p id={themeDescId} className="settings-row-desc muted">
                {isLight
                  ? "Light — warm neutrals with emerald accent"
                  : "Dark — charcoal command center"}
                . Saved on this device.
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
                Soft emerald pointer sparkle while you move. Off by default.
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

      <section className="card settings-section panel-card">
        <h2>Projects visibility</h2>
        <p className="muted settings-section-lead">
          Archived projects stay in your backup but stay hidden from Home,
          Projects, Tasks, Notes, Resume, and Search by default.
        </p>
        <p className="settings-inline-action">
          <Link to="/projects" className="settings-archive-link">
            View archived projects
          </Link>
          <span className="muted">
            {" "}
            — open Projects and enable the archive toggle when you need them.
          </span>
        </p>
      </section>

      <section className="card settings-section panel-card">
        <h2>Data</h2>
        <div className="settings-row settings-row--stack">
          <div className="settings-row-copy">
            <div className="settings-row-title">Export My Data</div>
            <p className="settings-row-desc muted">
              Download a JSON backup of your projects, tasks, notes, and related
              activity. No secrets included.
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
    </>
  );
}
