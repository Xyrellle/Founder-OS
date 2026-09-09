import { useState } from "react";
import { Link } from "react-router-dom";
import { downloadBackup } from "../lib/api";

export default function SettingsPage() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [doneAt, setDoneAt] = useState<string | null>(null);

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
            Backup and preferences for your private Founder OS.
          </p>
        </div>
      </div>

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
