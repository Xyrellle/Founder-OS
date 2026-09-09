import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { fetchAllNotes, type NoteWithProjectDTO } from "../lib/api";

function snippet(text: string, max = 160): string {
  const t = text.trim().replace(/\s+/g, " ");
  if (!t) return "";
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

function formatWhen(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function NotesPage() {
  const [notes, setNotes] = useState<NoteWithProjectDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetchAllNotes({ limit: 200 })
      .then((list) => {
        if (!cancelled) setNotes(list);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Notes</h1>
          <p className="page-subtitle">
            Recent notes across projects — open a project to edit.
          </p>
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}
      {notes === null && !error ? (
        <div className="loading">Loading notes…</div>
      ) : null}

      {notes ? (
        <div className="aggregate-page panel-card">
          {notes.length === 0 ? (
            <div className="empty-state empty-state-compact">
              <p>
                Notes hold context you want beside a project — decisions stay
                in Decisions.
              </p>
              <p className="muted">
                Open a project and use the Notes tab to add the first one, or{" "}
                <Link to="/projects/new">create a project</Link>.
              </p>
            </div>
          ) : (
            <ul className="aggregate-list">
              {notes.map((n) => (
                <li key={n.id} className="aggregate-row">
                  <Link
                    to={`/projects/${encodeURIComponent(n.project_id)}?tab=Notes`}
                    className="aggregate-row-link notes-row-link"
                  >
                    <div className="aggregate-row-top">
                      <span className="aggregate-title">
                        {n.title?.trim() || "(untitled note)"}
                      </span>
                      <span className="badge">{n.kind}</span>
                    </div>
                    <p className="aggregate-snippet muted">{snippet(n.body)}</p>
                    <div className="aggregate-meta muted">
                      {n.project_name} · {formatWhen(n.updated_at)}
                    </div>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </>
  );
}
