import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  createLink,
  createNote,
  createProject,
  createTask,
  fetchProject,
  updateProject,
  updateTask,
} from "../lib/api";
import {
  PROJECT_EXCHANGE_SCHEMA,
  buildApplyPlanFromDiff,
  diffProjectExchange,
  parseProjectExchangeAuto,
  type ProjectExchangeApplyPlan,
  type ProjectExchangeDiff,
  type ProjectExchangePayload,
} from "../lib/projectExchange";
import { joinFieldErrors } from "../lib/apiErrors";
import {
  normalizeCreatePlan,
  normalizeUpdatePlan,
  validateApplyPlan,
} from "../lib/projectExchangeValidation";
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

type IdResolution =
  | { kind: "match" }
  | { kind: "missing" }
  | { kind: "mismatch-existing"; matchingId: string }
  | { kind: "unknown"; packetId: string };

/**
 * Apply exchange plan with useful errors. Never reports success on partial apply.
 */
export async function applyExchangePlan(
  projectId: string,
  plan: ProjectExchangeApplyPlan,
): Promise<void> {
  if (plan.mode !== "update") {
    throw new Error("Expected update plan");
  }
  const completed: string[] = [];
  try {
    if (plan.projectPatch) {
      await updateProject(projectId, plan.projectPatch);
      completed.push("project fields");
    }
    for (const t of plan.completeTasks) {
      await updateTask(projectId, t.taskId, t.patch);
      completed.push(`complete task ${t.taskId}`);
    }
    for (const t of plan.createTasks) {
      await createTask(projectId, t);
      completed.push(`add task “${t.title}”`);
    }
    for (const n of plan.createNotes) {
      await createNote(projectId, n);
      completed.push(`add note`);
    }
    for (const l of plan.createLinks) {
      await createLink(projectId, l);
      completed.push(`add link`);
    }
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "Apply failed";
    if (completed.length > 0) {
      throw new Error(
        `Partially applied (${completed.length} step${completed.length === 1 ? "" : "s"}: ${completed.slice(0, 3).join("; ")}${completed.length > 3 ? "…" : ""}), then failed: ${msg}. Review the project — full success was not claimed.`,
      );
    }
    throw new Error(msg);
  }
}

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
  const fileRef = useRef<HTMLInputElement>(null);
  const [paste, setPaste] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [parsed, setParsed] = useState<ProjectExchangePayload | null>(null);
  const [diff, setDiff] = useState<ProjectExchangeDiff | null>(null);
  const [busy, setBusy] = useState(false);
  const [resolving, setResolving] = useState(false);
  const [idResolution, setIdResolution] = useState<IdResolution | null>(null);
  const [confirmApplyCurrent, setConfirmApplyCurrent] = useState(false);
  const dialogRef = useModalA11y(open, onClose);

  useEffect(() => {
    if (!open) return;
    setPaste("");
    setError(null);
    setParsed(null);
    setDiff(null);
    setIdResolution(null);
    setConfirmApplyCurrent(false);
    setBusy(false);
    setResolving(false);
    if (fileRef.current) fileRef.current.value = "";
  }, [open]);

  const previewReady = Boolean(parsed && diff && idResolution?.kind === "match");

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

  async function resolveId(
    next: ProjectExchangePayload,
  ): Promise<IdResolution> {
    if (!next.projectId) return { kind: "missing" };
    if (next.projectId === currentProject.id) return { kind: "match" };
    try {
      await fetchProject(next.projectId);
      return { kind: "mismatch-existing", matchingId: next.projectId };
    } catch {
      return { kind: "unknown", packetId: next.projectId };
    }
  }

  async function ingestText(raw: string) {
    setError(null);
    setConfirmApplyCurrent(false);
    setResolving(true);
    try {
      const next = parseProjectExchangeAuto(raw);
      setParsed(next);
      const resolution = await resolveId(next);
      setIdResolution(resolution);

      if (resolution.kind === "match") {
        const d = diffProjectExchange(
          { project: currentProject, tasks, notes, links },
          next,
        );
        setDiff(d);
        return;
      }

      setDiff(null);
    } catch (err: unknown) {
      setParsed(null);
      setDiff(null);
      setIdResolution(null);
      setError(err instanceof Error ? err.message : "Parse failed");
    } finally {
      setResolving(false);
    }
  }

  function onParse() {
    void ingestText(paste);
  }

  async function onUploadFile(file: File | null) {
    if (!file) return;
    const name = file.name.toLowerCase();
    const okExt =
      name.endsWith(".json") ||
      name.endsWith(".md") ||
      name.endsWith(".markdown") ||
      name.endsWith(".txt");
    if (
      !okExt &&
      file.type &&
      !file.type.includes("json") &&
      !file.type.includes("text") &&
      !file.type.includes("markdown")
    ) {
      setError(
        "Upload a .json founder-os-project/1 file (Markdown paste still works below).",
      );
      return;
    }
    try {
      const text = await file.text();
      if (!text.trim()) {
        setError("Uploaded file is empty.");
        return;
      }
      setPaste(text);
      await ingestText(text);
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "Could not read uploaded file",
      );
    } finally {
      if (fileRef.current) fileRef.current.value = "";
    }
  }

  function buildDiffForCurrent(payload: ProjectExchangePayload): ProjectExchangeDiff {
    return diffProjectExchange(
      {
        project: currentProject,
        tasks,
        notes,
        links,
      },
      {
        ...payload,
        projectId: currentProject.id,
      },
    );
  }

  function prepareApplyToCurrent() {
    if (!parsed) return;
    setConfirmApplyCurrent(true);
    setIdResolution({ kind: "match" });
    setDiff(buildDiffForCurrent(parsed));
  }

  async function applyUpdate(forceCurrentId = false) {
    if (!parsed) return;
    const effectiveDiff =
      diff ?? (forceCurrentId ? buildDiffForCurrent(parsed) : null);
    if (!effectiveDiff) return;
    setBusy(true);
    setError(null);
    try {
      const plan = buildApplyPlanFromDiff({
        mode: "update",
        projectId: currentProject.id,
        parsed: forceCurrentId
          ? { ...parsed, projectId: currentProject.id }
          : parsed,
        diff: effectiveDiff,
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
      await applyExchangePlan(currentProject.id, normalized);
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
        parsed: { ...parsed, projectId: null },
        diff: emptyDiff,
      });
      if (plan.mode !== "create") {
        setError("Could not build create plan.");
        return;
      }
      const normalized = normalizeCreatePlan(plan);
      const preflight = validateApplyPlan(normalized);
      if (preflight.length) {
        setError(joinFieldErrors(preflight));
        return;
      }
      const created = await createProject(normalized.projectCreate);
      const completed: string[] = ["project"];
      try {
        for (const t of normalized.createTasks) {
          await createTask(created.id, t);
          completed.push("task");
        }
        for (const n of normalized.createNotes) {
          await createNote(created.id, n);
          completed.push("note");
        }
        for (const l of normalized.createLinks) {
          await createLink(created.id, l);
          completed.push("link");
        }
      } catch (err: unknown) {
        const msg = err instanceof Error ? err.message : "Create child failed";
        throw new Error(
          `Project created (${created.id}) but import partially failed after ${completed.length} step(s): ${msg}. Open the project to review — full success was not claimed.`,
        );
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
          Upload a <code>{PROJECT_EXCHANGE_SCHEMA}</code> JSON file or paste
          Markdown/JSON. Preview first — nothing applies until you confirm.
        </p>

        <div className="form-actions" style={{ marginBottom: "0.75rem", gap: "0.5rem" }}>
          <input
            ref={fileRef}
            type="file"
            accept=".json,.md,.markdown,.txt,application/json,text/plain,text/markdown"
            className="sr-only"
            id="import-update-json"
            onChange={(e) => {
              const file = e.target.files?.[0] ?? null;
              void onUploadFile(file);
            }}
          />
          <button
            type="button"
            className="btn btn-sm"
            disabled={busy || resolving}
            onClick={() => fileRef.current?.click()}
          >
            Upload .json
          </button>
        </div>

        <textarea
          value={paste}
          onChange={(e) => setPaste(e.target.value)}
          placeholder="# FOUNDER OS PROJECT… or JSON { schema: founder-os-project/1 }"
          spellCheck={false}
        />
        <div className="form-actions" style={{ marginTop: "0.75rem" }}>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || resolving || !paste.trim()}
            onClick={onParse}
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

        {idResolution?.kind === "mismatch-existing" ? (
          <div className="error-banner" role="alert" style={{ marginTop: "0.75rem" }}>
            Project ID in the packet belongs to a different existing project (
            {idResolution.matchingId}). Not applied to{" "}
            <strong>{currentProject.name}</strong>.
            <div className="form-actions" style={{ marginTop: "0.6rem" }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={() => {
                  onClose();
                  navigate(`/projects/${idResolution.matchingId}`);
                }}
              >
                Open Matching
              </button>
              <button
                type="button"
                className="btn"
                disabled={busy || !parsed}
                onClick={() => void applyCreate()}
              >
                Import as New
              </button>
              <button type="button" className="btn" disabled={busy} onClick={onClose}>
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {idResolution?.kind === "unknown" ? (
          <div className="error-banner" role="alert" style={{ marginTop: "0.75rem" }}>
            Project ID <code>{idResolution.packetId}</code> was not found in
            Founder OS. Import as a new project, or Cancel.
            <div className="form-actions" style={{ marginTop: "0.6rem" }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy || !parsed}
                onClick={() => void applyCreate()}
              >
                Import as New
              </button>
              <button type="button" className="btn" disabled={busy} onClick={onClose}>
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {idResolution?.kind === "missing" && parsed && !confirmApplyCurrent ? (
          <div className="info-banner card" style={{ marginTop: "0.75rem" }}>
            No Project ID in packet (null). Preview apply to this project, import
            as new, or Cancel.
            <div className="form-actions" style={{ marginTop: "0.6rem" }}>
              <button
                type="button"
                className="btn btn-primary"
                disabled={busy}
                onClick={prepareApplyToCurrent}
              >
                Apply to Current
              </button>
              <button
                type="button"
                className="btn"
                disabled={busy}
                onClick={() => void applyCreate()}
              >
                Import as New
              </button>
              <button type="button" className="btn" disabled={busy} onClick={onClose}>
                Cancel
              </button>
            </div>
          </div>
        ) : null}

        {confirmApplyCurrent && parsed && diff ? (
          <div className="info-banner card" style={{ marginTop: "0.75rem" }}>
            Confirm: apply packet to <strong>{currentProject.name}</strong> (
            {currentProject.id})?
          </div>
        ) : null}

        {previewReady ? (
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
                onClick={() => void applyUpdate(confirmApplyCurrent)}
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
