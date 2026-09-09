import { useState, type FormEvent } from "react";
import { useModalA11y } from "../lib/modalA11y";
import type { CheckpointDTO } from "../lib/validation";

type CloseModalProps = {
  open: boolean;
  projectName: string;
  nextAction: string;
  latestCheckpoint: CheckpointDTO | null;
  onClose: () => void;
  onConfirm: () => Promise<void>;
};

function formatWhen(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function CloseModal({
  open,
  projectName,
  nextAction,
  latestCheckpoint,
  onClose,
  onConfirm,
}: CloseModalProps) {
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dialogRef = useModalA11y(open, onClose);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onConfirm();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Close failed");
    } finally {
      setSaving(false);
    }
  }

  if (!open) return null;

  const checkpointSummary =
    latestCheckpoint?.summary?.trim() ||
    latestCheckpoint?.last_verified_state?.trim() ||
    null;

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        ref={dialogRef}
        className="modal card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="close-modal-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="close-modal-title">Close project</h2>
        <p className="muted">
          Closing marks the project CLOSED and sets closed_at. History, notes,
          decisions, and checkpoints are preserved. This is not a delete.
        </p>
        <dl className="kv-list close-confirm-summary">
          <div>
            <dt>Project</dt>
            <dd>{projectName}</dd>
          </div>
          <div>
            <dt>Next action</dt>
            <dd>{nextAction.trim() || "—"}</dd>
          </div>
          <div>
            <dt>Latest checkpoint</dt>
            <dd>
              {latestCheckpoint ? (
                <>
                  {checkpointSummary || "(no summary)"}
                  <span className="muted">
                    {" "}
                    · {formatWhen(latestCheckpoint.checkpoint_at)}
                  </span>
                </>
              ) : (
                "None yet"
              )}
            </dd>
          </div>
        </dl>
        {error ? <div className="error-banner">{error}</div> : null}
        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="form-actions">
            <button
              type="submit"
              className="btn btn-danger"
              disabled={saving}
            >
              {saving ? "Closing…" : "Confirm close"}
            </button>
            <button
              type="button"
              className="btn"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
