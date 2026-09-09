import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ResumeModal from "../components/ResumeModal";
import { fetchResumeItems, resumeProject } from "../lib/api";
import type { ResumeItemDTO, ResumeProjectInput } from "../lib/validation";

function formatWhen(iso: string | null | undefined): string {
  if (!iso) return "—";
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
            Paused projects with latest checkpoint context — pick up exactly
            where you left off.
          </p>
        </div>
      </div>
      {error ? <div className="error-banner">{error}</div> : null}
      {items === null && !error ? (
        <div className="loading">Loading paused projects…</div>
      ) : null}
      {items && items.length === 0 ? (
        <div className="empty-state card">
          <p>
            Resume Center lists paused projects with their latest checkpoint so
            you can pick up exactly where you left off.
          </p>
          <p className="muted">
            Nothing is paused right now. Pause from a project detail when you
            need a clean handoff, or{" "}
            <Link to="/projects">browse projects</Link>.
          </p>
        </div>
      ) : null}
      {items && items.length > 0 ? (
        <ul className="item-list">
          {items.map(({ project, latest_checkpoint }) => (
            <li key={project.id} className="card resume-center-card">
              <div className="item-card-head">
                <div>
                  <span
                    className="status-signal status-PAUSED"
                    aria-label="Paused"
                  >
                    <span className="status-dot" aria-hidden="true" />
                    <span className="status-label">Paused</span>
                  </span>{" "}
                  <strong>{project.name}</strong>
                </div>
                <span className="muted">
                  Paused {formatWhen(project.paused_at)}
                </span>
              </div>
              {latest_checkpoint ? (
                <dl className="kv-list">
                  <div>
                    <dt>Checkpoint</dt>
                    <dd>{formatWhen(latest_checkpoint.checkpoint_at)}</dd>
                  </div>
                  <div>
                    <dt>Last verified</dt>
                    <dd>{latest_checkpoint.last_verified_state || "—"}</dd>
                  </div>
                  <div>
                    <dt>Unresolved</dt>
                    <dd>{latest_checkpoint.unresolved_items || "—"}</dd>
                  </div>
                  <div>
                    <dt>Exact next action</dt>
                    <dd>{latest_checkpoint.exact_next_action || "—"}</dd>
                  </div>
                  {latest_checkpoint.summary ? (
                    <div>
                      <dt>Summary</dt>
                      <dd>{latest_checkpoint.summary}</dd>
                    </div>
                  ) : null}
                </dl>
              ) : (
                <p className="muted">No checkpoint on record.</p>
              )}
              <div className="form-actions">
                <Link
                  to={`/projects/${encodeURIComponent(project.id)}`}
                  className="btn"
                >
                  Open detail
                </Link>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => setResumeId(project.id)}
                >
                  Resume project…
                </button>
              </div>
            </li>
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
