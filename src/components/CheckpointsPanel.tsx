import { useEffect, useState, type FormEvent } from "react";
import { createCheckpoint, fetchCheckpoints } from "../lib/api";
import { formatFriendlyDate } from "../lib/activityLabels";
import type { CheckpointDTO } from "../lib/validation";

type CheckpointsPanelProps = {
  projectId: string;
  onCreated?: () => void;
};

export default function CheckpointsPanel({
  projectId,
  onCreated,
}: CheckpointsPanelProps) {
  const [checkpoints, setCheckpoints] = useState<CheckpointDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [summary, setSummary] = useState("");
  const [lastVerified, setLastVerified] = useState("");
  const [decisionSummary, setDecisionSummary] = useState("");
  const [unresolved, setUnresolved] = useState("");
  const [exactNext, setExactNext] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setCheckpoints(await fetchCheckpoints(projectId));
  }

  useEffect(() => {
    let cancelled = false;
    fetchCheckpoints(projectId)
      .then((data) => {
        if (!cancelled) setCheckpoints(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await createCheckpoint(projectId, {
        summary,
        last_verified_state: lastVerified,
        current_decision_summary: decisionSummary,
        unresolved_items: unresolved,
        exact_next_action: exactNext,
      });
      setSummary("");
      setLastVerified("");
      setDecisionSummary("");
      setUnresolved("");
      setExactNext("");
      await load();
      onCreated?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="panel-stack">
      {error ? <div className="error-banner">{error}</div> : null}
      <form className="card form-grid" onSubmit={handleSubmit}>
        <h3>Create checkpoint</h3>
        <div className="form-row">
          <label htmlFor="cp-summary">Summary</label>
          <textarea
            id="cp-summary"
            value={summary}
            onChange={(e) => setSummary(e.target.value)}
          />
        </div>
        <div className="form-row">
          <label htmlFor="cp-verified">Last verified state</label>
          <textarea
            id="cp-verified"
            value={lastVerified}
            onChange={(e) => setLastVerified(e.target.value)}
          />
        </div>
        <div className="form-row">
          <label htmlFor="cp-decisions">Current decision summary</label>
          <textarea
            id="cp-decisions"
            value={decisionSummary}
            onChange={(e) => setDecisionSummary(e.target.value)}
          />
        </div>
        <div className="form-row">
          <label htmlFor="cp-unresolved">Unresolved items</label>
          <textarea
            id="cp-unresolved"
            value={unresolved}
            onChange={(e) => setUnresolved(e.target.value)}
          />
        </div>
        <div className="form-row">
          <label htmlFor="cp-next">Exact next action</label>
          <textarea
            id="cp-next"
            value={exactNext}
            onChange={(e) => setExactNext(e.target.value)}
          />
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Add checkpoint"}
          </button>
        </div>
      </form>

      {checkpoints === null ? (
        <div className="loading">Loading checkpoints…</div>
      ) : checkpoints.length === 0 ? (
        <div className="empty-state">No checkpoints yet.</div>
      ) : (
        <ul className="item-list">
          {checkpoints.map((cp) => (
            <li key={cp.id} className="card item-card item-card-compact checkpoint-card">
              <div className="item-card-head">
                <strong>Checkpoint · {formatFriendlyDate(cp.checkpoint_at)}</strong>
                <span className="badge">Milestone</span>
              </div>
              {cp.summary ? <p className="item-body">{cp.summary}</p> : null}
              <dl className="kv-list">
                <div>
                  <dt>Last verified</dt>
                  <dd>{cp.last_verified_state || "—"}</dd>
                </div>
                <div>
                  <dt>Decisions</dt>
                  <dd>{cp.current_decision_summary || "—"}</dd>
                </div>
                <div>
                  <dt>Unresolved</dt>
                  <dd>{cp.unresolved_items || "—"}</dd>
                </div>
                <div>
                  <dt>Exact next action</dt>
                  <dd>{cp.exact_next_action || "—"}</dd>
                </div>
              </dl>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
