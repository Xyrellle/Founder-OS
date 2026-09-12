import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  createLink,
  createNote,
  createProject,
  createTask,
  fetchLinks,
  fetchNotes,
  fetchProject,
  fetchTasks,
  updateProject,
  updateTask,
} from "../lib/api";
import { useModalA11y } from "../lib/modalA11y";
import {
  PROJECT_EXCHANGE_SCHEMA,
  PROJECT_EXCHANGE_TEMPLATE_FILENAME,
  buildApplyPlanFromDiff,
  buildBlankProjectExchangeJson,
  diffProjectExchange,
  parseProjectExchangeAuto,
  type ProjectExchangeDiff,
  type ProjectExchangePayload,
} from "../lib/projectExchange";
import {
  joinFieldErrors,
} from "../lib/apiErrors";
import {
  normalizeCreatePlan,
  normalizeUpdatePlan,
  validateApplyPlan,
} from "../lib/projectExchangeValidation";
import { downloadTextFile } from "../lib/downloadTextFile";
import type { NoteDTO, ProjectDTO, ProjectLinkDTO, TaskDTO } from "../lib/validation";

type Props = {
  open: boolean;
  onClose: () => void;
  onApplied?: () => void | Promise<void>;
};

type ResolveState =
  | { kind: "idle" }
  | { kind: "create"; parsed: ProjectExchangePayload }
  | {
      kind: "update";
      parsed: ProjectExchangePayload;
      project: ProjectDTO;
      tasks: TaskDTO[];
      notes: NoteDTO[];
      links: ProjectLinkDTO[];
      diff: ProjectExchangeDiff;
    }
  | {
      kind: "missing-target";
      parsed: ProjectExchangePayload;
      message: string;
    };

/**
 * Projects-page Import — Upload .json + Paste + Download Blank Template.
 * Extends founder-os-project/1; does not replace Markdown exchange on Project Detail.
 */
export default function ImportProjectFileModal({
  open,
  onClose,
  onApplied,
}: Props) {
  const navigate = useNavigate();
  const titleId = useId();
  const fileRef = useRef<HTMLInputElement>(null);
  const [paste, setPaste] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [state, setState] = useState<ResolveState>({ kind: "idle" });
  const dialogRef = useModalA11y(open, onClose);

  useEffect(() => {
    if (!open) return;
    setPaste("");
    setError(null);
    setState({ kind: "idle" });
    setBusy(false);
    setResolving(false);
    if (fileRef.current) fileRef.current.value = "";
  }, [open]);

  const summaryLines = useMemo(() => {
    if (state.kind !== "update") return [];
    const lines: string[] = [];
    for (const c of state.diff.fieldChanges) {
      lines.push(`${c.label}: “${c.from || "—"}” → “${c.to || "—"}”`);
    }
    for (const t of state.diff.tasksToAdd) {
      lines.push(`Add task (${t.status}): ${t.title}`);
    }
    for (const t of state.diff.tasksToComplete) {
      lines.push(`Complete task: ${t.title}`);
    }
    for (const n of state.diff.notesToAdd) {
      lines.push(`Add note: ${n.title || "(untitled)"}`);
    }
    for (const l of state.diff.linksToAdd) {
      lines.push(`Add link: ${l.url}`);
    }
    if (!lines.length) lines.push("No meaningful changes detected.");
    return lines;
  }, [state]);

  const createPreviewLines = useMemo(() => {
    if (state.kind !== "create" && state.kind !== "missing-target") return [];
    const p = state.parsed;
    const lines = [
      `Create project: ${p.project.name}`,
      `Status: ${p.project.status} · Priority: ${p.project.priority}`,
    ];
    if (p.tasks.length) lines.push(`Tasks to add: ${p.tasks.length}`);
    if (p.notes.length) lines.push(`Notes to add: ${p.notes.length}`);
    if (p.links.length) lines.push(`Links to add: ${p.links.length}`);
    return lines;
  }, [state]);

  async function resolvePayload(parsed: ProjectExchangePayload) {
    setResolving(true);
    setError(null);
    try {
      if (!parsed.projectId) {
        setState({ kind: "create", parsed });
        return;
      }
      let project: ProjectDTO;
      try {
        project = await fetchProject(parsed.projectId);
      } catch {
        setState({
          kind: "missing-target",
          parsed,
          message: `No project found for ID ${parsed.projectId}. Import as New, or Cancel.`,
        });
        return;
      }
      const [tasks, notes, links] = await Promise.all([
        fetchTasks(project.id),
        fetchNotes(project.id),
        fetchLinks(project.id),
      ]);
      const diff = diffProjectExchange({ project, tasks, notes, links }, parsed);
      setState({ kind: "update", parsed, project, tasks, notes, links, diff });
    } catch (err: unknown) {
      setState({ kind: "idle" });
      setError(err instanceof Error ? err.message : "Resolve failed");
    } finally {
      setResolving(false);
    }
  }

  function onPreviewPaste() {
    setError(null);
    try {
      const parsed = parseProjectExchangeAuto(paste);
      void resolvePayload(parsed);
    } catch (err: unknown) {
      setState({ kind: "idle" });
      setError(err instanceof Error ? err.message : "Parse failed");
    }
  }

  async function onFile(file: File | null) {
    if (!file) return;
    setError(null);
    try {
      const text = await file.text();
      setPaste(text);
      const parsed = parseProjectExchangeAuto(text);
      await resolvePayload(parsed);
    } catch (err: unknown) {
      setState({ kind: "idle" });
      setError(err instanceof Error ? err.message : "File import failed");
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function onDownloadTemplate() {
    const doc = buildBlankProjectExchangeJson();
    downloadTextFile(
      PROJECT_EXCHANGE_TEMPLATE_FILENAME,
      `${JSON.stringify(doc, null, 2)}\n`,
      "application/json",
    );
  }

  async function applyUpdate() {
    if (state.kind !== "update") return;
    setBusy(true);
    setError(null);
    try {
      const plan = buildApplyPlanFromDiff({
        mode: "update",
        projectId: state.project.id,
        parsed: state.parsed,
        diff: state.diff,
      });
      if (plan.mode !== "update") {
        setError("Could not build update plan.");
        return;
      }
      const normalized = normalizeUpdatePlan(plan);
      const preflight = validateApplyPlan(normalized);
      if (preflight.length) {
        setError(joinFieldErrors(preflight));
        return;
      }
      const completed: string[] = [];
      try {
        if (normalized.projectPatch) {
          await updateProject(state.project.id, normalized.projectPatch);
          completed.push("project fields");
        }
        for (const t of normalized.completeTasks) {
          await updateTask(state.project.id, t.taskId, t.patch);
          completed.push("complete task");
        }
        for (const t of normalized.createTasks) {
          await createTask(state.project.id, t);
          completed.push("add task");
        }
        for (const n of normalized.createNotes) {
          await createNote(state.project.id, n);
          completed.push("add note");
        }
        for (const l of normalized.createLinks) {
          await createLink(state.project.id, l);
          completed.push("add link");
        }
      } catch (inner: unknown) {
        const msg = inner instanceof Error ? inner.message : "Apply failed";
        if (completed.length) {
          throw new Error(
            `Partially applied (${completed.length} step(s)), then failed: ${msg}. Review the project — full success was not claimed.`,
          );
        }
        throw inner instanceof Error ? inner : new Error(msg);
      }
      await onApplied?.();
      onClose();
      navigate(`/projects/${state.project.id}`);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Apply failed");
    } finally {
      setBusy(false);
    }
  }

  async function applyCreate(parsed: ProjectExchangePayload) {
    setBusy(true);
    setError(null);
    try {
      // Create-mode: no fabricated IDs — server assigns project/task IDs.
      const emptyDiff = diffProjectExchange(
        {
          project: {
            id: "00000000-0000-4000-8000-000000000000",
            name: "",
            objective: "",
            short_description: "",
            lifecycle_state: "PLANNING",
            priority: "NORMAL",
            current_state: "",
            blocker: "",
            needs_attention: false,
            next_action: "",
            category: null,
            created_at: "",
            updated_at: "",
            paused_at: null,
            closed_at: null,
            icon_object_key: null,
            pinned: false,
            cover_object_key: null,
            deleted_at: null,
            trash_expires_at: null,
          },
          tasks: [],
          notes: [],
          links: [],
        },
        { ...parsed, projectId: null },
      );
      const plan = buildApplyPlanFromDiff({
        mode: "create",
        parsed: { ...parsed, projectId: null },
        diff: emptyDiff,
      });
      if (plan.mode !== "create") return;
      const normalized = normalizeCreatePlan(plan);
      const preflight = validateApplyPlan(normalized);
      if (preflight.length) {
        setError(joinFieldErrors(preflight));
        return;
      }
      const created = await createProject(normalized.projectCreate);
      for (const t of normalized.createTasks) {
        await createTask(created.id, t);
      }
      for (const n of normalized.createNotes) {
        await createNote(created.id, n);
      }
      for (const l of normalized.createLinks) {
        await createLink(created.id, l);
      }
      await onApplied?.();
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
        <h2 id={titleId}>Import Project</h2>
        <p className="muted" style={{ marginTop: 0 }}>
          Upload a <code>{PROJECT_EXCHANGE_SCHEMA}</code> JSON file, paste JSON
          or Markdown, or download a blank template. Preview before Apply —
          nothing mutates until you confirm.
        </p>

        <div className="form-actions" style={{ marginBottom: "0.75rem" }}>
          <input
            ref={fileRef}
            type="file"
            accept="application/json,.json,text/markdown,.md,text/plain"
            hidden
            onChange={(e) => void onFile(e.target.files?.[0] ?? null)}
          />
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || resolving}
            onClick={() => fileRef.current?.click()}
          >
            Upload .json
          </button>
          <button
            type="button"
            className="btn"
            disabled={busy}
            onClick={onDownloadTemplate}
          >
            Download Blank Template
          </button>
        </div>

        <label className="sr-only" htmlFor="project-import-paste">
          Paste exchange packet
        </label>
        <textarea
          id="project-import-paste"
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          placeholder='{ "schema": "founder-os-project/1", … } or Markdown packet'
          spellCheck={false}
        />
        <div className="form-actions" style={{ marginTop: "0.75rem" }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || resolving || !paste.trim()}
            onClick={onPreviewPaste}
          >
            {resolving ? "Resolving…" : "Preview"}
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

        {state.kind === "update" ? (
          <div className="exchange-preview">
            <strong>UPDATE preview</strong>
            <p className="muted" style={{ marginTop: "0.25rem" }}>
              Matching Project ID <code>{state.project.id}</code> (
              {state.project.name}). Changes are never applied silently.
            </p>
            <ul>
              {summaryLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy || !state.diff.hasChanges}
                onClick={() => void applyUpdate()}
              >
                {busy ? "Applying…" : "Apply Update"}
              </button>
              <button type="button" className="btn" disabled={busy} onClick={onClose}>
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {state.kind === "create" ? (
          <div className="exchange-preview">
            <strong>Import as New</strong>
            <p className="muted" style={{ marginTop: "0.25rem" }}>
              No Project ID — create a new project (server assigns IDs).
            </p>
            <ul>
              {createPreviewLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy || !state.parsed.project.name.trim()}
                onClick={() => void applyCreate(state.parsed)}
              >
                {busy ? "Creating…" : "Import as New"}
              </button>
              <button type="button" className="btn" disabled={busy} onClick={onClose}>
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {state.kind === "missing-target" ? (
          <div className="exchange-preview">
            <strong>Project ID not found</strong>
            <p className="muted" style={{ marginTop: "0.25rem" }}>
              {state.message}
            </p>
            <ul>
              {createPreviewLines.map((line) => (
                <li key={line}>{line}</li>
              ))}
            </ul>
            <div className="form-actions">
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy || !state.parsed.project.name.trim()}
                onClick={() => void applyCreate(state.parsed)}
              >
                {busy ? "Creating…" : "Import as New"}
              </button>
              <button type="button" className="btn" disabled={busy} onClick={onClose}>
                Cancel
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  );
}
