import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ResumeModal from "../components/ResumeModal";
import {
  formatFriendlyDate,
  formatPriorityLabel,
} from "../lib/activityLabels";
import { fetchResumeItems, resumeProject } from "../lib/api";
import type {
  CheckpointDTO,
  ResumeItemDTO,
  ResumeProjectInput,
} from "../lib/validation";

function displayOrDash(text: string | null | undefined): string {
  const t = (text ?? "").trim();
  return t || "—";
}

function checkpointTitle(cp: CheckpointDTO): string {
  const summary = cp.summary.trim();
  if (summary) {
    return summary.length > 80 ? `${summary.slice(0, 80)}…` : summary;
  }
  return "Checkpoint";
}

function ResumeCard({
  item,
  onResume,
}: {
  item: ResumeItemDTO;
  onResume: (id: string) => void;
}) {
  const { project, latest_checkpoint: cp } = item;
  const desc = project.short_description.trim();
  const pausedLabel = project.paused_at
    ? `Paused ${formatFriendlyDate(project.paused_at)}`
    : "Paused";
  const priorityLabel = formatPriorityLabel(project.priority);

  const verified =
    cp?.last_verified_state?.trim() || project.current_state.trim() || "";
  const next =
    cp?.exact_next_action?.trim() || project.next_action.trim() || "";
  const unresolved = cp?.unresolved_items?.trim() || "";
  const decisions = cp?.current_decision_summary?.trim() || "";
  // Decisions · context: prefer decision summary; fall back to checkpoint summary
  // only when it differs from the title already shown.
  const contextSummary = decisions;

  return (
    <li className="card resume-center-card">
      <div className="resume-card-identity">
        <h2 className="resume-card-name">{project.name}</h2>
        {desc ? <p className="resume-card-desc">{desc}</p> : null}
        <p className="resume-card-meta muted">
          <span>{pausedLabel}</span>
          <span aria-hidden="true"> · </span>
          <span>{priorityLabel}</span>
        </p>
      </div>

      {cp ? (
        <div className="resume-point">
          <div className="resume-point-head">
            <span className="resume-point-label">Resume point</span>
            <span className="muted resume-point-saved">
              Saved {formatFriendlyDate(cp.checkpoint_at)}
            </span>
          </div>
          <p className="resume-point-name">{checkpointTitle(cp)}</p>

          <dl className="resume-kv">
            <div className="resume-kv-row">
              <dt>Last verified</dt>
              <dd>{displayOrDash(verified)}</dd>
            </div>
            {contextSummary ? (
              <div className="resume-kv-row">
                <dt>Decisions · context</dt>
                <dd>{contextSummary}</dd>
              </div>
            ) : null}
            {unresolved ? (
              <div className="resume-kv-row resume-kv-unresolved">
                <dt>Unresolved</dt>
                <dd>{unresolved}</dd>
              </div>
            ) : null}
            <div className="resume-kv-row resume-kv-next">
              <dt>Next action</dt>
              <dd>{displayOrDash(next)}</dd>
            </div>
          </dl>
        </div>
      ) : (
        <div className="resume-point resume-point-empty">
          <div className="resume-point-head">
            <span className="resume-point-label">Resume point</span>
          </div>
          <p className="muted resume-point-missing">No checkpoint on record.</p>
          <dl className="resume-kv">
            <div className="resume-kv-row">
              <dt>Last verified</dt>
              <dd>{displayOrDash(verified)}</dd>
            </div>
            {unresolved ? (
              <div className="resume-kv-row resume-kv-unresolved">
                <dt>Unresolved</dt>
                <dd>{unresolved}</dd>
              </div>
            ) : null}
            <div className="resume-kv-row resume-kv-next">
              <dt>Next action</dt>
              <dd>{displayOrDash(next)}</dd>
            </div>
          </dl>
        </div>
      )}

      <div className="form-actions resume-card-actions">
        <button
          type="button"
          className="btn btn-primary"
          onClick={() => onResume(project.id)}
        >
          Resume
        </button>
        <Link
          to={`/projects/${encodeURIComponent(project.id)}`}
          className="btn"
        >
          Open project
        </Link>
      </div>
    </li>
  );
}

export default function ResumeCenterPage() {
  const [items, setItems] = useState<ResumeItemDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resumeId, setResumeId] = useState<string | null>(null);

  async function load() {
    setItems(await fetchResumeItems());
  }

  useEffect(() => {
    let cancelled = false;
    fetchResumeItems()
      .then((data) => {
        if (!cancelled) setItems(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      });
    return () => {
      cancelled = true;
    };
  }, []);

  async function handleResume(input: ResumeProjectInput) {
    if (!resumeId) return;
    await resumeProject(resumeId, input);
    setResumeId(null);
    await load();
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Resume Center</h1>
          <p className="page-subtitle">
            Paused projects ready to pick up exactly where you left off.
          </p>
        </div>
      </div>
      {error ? <div className="error-banner">{error}</div> : null}
      {items === null && !error ? (
        <div className="loading">Loading paused projects…</div>
      ) : null}
      {items && items.length === 0 ? (
        <div className="empty-state empty-state-compact card resume-empty">
          <h2 className="resume-empty-title">No paused projects</h2>
          <p className="resume-empty-body">
            When you pause a project, Founder OS saves a resume point so you can
            continue later without rebuilding context.
          </p>
          <p className="resume-empty-action">
            <Link to="/projects" className="btn">
              Open Projects
            </Link>
          </p>
        </div>
      ) : null}
      {items && items.length > 0 ? (
        <ul className="item-list resume-center-list">
          {items.map((item) => (
            <ResumeCard
              key={item.project.id}
              item={item}
              onResume={setResumeId}
            />
          ))}
        </ul>
      ) : null}

      <ResumeModal
        open={resumeId !== null}
        onClose={() => setResumeId(null)}
        onSubmit={handleResume}
      />
    </>
  );
}
