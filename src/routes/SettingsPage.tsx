import { useState } from "react";
import { Link } from "react-router-dom";
import { downloadBackup } from "../lib/api";
import { useTheme } from "../components/ThemeProvider";
import type { Theme } from "../lib/theme";

export default function SettingsPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneAt, setDoneAt] = useState<string | null>(null);
  const { theme, setTheme } = useTheme();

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

  function onAppearanceChange(next: Theme) {
    setTheme(next);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Settings</h1>
          <p className="page-subtitle">
            Backup and preferences for your private Founder OS.
          </p>
        </div>
      </div>

      <section className="card settings-section panel-card">
        <h2>Appearance</h2>
        <p className="muted">
          Choose a dark or light interface. Preference is saved on this device.
        </p>
        <div
          className="appearance-options"
          role="radiogroup"
          aria-label="Appearance"
        >
          <label className={`appearance-option${theme === "dark" ? " selected" : ""}`}>
            <input
              type="radio"
              name="appearance"
              value="dark"
              checked={theme === "dark"}
              onChange={() => onAppearanceChange("dark")}
            />
            <span className="appearance-option-label">Dark</span>
            <span className="appearance-option-hint muted">Charcoal command center</span>
          </label>
          <label className={`appearance-option${theme === "light" ? " selected" : ""}`}>
            <input
              type="radio"
              name="appearance"
              value="light"
              checked={theme === "light"}
              onChange={() => onAppearanceChange("light")}
            />
            <span className="appearance-option-label">Light</span>
            <span className="appearance-option-hint muted">Warm neutrals + emerald accent</span>
          </label>
        </div>
      </section>

      <section className="card settings-section panel-card">
        <h2>Projects visibility</h2>
        <p className="muted">
          Soft-archived development / acceptance probes stay in the database but
          are hidden from Home, Projects, Tasks, Notes, Resume, and Search by
          default. Turn on{" "}
          <strong>Show archived / development history</strong> on the{" "}
          <Link to="/projects">Projects</Link> page (or add{" "}
          <code>?includeArchive=1</code> to list APIs) when you need them.
        </p>
      </section>

      <section className="card settings-section panel-card">
        <h2>Export My Data</h2>
        <p className="muted">
          Download a JSON backup of projects, tasks, notes, decisions,
          checkpoints, links, and activity events. No secrets, JWTs, or
          Cloudflare config are included.
        </p>
        {error ? <div className="error-banner">{error}</div> : null}
        <div className="form-actions">
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy}
            onClick={() => void onExport()}
          >
            {busy ? "Exporting…" : "Export My Data"}
          </button>
        </div>
        {doneAt ? (
          <p className="muted" style={{ marginTop: "0.75rem" }}>
            Download started at {doneAt}
          </p>
        ) : null}
      </section>
    </>
  );
}
