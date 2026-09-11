import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  createGlobalNote,
  createInboxItem,
  createProjectTask,
  fetchProjects,
} from "../lib/api";
import { useModalA11y } from "../lib/modalA11y";
import type { ProjectDTO } from "../lib/validation";

type CaptureMode = "note" | "idea" | "task";

type QuickCaptureProps = {
  open: boolean;
  onClose: () => void;
};

export default function QuickCapture({ open, onClose }: QuickCaptureProps) {
  const [mode, setMode] = useState<CaptureMode>("note");
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [projectId, setProjectId] = useState("");
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [flash, setFlash] = useState<string | null>(null);
  const dialogRef = useModalA11y(open, onClose);

  useEffect(() => {
    if (!open) return;
    setMode("note");
    setTitle("");
    setBody("");
    setProjectId("");
    setError(null);
    setSaving(false);
    setFlash(null);
    let cancelled = false;
    fetchProjects()
      .then((list) => {
        if (!cancelled) setProjects(list);
      })
      .catch(() => {
        if (!cancelled) setProjects([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const projectOptions = useMemo(
    () => projects.filter((p) => p.lifecycle_state !== "CLOSED"),
    [projects],
  );

  async function onSubmit(e: FormEvent) {
    e.preventDefault();
    setSaving(true);
    setError(null);
    try {
      if (mode === "task") {
        const t = title.trim();
        if (!t) throw new Error("Task title is required");
        if (projectId) {
          await createProjectTask(projectId, t);
          setFlash("Task added to project");
        } else {
          await createInboxItem({ title: t, project_id: null });
          setFlash("Captured to inbox");
        }
      } else {
        const noteTitle = title.trim();
        const noteBody = body.trim() || noteTitle;
        if (!noteTitle && !noteBody) {
          throw new Error("Title or body is required");
        }
        await createGlobalNote({
          title: noteTitle || (mode === "idea" ? "Idea" : "Note"),
          body: noteBody,
          kind: mode === "idea" ? "IDEA" : "NOTE",
          project_id: projectId || null,
        });
        setFlash(mode === "idea" ? "Idea saved" : "Note saved");
      }
      window.setTimeout(() => onClose(), 450);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Capture failed");
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  return (
    <div
      className="modal-backdrop quick-capture-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="modal card quick-capture-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="quick-capture-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="quick-capture-title">Quick Capture</h2>
        <div className="settings-appearance-sub" role="tablist">
          {(
            [
              ["note", "Note"],
              ["idea", "Idea"],
              ["task", "Task"],
            ] as const
          ).map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="tab"
              aria-selected={mode === id}
              className={`settings-chip${mode === id ? " is-active" : ""}`}
              onClick={() => setMode(id)}
            >
              {label}
            </button>
          ))}
        </div>
        {error ? <div className="error-banner">{error}</div> : null}
        {flash ? <div className="success-banner">{flash}</div> : null}
        <form className="form-grid" onSubmit={onSubmit}>
          <div className="form-row">
            <label htmlFor="qc-title">
              {mode === "task" ? "Task" : "Title"}
            </label>
            <input
              id="qc-title"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              autoFocus
              maxLength={mode === "task" ? 500 : 300}
              required={mode === "task"}
            />
          </div>
          {mode !== "task" ? (
            <div className="form-row">
              <label htmlFor="qc-body">Body</label>
              <textarea
                id="qc-body"
                rows={4}
                value={body}
                onChange={(e) => setBody(e.target.value)}
                maxLength={20000}
              />
            </div>
          ) : null}
          <div className="form-row">
            <label htmlFor="qc-project">
              {mode === "task" ? "Project (optional)" : "Link project (optional)"}
            </label>
            <select
              id="qc-project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              <option value="">
                {mode === "task" ? "Personal inbox" : "None"}
              </option>
              {projectOptions.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            {mode === "task" && !projectId ? (
              <p className="muted" style={{ margin: "0.25rem 0 0", fontSize: "0.8rem" }}>
                Without a project, tasks land in your personal inbox.
              </p>
            ) : null}
          </div>
          <div className="form-actions modal-actions">
            <button type="button" className="btn" onClick={onClose} disabled={saving}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Saving…" : "Capture"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function QuickCaptureFab({ onOpen }: { onOpen: () => void }) {
  return (
    <button
      type="button"
      className="quick-capture-fab"
      onClick={onOpen}
      aria-label="Quick Capture"
      title="Quick Capture (Ctrl/⌘⇧Space)"
    >
      +
    </button>
  );
}
