import { useEffect, useId, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  createLink,
  createNote,
  createProject,
  createTask,
  updateProject,
  updateTask,
} from "../lib/api";
import {
  buildApplyPlanFromDiff,
  diffProjectExchange,
  parseProjectExchangeAuto,
  type ProjectExchangeDiff,
  type ProjectExchangePayload,
} from "../lib/projectExchange";
import type { NoteDTO, ProjectDTO, ProjectLinkDTO, TaskDTO } from "../lib/validation";
import { useModalA11y } from "../lib/modalA11y";

type Props = {
  open: boolean;
  onClose: () => void;
  currentProject: ProjectDTO;
  tasks: TaskDTO[];
  notes: NoteDTO[];
  links: ProjectLinkDTO[];
  onApplied: () => void | Promise<void>;
};

export default function ImportProjectModal({
  open,
  onClose,
  currentProject,
  tasks,
  notes,
  links,
  onApplied,
}: Props) {
  const navigate = useNavigate();
  const titleId = useId();
  const [paste, setPaste] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ProjectExchangePayload | null>(null);
  const [diff, setDiff] = useState<ProjectExchangeDiff | null>(null);
  const [busy, setBusy] = useState(false);
  const [idMismatch, setIdMismatch] = useState(false);
  const [missingId, setMissingId] = useState(false);
  const dialogRef = useModalA11y(open, onClose);

  useEffect(() => {
    if (!open) return;
    setPaste("");
    setError(null);
    setParsed(null);
    setDiff(null);
    setIdMismatch(false);
    setMissingId(false);
  }, [open]);

  const previewReady = Boolean(parsed && diff);

  const summaryLines = useMemo(() => {
    if (!diff) return [];
    const lines: string[] = [];
    for (const c of diff.fieldChanges) {
      lines.push(`${c.label}: “${c.from || "—"}” → “${c.to || "—"}”`);
    }
    for (const t of diff.tasksToAdd) {
      lines.push(`Add task (${t.status}): ${t.title}`);
    }
    for (const t of diff.tasksToComplete) {
      lines.push(`Complete task: ${t.title}`);
    }
    for (const n of diff.notesToAdd) {
      lines.push(`Add note: ${n.title || "(untitled)"}`);
    }
    for (const l of diff.linksToAdd) {
      lines.push(`Add link: ${l.url}`);
    }
    if (!lines.length) lines.push("No meaningful changes detected.");
    return lines;
  }, [diff]);

  function onParse() {
    setError(null);
    try {
      const next = parseProjectExchangeAuto(paste);
      setParsed(next);
      const mismatch =
        Boolean(next.projectId) && next.projectId !== currentProject.id;
      const missing = !next.projectId;
      setIdMismatch(mismatch);
      setMissingId(missing);
      if (mismatch) {
        setDiff(null);
        return;
      }
      const d = diffProjectExchange(
        {
          project: currentProject,
          tasks,
          notes,
          links,
        },
        next,
      );
      setDiff(d);
    } catch (err: unknown) {
      setParsed(null);
      setDiff(null);
      setError(err instanceof Error ? err.message : "Parse failed");
    }
  }

  async function applyUpdate() {
    if (!parsed || !diff) return;
    setBusy(true);
    setError(null);
    try {
      const plan = buildApplyPlanFromDiff({
        mode: "update",
        projectId: currentProject.id,
        parsed,
        diff,
      });
      if (plan.mode !== "update") return;
      if (plan.projectPatch) {
        await updateProject(currentProject.id, plan.projectPatch);
      }
      for (const t of plan.completeTasks) {
        await updateTask(currentProject.id, t.taskId, t.patch);
      }
      for (const t of plan.createTasks) {
        await createTask(currentProject.id, t);
      }
      for (const n of plan.createNotes) {
        await createNote(currentProject.id, n);
      }
      for (const l of plan.createLinks) {
        await createLink(currentProject.id, l);
      }
      await onApplied();
      onClose();
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Apply failed");
    } finally {
      setBusy(false);
    }
  }

  async function applyCreate() {
    if (!parsed) return;
    setBusy(true);
    setError(null);
    try {
      const emptyDiff = diffProjectExchange(
        {
          project: currentProject,
          tasks: [],
          notes: [],
          links: [],
        },
        parsed,
      );
      const plan = buildApplyPlanFromDiff({
        mode: "create",
        parsed,
        diff: emptyDiff,
      });
      if (plan.mode !== "create") return;
      const created = await createProject(plan.projectCreate);
      for (const t of plan.createTasks) {
        await createTask(created.id, t);
      }
      for (const n of plan.createNotes) {
        await createNote(created.id, n);
      }
      for (const l of plan.createLinks) {
        await createLink(created.id, l);
      }
      onClose();
      navigate(`/projects/${created.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  if (!open) return null;

  return (
    <div className="exchange-modal-backdrop" role="presentation">
      <div
        ref={dialogRef}
        className="exchange-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
      >
        <h2 id={titleId}>Import Project Update</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Paste a Founder OS exchange Markdown or JSON packet
          (founder-os-project/1). Preview first — nothing applies until you
          confirm.
        </p>
        <textarea
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          placeholder="# FOUNDER OS PROJECT… or JSON { schema: founder-os-project/1 }"
          spellCheck={false}
        />
        <div className="form-actions" style={{ marginTop: "0.75rem" }}>
          <button type="button" className="btn btn-primary" onClick={onParse}>
            Preview
          </button>
          <button type="button" className="btn" onClick={onClose} disabled={busy}>
            Cancel
          </button>
        </div>
        {error ? (
          <div className="error-banner" role="alert" style={{ marginTop: "0.75rem" }}>
            {error}
          </div>
        ) : null}
        {idMismatch ? (
          <div className="error-banner" role="alert" style={{ marginTop: "0.75rem" }}>
            Project ID in the packet does not match this project (
            {currentProject.id}). Import was not applied. Cancel, or create a
            new project from the packet.
            <div className="form-actions" style={{ marginTop: "0.6rem" }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy || !parsed}
                onClick={() => void applyCreate()}
              >
                Create New Project
              </button>
            </div>
          </div>
        ) : null}
        {missingId && parsed ? (
          <div className="info-banner card" style={{ marginTop: "0.75rem" }}>
            No Project ID in packet. You can create a new project from this
            content.
            <div className="form-actions" style={{ marginTop: "0.6rem" }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => void applyCreate()}
              >
                Create New Project
              </button>
            </div>
          </div>
        ) : null}
        {previewReady && !idMismatch ? (
          <div className="exchange-preview">
            <strong>Preview</strong>
            <ul>
              {summaryLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy || !diff?.hasChanges}
                onClick={() => void applyUpdate()}
              >
                {busy ? "Applying…" : "Apply Changes"}
              </button>
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={onClose}
              >
                Cancel
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
