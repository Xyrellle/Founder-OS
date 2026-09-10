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

export default function CloseModal({
  open,
  projectName,
  nextAction,
  latestCheckpoint: _latestCheckpoint,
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
        <h2 id="close-modal-title">Finish project</h2>
        <p className="muted">
          Mark this project finished. Your notes, tasks, and history stay
          preserved — this is not a delete.
        </p>
        <dl className="kv-list close-confirm-summary">
          <div>
            <dt>Project</dt>
            <dd>{projectName}</dd>
          </div>
          <div>
            <dt>Next step</dt>
            <dd>{nextAction.trim() || "—"}</dd>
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
              {saving ? "Finishing…" : "Finish project"}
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
