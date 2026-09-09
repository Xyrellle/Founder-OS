import { useState, type FormEvent } from "react";
import type { ResumeLifecycleState } from "../lib/constants";
import type { ResumeProjectInput } from "../lib/validation";

type ResumeModalProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: ResumeProjectInput) => Promise<void>;
};

export default function ResumeModal({
  open,
  onClose,
  onSubmit,
}: ResumeModalProps) {
  const [lifecycle, setLifecycle] =
    useState<ResumeLifecycleState>("ACTIVE");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  if (!open) return null;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSubmit({ lifecycle_state: lifecycle });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Resume failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal card"
        role="dialog"
        aria-modal="true"
        aria-labelledby="resume-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="resume-modal-title">Resume project</h2>
        <p className="muted">
          Checkpoints are kept. Choose ACTIVE or PLANNING.
        </p>
        {error ? <div className="error-banner">{error}</div> : null}
        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="form-row">
            <label htmlFor="resume-lifecycle">Lifecycle</label>
            <select
              id="resume-lifecycle"
              value={lifecycle}
              onChange={(e) =>
                setLifecycle(e.target.value as ResumeLifecycleState)
              }
            >
              <option value="ACTIVE">Active</option>
              <option value="PLANNING">Planning</option>
            </select>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Resuming…" : "Resume project"}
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
