import { useState, type FormEvent } from "react";
import { useModalA11y } from "../lib/modalA11y";
import type { PauseProjectInput } from "../lib/validation";

type PauseModalProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: PauseProjectInput) => Promise<void>;
  defaults?: Partial<PauseProjectInput>;
};

export default function PauseModal({
  open,
  onClose,
  onSubmit,
  defaults,
}: PauseModalProps) {
  const [summary, setSummary] = useState(defaults?.summary ?? "");
  const [lastVerified, setLastVerified] = useState(
    defaults?.last_verified_state ?? "",
  );
  const [decisionSummary, setDecisionSummary] = useState(
    defaults?.current_decision_summary ?? "",
  );
  const [unresolved, setUnresolved] = useState(
    defaults?.unresolved_items ?? "",
  );
  const [exactNext, setExactNext] = useState(
    defaults?.exact_next_action ?? "",
  );
  const [syncNext, setSyncNext] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dialogRef = useModalA11y(open, onClose);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSubmit({
        summary,
        last_verified_state: lastVerified,
        current_decision_summary: decisionSummary,
        unresolved_items: unresolved,
        exact_next_action: exactNext,
        sync_next_action: syncNext,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pause failed");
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
        aria-labelledby="pause-modal-title"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="pause-modal-title">Pause project</h2>
        <p className="muted">
          A checkpoint is required before pausing. History is kept for Resume
          Center.
        </p>
        {error ? <div className="error-banner">{error}</div> : null}
        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="form-row">
            <label htmlFor="pause-summary">Summary</label>
            <textarea
              id="pause-summary"
              value={summary}
              onChange={(e) => setSummary(e.target.value)}
              required
            />
          </div>
          <div className="form-row">
            <label htmlFor="pause-verified">Last verified state</label>
            <textarea
              id="pause-verified"
              value={lastVerified}
              onChange={(e) => setLastVerified(e.target.value)}
            />
          </div>
          <div className="form-row">
            <label htmlFor="pause-decisions">Current decision summary</label>
            <textarea
              id="pause-decisions"
              value={decisionSummary}
              onChange={(e) => setDecisionSummary(e.target.value)}
            />
          </div>
          <div className="form-row">
            <label htmlFor="pause-unresolved">Unresolved items</label>
            <textarea
              id="pause-unresolved"
              value={unresolved}
              onChange={(e) => setUnresolved(e.target.value)}
            />
          </div>
          <div className="form-row">
            <label htmlFor="pause-next">Exact next action</label>
            <textarea
              id="pause-next"
              value={exactNext}
              onChange={(e) => setExactNext(e.target.value)}
              required
            />
          </div>
          <div className="checkbox-row">
            <input
              id="pause-sync"
              type="checkbox"
              checked={syncNext}
              onChange={(e) => setSyncNext(e.target.checked)}
            />
            <label htmlFor="pause-sync">
              Sync project next_action from exact next action
            </label>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Pausing…" : "Create checkpoint & pause"}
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
