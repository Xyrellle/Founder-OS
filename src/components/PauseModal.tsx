import { useEffect, useState, type FormEvent } from "react";
import { useModalA11y } from "../lib/modalA11y";
import type { PauseProjectInput } from "../lib/validation";

type PauseModalProps = {
  open: boolean;
  onClose: () => void;
  onSubmit: (input: PauseProjectInput) => Promise<void>;
  /** Used only to derive required backend checkpoint fields safely. */
  defaults?: {
    current_state?: string;
    next_action?: string;
    blocker?: string;
  };
};

export default function PauseModal({
  open,
  onClose,
  onSubmit,
  defaults,
}: PauseModalProps) {
  const [stopNote, setStopNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const dialogRef = useModalA11y(open, onClose);

  useEffect(() => {
    if (open) {
      setStopNote("");
      setError(null);
      setSaving(false);
    }
  }, [open]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    const current = (defaults?.current_state ?? "").trim();
    const next = (defaults?.next_action ?? "").trim();
    const blocker = (defaults?.blocker ?? "").trim();
    const note = stopNote.trim();
    try {
      await onSubmit({
        summary: note || current || "Paused",
        last_verified_state: current,
        current_decision_summary: "",
        unresolved_items: blocker,
        exact_next_action: next,
        sync_next_action: false,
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
        <h2 id="pause-modal-title">PAUSE PROJECT</h2>
        <p className="muted">
          Add a short note so you remember where to continue later.
        </p>
        {error ? <div className="error-banner">{error}</div> : null}
        <form className="form-grid" onSubmit={handleSubmit}>
          <div className="form-row">
            <label htmlFor="pause-stop-note">Where did you stop?</label>
            <textarea
              id="pause-stop-note"
              value={stopNote}
              onChange={(e) => setStopNote(e.target.value)}
              placeholder="Optional"
              rows={3}
            />
          </div>
          <div className="form-actions">
            <button
              type="button"
              className="btn"
              onClick={onClose}
              disabled={saving}
            >
              Cancel
            </button>
            <button type="submit" className="btn btn-primary" disabled={saving}>
              {saving ? "Pausing…" : "Pause Project"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
