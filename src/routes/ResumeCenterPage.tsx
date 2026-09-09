import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ResumeModal from "../components/ResumeModal";
import { fetchResumeItems, resumeProject } from "../lib/api";
import type { ResumeItemDTO, ResumeProjectInput } from "../lib/validation";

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
          <p className="muted">
            Paused projects with latest checkpoint context.
          </p>
        </div>
      </div>
      {error ? <div className="error-banner">{error}</div> : null}
      {items === null && !error ? (
        <div className="loading">Loading paused projects…</div>
      ) : null}
      {items && items.length === 0 ? (
        <div className="empty-state">No paused projects.</div>
      ) : null}
      {items && items.length > 0 ? (
        <ul className="item-list">
          {items.map(({ project, latest_checkpoint }) => (
            <li key={project.id} className="card item-card">
              <div className="item-card-head">
                <strong>{project.name}</strong>
                <span className="muted">
                  Paused{" "}
                  {project.paused_at
                    ? new Date(project.paused_at).toLocaleString()
                    : "—"}
                </span>
              </div>
              {latest_checkpoint ? (
                <dl className="kv-list">
                  <div>
                    <dt>Checkpoint</dt>
                    <dd>
                      {new Date(
                        latest_checkpoint.checkpoint_at,
                      ).toLocaleString()}
                    </dd>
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
