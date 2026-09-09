import { useEffect, useState, type FormEvent } from "react";
import { createDecision, fetchDecisions } from "../lib/api";
import { formatFriendlyDate } from "../lib/activityLabels";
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
  const superseded = (decisions ?? []).filter((d) => d.status === "SUPERSEDED");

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

  function renderDecision(d: DecisionDTO) {
    return (
      <li key={d.id} className="card item-card item-card-compact">
        <div className="item-card-head">
          <strong>{d.title}</strong>
          <span className={`badge badge-status-${d.status}`}>
            {d.status === "CURRENT" ? "Current" : "Superseded"}
          </span>
        </div>
        <p className="item-body">{d.decision}</p>
        {d.rationale ? (
          <p className="muted">Rationale: {d.rationale}</p>
        ) : null}
        <p className="muted">Decided {formatFriendlyDate(d.decided_at)}</p>
      </li>
    );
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
        <>
          <section aria-label="Current decisions">
            <h3 className="task-section-title">
              Current <span className="muted">({current.length})</span>
            </h3>
            {current.length === 0 ? (
              <p className="muted empty-state-compact">No current decisions.</p>
            ) : (
              <ul className="item-list">{current.map(renderDecision)}</ul>
            )}
          </section>
          {superseded.length > 0 ? (
            <section aria-label="Superseded decisions">
              <h3 className="task-section-title">
                Superseded <span className="muted">({superseded.length})</span>
              </h3>
              <ul className="item-list">{superseded.map(renderDecision)}</ul>
            </section>
          ) : null}
        </>
      )}
    </div>
  );
}
