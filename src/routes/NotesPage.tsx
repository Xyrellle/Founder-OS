import { useCallback, useEffect, useMemo, useRef, useState } from "react";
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

type NotesView = "active" | "archived";

export default function NotesPage() {
  const [notes, setNotes] = useState<GlobalNoteDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<NotesView>("active");
  const [filter, setFilter] = useState<"all" | "NOTE" | "IDEA" | "pinned">(
    "all",
  );
  const [query, setQuery] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftKind, setDraftKind] = useState<"NOTE" | "IDEA">("NOTE");
  const [busy, setBusy] = useState(false);
  const [composerOpen, setComposerOpen] = useState(false);
  const [toast, setToast] = useState<{
    message: string;
    undoId?: string;
  } | null>(null);
  const undoTimerRef = useRef<number | null>(null);

  const clearToastTimer = useCallback(() => {
    if (undoTimerRef.current != null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }, []);

  const showToast = useCallback(
    (message: string, undoId?: string) => {
      clearToastTimer();
      setToast({ message, undoId });
      undoTimerRef.current = window.setTimeout(() => {
        setToast(null);
        undoTimerRef.current = null;
      }, 5000);
    },
    [clearToastTimer],
  );

  useEffect(() => () => clearToastTimer(), [clearToastTimer]);

  const reload = useCallback(async () => {
    const list = await fetchGlobalNotes({
      includeArchived: view === "archived",
      archivedOnly: view === "archived",
      limit: 200,
    });
    setNotes(list);
  }, [view]);

  useEffect(() => {
    let cancelled = false;
    setNotes(null);
    reload().catch((err: unknown) => {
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
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      if (view === "active" && n.archived) return false;
      if (view === "archived" && !n.archived) return false;
      if (view === "active") {
        if (filter === "pinned") return n.pinned && !n.archived;
        if (filter === "NOTE" || filter === "IDEA") {
          if (n.kind !== filter) return false;
        }
      }
      if (!q) return true;
      return (
        n.title.toLowerCase().includes(q) ||
        n.body.toLowerCase().includes(q) ||
        (n.tag ? n.tag.toLowerCase().includes(q) : false)
      );
    });
  }, [notes, filter, query, view]);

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
      showToast("Note archived", n.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Archive failed");
    } finally {
      setBusy(false);
    }
  }

  async function restoreNote(n: GlobalNoteDTO) {
    setBusy(true);
    try {
      await updateGlobalNote(n.id, { archived: false });
      await reload();
      showToast("Note restored");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restore failed");
    } finally {
      setBusy(false);
    }
  }

  async function undoArchive(id: string) {
    setBusy(true);
    try {
      await updateGlobalNote(id, { archived: false });
      clearToastTimer();
      setToast(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Undo failed");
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
          {view === "active" ? (
            <>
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
            </>
          ) : null}
        </div>
      </div>

      <div
        className="notes-view-toggle"
        role="tablist"
        aria-label="Notes view"
      >
        <button
          type="button"
          role="tab"
          className={`notes-view-seg${view === "active" ? " is-active" : ""}`}
          aria-selected={view === "active"}
          onClick={() => {
            setView("active");
            setFilter("all");
            setQuery("");
            setEditingId(null);
            setComposerOpen(false);
          }}
        >
          Notes
        </button>
        <button
          type="button"
          role="tab"
          className={`notes-view-seg${view === "archived" ? " is-active" : ""}`}
          aria-selected={view === "archived"}
          onClick={() => {
            setView("archived");
            setFilter("all");
            setQuery("");
            setEditingId(null);
            setComposerOpen(false);
          }}
        >
          Archived
        </button>
      </div>

      <div className="notes-toolbar">
        <label className="notes-search">
          <span className="sr-only">
            Search {view === "archived" ? "archived" : "active"} notes
          </span>
          <input
            type="search"
            placeholder={
              view === "archived"
                ? "Search archived…"
                : "Search notes…"
            }
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </label>
        {view === "active" ? (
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
        ) : null}
      </div>

      {error ? <div className="error-banner">{error}</div> : null}
      {notes === null && !error ? (
        <div className="loading">Loading notes…</div>
      ) : null}

      {composerOpen && view === "active" ? (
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
            <p>
              {view === "archived"
                ? query
                  ? "No archived notes match your search."
                  : "No archived notes."
                : query
                  ? "No notes match your search."
                  : "No notes yet. Capture an idea or jot something down."}
            </p>
            {view === "active" && !query ? (
              <p className="muted">
                Project-specific notes still live under each project&apos;s Notes
                tab.{" "}
                <Link to="/projects">Browse projects</Link>
              </p>
            ) : null}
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
                  className={`keep-note-card glass-panel${n.pinned && view === "active" ? " is-pinned" : ""}`}
                >
                  <div className="keep-note-top">
                    <span className="badge">{n.kind}</span>
                    {n.pinned && view === "active" ? (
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
                    {view === "active" ? (
                      <>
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
                      </>
                    ) : (
                      <>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          disabled={busy}
                          onClick={() => void restoreNote(n)}
                        >
                          Restore
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          disabled={busy}
                          onClick={() => void removeNote(n)}
                        >
                          Delete
                        </button>
                      </>
                    )}
                  </div>
                </article>
              ),
            )}
          </div>
        )
      ) : null}

      {toast ? (
        <div className="exchange-toast notes-toast" role="status">
          <span>{toast.message}</span>
          {toast.undoId ? (
            <button
              type="button"
              className="btn btn-ghost notes-toast-undo"
              disabled={busy}
              onClick={() => void undoArchive(toast.undoId!)}
            >
              Undo
            </button>
          ) : null}
        </div>
      ) : null}
    </>
  );
}
