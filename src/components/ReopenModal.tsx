import { useState, type FormEvent } from "react";
import type { ResumeLifecycleState } from "../lib/constants";
import { useModalA11y } from "../lib/modalA11y";
import type { ReopenProjectInput } from "../lib/validation";

type ReopenModalProps = {
  open: boolean;
  projectName: string;
  onClose: () => void;
  onSubmit: (input: ReopenProjectInput) => Promise<void>;
};

export default function ReopenModal({
  open,
  projectName,
  onClose,
  onSubmit,
}: ReopenModalProps) {
  const [lifecycle, setLifecycle] =
    useState<ResumeLifecycleState>("PLANNING");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dialogRef = useModalA11y(open, onClose);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSubmit({ lifecycle_state: lifecycle });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Reopen failed");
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
        aria-labelledby="reopen-modal-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="reopen-modal-title">Reopen project</h2>
        <p className="muted">
          Reopen “{projectName}” into PLANNING or ACTIVE. closed_at is cleared;
          full history is kept.
        </p>
        {error ? <div className="error-banner">{error}</div> : null}
        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="form-row">
            <label htmlFor="reopen-lifecycle">Resume as</label>
            <select
              id="reopen-lifecycle"
              value={lifecycle}
              onChange={(e) =>
                setLifecycle(e.target.value as ResumeLifecycleState)
              }
            >
              <option value="PLANNING">Planning</option>
              <option value="ACTIVE">Active</option>
            </select>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Reopening…" : "Reopen project"}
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
