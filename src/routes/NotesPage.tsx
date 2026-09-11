import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  createGlobalNote,
  deleteGlobalNote,
  fetchGlobalNotes,
  updateGlobalNote,
} from "../lib/api";
import type { GlobalNoteDTO } from "../lib/validation";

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
  const [notes, setNotes] = useState<GlobalNoteDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<"all" | "NOTE" | "IDEA" | "pinned">(
    "all",
  );
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftKind, setDraftKind] = useState<"NOTE" | "IDEA">("NOTE");
  const [busy, setBusy] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);

  const reload = useCallback(async () => {
    const list = await fetchGlobalNotes({ limit: 200 });
    setNotes(list);
  }, []);

  useEffect(() => {
    let cancelled = false;
    reload()
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const visible = useMemo(() => {
    if (!notes) return [];
    return notes.filter((n) => {
      if (filter === "pinned") return n.pinned;
      if (filter === "NOTE" || filter === "IDEA") return n.kind === filter;
      return true;
    });
  }, [notes, filter]);

  function startEdit(n: GlobalNoteDTO) {
    setEditingId(n.id);
    setDraftTitle(n.title);
    setDraftBody(n.body);
    setDraftKind(n.kind);
    setComposerOpen(false);
  }

  function startCompose(kind: "NOTE" | "IDEA" = "NOTE") {
    setComposerOpen(true);
    setEditingId(null);
    setDraftTitle("");
    setDraftBody("");
    setDraftKind(kind);
  }

  async function saveCompose() {
    setBusy(true);
    setError(null);
    try {
      if (!draftTitle.trim() && !draftBody.trim()) {
        throw new Error("Title or body is required");
      }
      await createGlobalNote({
        title: draftTitle.trim() || (draftKind === "IDEA" ? "Idea" : "Note"),
        body: draftBody.trim() || draftTitle.trim(),
        kind: draftKind,
      });
      setComposerOpen(false);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function saveEdit() {
    if (!editingId) return;
    setBusy(true);
    setError(null);
    try {
      await updateGlobalNote(editingId, {
        title: draftTitle,
        body: draftBody,
        kind: draftKind,
      });
      setEditingId(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function togglePin(n: GlobalNoteDTO) {
    setBusy(true);
    try {
      await updateGlobalNote(n.id, { pinned: !n.pinned });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pin failed");
    } finally {
      setBusy(false);
    }
  }

  async function archiveNote(n: GlobalNoteDTO) {
    setBusy(true);
    try {
      await updateGlobalNote(n.id, { archived: true });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Archive failed");
    } finally {
      setBusy(false);
    }
  }

  async function removeNote(n: GlobalNoteDTO) {
    if (!window.confirm("Delete this note permanently?")) return;
    setBusy(true);
    try {
      await deleteGlobalNote(n.id);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Notes</h1>
          <p className="page-subtitle">
            Personal notes and ideas — Keep-style. Project Notes tabs stay on
            each project.
          </p>
        </div>
        <div className="page-header-actions">
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => startCompose("NOTE")}
          >
            New note
          </button>
          <button
            type="button"
            className="btn"
            onClick={() => startCompose("IDEA")}
          >
            New idea
          </button>
        </div>
      </div>

      <div className="notes-filter-bar settings-appearance-sub" role="tablist">
        {(
          [
            ["all", "All"],
            ["NOTE", "Notes"],
            ["IDEA", "Ideas"],
            ["pinned", "Pinned"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            type="button"
            className={`settings-chip${filter === id ? " is-active" : ""}`}
            aria-selected={filter === id}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>

      {error ? <div className="error-banner">{error}</div> : null}
      {notes === null && !error ? (
        <div className="loading">Loading notes…</div>
      ) : null}

      {composerOpen ? (
        <div className="keep-note-card keep-note-card--composer glass-panel">
          <input
            className="keep-note-title-input"
            placeholder="Title"
            value={draftTitle}
            onChange={(e) => setDraftTitle(e.target.value)}
            autoFocus
          />
          <textarea
            className="keep-note-body-input"
            placeholder="Take a note…"
            rows={5}
            value={draftBody}
            onChange={(e) => setDraftBody(e.target.value)}
          />
          <div className="keep-note-actions">
            <span className="badge">{draftKind}</span>
            <button
              type="button"
              className="btn"
              disabled={busy}
              onClick={() => setComposerOpen(false)}
            >
              Cancel
            </button>
            <button
              type="button"
              className="btn btn-primary"
              disabled={busy}
              onClick={() => void saveCompose()}
            >
              Save
            </button>
          </div>
        </div>
      ) : null}

      {notes ? (
        visible.length === 0 && !composerOpen ? (
          <div className="empty-state empty-state-compact glass-panel">
            <p>No notes yet. Capture an idea or jot something down.</p>
            <p className="muted">
              Project-specific notes still live under each project&apos;s Notes
              tab.{" "}
              <Link to="/projects">Browse projects</Link>
            </p>
          </div>
        ) : (
          <div className="keep-notes-grid">
            {visible.map((n) =>
              editingId === n.id ? (
                <div
                  key={n.id}
                  className="keep-note-card keep-note-card--editing glass-panel"
                >
                  <input
                    className="keep-note-title-input"
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                  />
                  <textarea
                    className="keep-note-body-input"
                    rows={6}
                    value={draftBody}
                    onChange={(e) => setDraftBody(e.target.value)}
                  />
                  <div className="keep-note-actions">
                    <button
                      type="button"
                      className="btn"
                      disabled={busy}
                      onClick={() => setEditingId(null)}
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      className="btn btn-primary"
                      disabled={busy}
                      onClick={() => void saveEdit()}
                    >
                      Save
                    </button>
                  </div>
                </div>
              ) : (
                <article
                  key={n.id}
                  className={`keep-note-card glass-panel${n.pinned ? " is-pinned" : ""}`}
                >
                  <div className="keep-note-top">
                    <span className="badge">{n.kind}</span>
                    {n.pinned ? (
                      <span className="keep-note-pin" aria-label="Pinned">
                        ★
                      </span>
                    ) : null}
                  </div>
                  <h3 className="keep-note-title">
                    {n.title.trim() || "(untitled)"}
                  </h3>
                  <p className="keep-note-body">{n.body}</p>
                  {n.tag ? (
                    <span className="keep-note-tag">{n.tag}</span>
                  ) : null}
                  <div className="keep-note-meta muted">
                    {formatWhen(n.updated_at)}
                    {n.project_id ? (
                      <>
                        {" · "}
                        <Link
                          to={`/projects/${encodeURIComponent(n.project_id)}`}
                        >
                          Linked project
                        </Link>
                      </>
                    ) : null}
                  </div>
                  <div className="keep-note-actions">
                    <button
                      type="button"
                      className="btn btn-ghost"
                      onClick={() => startEdit(n)}
                    >
                      Edit
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      disabled={busy}
                      onClick={() => void togglePin(n)}
                    >
                      {n.pinned ? "Unpin" : "Pin"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      disabled={busy}
                      onClick={() => void archiveNote(n)}
                    >
                      Archive
                    </button>
                    <button
                      type="button"
                      className="btn btn-ghost"
                      disabled={busy}
                      onClick={() => void removeNote(n)}
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ),
            )}
          </div>
        )
      ) : null}
    </>
  );
}
