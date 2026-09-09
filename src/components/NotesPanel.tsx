import { useEffect, useState, type FormEvent } from "react";
import { NOTE_KIND_LABELS, NOTE_KINDS, type NoteKind } from "../lib/constants";
import { createNote, fetchNotes, updateNote } from "../lib/api";
import { formatUpdatedLabel } from "../lib/activityLabels";
import type { NoteDTO } from "../lib/validation";
import Badge from "./Badge";

type NotesPanelProps = {
  projectId: string;
};

export default function NotesPanel({ projectId }: NotesPanelProps) {
  const [notes, setNotes] = useState<NoteDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [kind, setKind] = useState<NoteKind>("NOTE");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    setNotes(await fetchNotes(projectId));
  }

  useEffect(() => {
    let cancelled = false;
    fetchNotes(projectId)
      .then((data) => {
        if (!cancelled) setNotes(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      if (editingId) {
        await updateNote(projectId, editingId, { title, body, kind });
      } else {
        await createNote(projectId, { title, body, kind });
      }
      setTitle("");
      setBody("");
      setKind("NOTE");
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  function startEdit(note: NoteDTO) {
    setEditingId(note.id);
    setTitle(note.title ?? "");
    setBody(note.body);
    setKind(note.kind);
  }

  return (
    <div className="panel-stack">
      {error ? <div className="error-banner">{error}</div> : null}
      <form className="card form-grid" onSubmit={handleSubmit}>
        <h3>{editingId ? "Edit note" : "Add note"}</h3>
        <div className="form-row two-col">
          <div className="form-row">
            <label htmlFor="note-title">Title (optional)</label>
            <input
              id="note-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
            />
          </div>
          <div className="form-row">
            <label htmlFor="note-kind">Kind</label>
            <select
              id="note-kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as NoteKind)}
            >
              {NOTE_KINDS.map((k) => (
                <option key={k} value={k}>
                  {NOTE_KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="form-row">
          <label htmlFor="note-body">Body</label>
          <textarea
            id="note-body"
            value={body}
            onChange={(e) => setBody(e.target.value)}
            required
          />
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : editingId ? "Save note" : "Add note"}
          </button>
          {editingId ? (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setEditingId(null);
                setTitle("");
                setBody("");
                setKind("NOTE");
              }}
            >
              Cancel edit
            </button>
          ) : null}
        </div>
      </form>

      {notes === null ? (
        <div className="loading">Loading notes…</div>
      ) : notes.length === 0 ? (
        <div className="empty-state">No notes yet.</div>
      ) : (
        <ul className="item-list">
          {notes.map((n) => (
            <li key={n.id} className="card item-card item-card-compact">
              <div className="item-card-head">
                <strong>{n.title || "Untitled"}</strong>
                <Badge>{NOTE_KIND_LABELS[n.kind]}</Badge>
              </div>
              <p className="item-body">{n.body}</p>
              <div className="form-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => startEdit(n)}
                >
                  Edit
                </button>
                <span className="muted">
                  {formatUpdatedLabel(n.updated_at)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
