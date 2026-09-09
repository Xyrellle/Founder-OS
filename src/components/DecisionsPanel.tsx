import { useEffect, useState, type FormEvent } from "react";
import { createDecision, fetchDecisions } from "../lib/api";
import type { DecisionDTO } from "../lib/validation";

type DecisionsPanelProps = {
  projectId: string;
};

export default function DecisionsPanel({ projectId }: DecisionsPanelProps) {
  const [decisions, setDecisions] = useState<DecisionDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [decision, setDecision] = useState("");
  const [rationale, setRationale] = useState("");
  const [supersedes, setSupersedes] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    const data = await fetchDecisions(projectId);
    setDecisions(data);
  }

  useEffect(() => {
    let cancelled = false;
    fetchDecisions(projectId)
      .then((data) => {
        if (!cancelled) setDecisions(data);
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

  const current = (decisions ?? []).filter((d) => d.status === "CURRENT");

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await createDecision(projectId, {
        title,
        decision,
        rationale,
        supersedes_decision_id: supersedes || null,
      });
      setTitle("");
      setDecision("");
      setRationale("");
      setSupersedes("");
      await load();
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
        <h3>Add decision</h3>
        <div className="form-row">
          <label htmlFor="decision-title">Title</label>
          <input
            id="decision-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>
        <div className="form-row">
          <label htmlFor="decision-body">Decision</label>
          <textarea
            id="decision-body"
            value={decision}
            onChange={(e) => setDecision(e.target.value)}
            required
          />
        </div>
        <div className="form-row">
          <label htmlFor="decision-rationale">Rationale</label>
          <textarea
            id="decision-rationale"
            value={rationale}
            onChange={(e) => setRationale(e.target.value)}
          />
        </div>
        <div className="form-row">
          <label htmlFor="decision-supersedes">
            Supersede CURRENT decision (optional)
          </label>
          <select
            id="decision-supersedes"
            value={supersedes}
            onChange={(e) => setSupersedes(e.target.value)}
          >
            <option value="">— none —</option>
            {current.map((d) => (
              <option key={d.id} value={d.id}>
                {d.title}
              </option>
            ))}
          </select>
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Add decision"}
          </button>
        </div>
      </form>

      {decisions === null ? (
        <div className="loading">Loading decisions…</div>
      ) : decisions.length === 0 ? (
        <div className="empty-state">No decisions yet.</div>
      ) : (
        <ul className="item-list">
          {decisions.map((d) => (
            <li key={d.id} className="card item-card">
              <div className="item-card-head">
                <strong>{d.title}</strong>
                <span className={`badge badge-status-${d.status}`}>{d.status}</span>
              </div>
              <p className="item-body">{d.decision}</p>
              {d.rationale ? (
                <p className="muted">Rationale: {d.rationale}</p>
              ) : null}
              <p className="muted">
                Decided {new Date(d.decided_at).toLocaleString()}
                {d.supersedes_decision_id
                  ? ` · supersedes ${d.supersedes_decision_id.slice(0, 8)}…`
                  : ""}
              </p>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
