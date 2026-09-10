import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import ActivityFeed from "../components/ActivityFeed";
import ProjectList from "../components/ProjectList";
import ResumeModal from "../components/ResumeModal";
import { formatFriendlyDate } from "../lib/activityLabels";
import { fetchDashboard, resumeProject } from "../lib/api";
import type { DashboardPayload } from "../lib/dashboard";
import {
  HOME_ACTIVITY_LIMIT,
  formatStatusLabel,
  isEmptyFirstRun,
  statusSignalForProject,
} from "../lib/dashboard";
import type { ResumeProjectInput } from "../lib/validation";

function timeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

function formatDateLabel(d = new Date()): string {
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function SummaryCards({
  counts,
  openTaskCount,
}: {
  counts: DashboardPayload["counts"];
  openTaskCount: number;
}) {
  const cards: {
    key: string;
    label: string;
    value: number;
    tone?: string;
  }[] = [
    { key: "active", label: "Active Projects", value: counts.active, tone: "tone-active" },
    { key: "paused", label: "Paused", value: counts.paused, tone: "tone-paused" },
    {
      key: "open-tasks",
      label: "Open Tasks",
      value: openTaskCount,
      tone: "tone-tasks",
    },
    {
      key: "attention",
      label: "Needs Attention",
      value: counts.needsAttention,
      tone: "tone-attention",
    },
    {
      key: "waiting",
      label: "Waiting",
      value: counts.waiting,
      tone: "tone-waiting",
    },
  ];

  return (
    <div className="summary-cards" role="group" aria-label="Operational counts">
      {cards.map((c) => (
        <div key={c.key} className={`summary-card ${c.tone ?? ""}`}>
          <div className="summary-card-top">
            <div className="summary-value">{c.value}</div>
            <span className="summary-signal" aria-hidden="true" />
          </div>
          <div className="summary-label">{c.label}</div>
        </div>
      ))}
    </div>
  );
}

function Section({
  id,
  title,
  count,
  children,
  action,
  className = "",
}: {
  id: string;
  title: string;
  count?: number;
  children: ReactNode;
  action?: ReactNode;
  className?: string;
}) {
  return (
    <section className={`cc-section ${className}`.trim()} aria-labelledby={id}>
      <div className="cc-section-head">
        <h2 id={id}>
          {title}
          {count != null ? (
            <span className="cc-count muted"> ({count})</span>
          ) : null}
        </h2>
        {action}
      </div>
      {children}
    </section>
  );
}

function snippet(text: string, max = 140): string {
  const t = text.trim();
  if (!t) return "";
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

function FirstRunHome() {
  return (
    <div className="first-run-home" aria-labelledby="first-run-title">
      <div className="first-run-card card">
        <p className="first-run-brand muted">Founder OS</p>
        <h1 id="first-run-title">Welcome to Founder OS</h1>
        <p className="first-run-lead">
          A calm place to keep each project&apos;s current state, next action,
          notes, and decisions — and to pause with a clear resume point when you
          step away.
        </p>

        <ol className="first-run-steps">
          <li>
            <strong>Create a project</strong>
            <span className="muted">
              Name what you&apos;re working on and what you&apos;re trying to
              achieve.
            </span>
          </li>
          <li>
            <strong>Set the next action</strong>
            <span className="muted">
              One concrete step so Home always knows what to do next.
            </span>
          </li>
          <li>
            <strong>Pause and resume</strong>
            <span className="muted">
              Checkpoint context when you stop, then pick up exactly where you
              left off.
            </span>
          </li>
        </ol>

        <div className="first-run-actions form-actions">
          <Link to="/projects/new" className="btn btn-primary">
            Create your first project
          </Link>
          <Link to="/projects" className="btn">
            View Projects
          </Link>
        </div>
      </div>
    </div>
  );
}

export default function HomePage() {
  const [dash, setDash] = useState<DashboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [resumeId, setResumeId] = useState<string | null>(null);
  const greeting = useMemo(() => timeGreeting(), []);
  const dateLabel = useMemo(() => formatDateLabel(), []);

  async function reloadDashboard() {
    const data = await fetchDashboard({ activityLimit: HOME_ACTIVITY_LIMIT });
    setDash(data);
  }

  async function handleResume(input: ResumeProjectInput) {
    if (!resumeId) return;
    await resumeProject(resumeId, input);
    setResumeId(null);
    await reloadDashboard();
  }

  useEffect(() => {
    let cancelled = false;
    fetchDashboard({ activityLimit: HOME_ACTIVITY_LIMIT })
      .then((data) => {
        if (!cancelled) setDash(data);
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

  const waitingPaused = useMemo(() => {
    if (!dash) return [];
    const attentionIds = new Set(dash.needsAttention.map((p) => p.id));
    const waiting = dash.waiting.filter((p) => !attentionIds.has(p.id));
    const paused = dash.paused.filter((p) => !attentionIds.has(p.id));
    return [...waiting, ...paused];
  }, [dash]);

  const showFirstRun = useMemo(
    () => (dash ? isEmptyFirstRun(dash.counts) : false),
    [dash],
  );

  return (
    <>
      {error ? <div className="error-banner">{error}</div> : null}
      {dash === null && !error ? (
        <div className="loading">Loading dashboard…</div>
      ) : null}

      {dash && showFirstRun ? <FirstRunHome /> : null}

      {dash && !showFirstRun ? (
        <>
          <div className="page-header home-header">
            <div>
              <h1 className="home-greeting">{greeting}</h1>
              <p className="page-subtitle">
                Attention, next actions, and resume — keep motion truthful.
              </p>
            </div>
            <div className="greeting-meta">
              <div className="greeting-date">{dateLabel}</div>
            </div>
          </div>

          <div className="command-center">
            <SummaryCards
              counts={dash.counts}
              openTaskCount={dash.openTaskCount}
            />

            <div className="cc-grid">
              <div className="cc-col cc-col-left">
                <Section
                  id="cc-active"
                  title="Active Projects"
                  count={dash.inMotion.length}
                  className="cc-section-active"
                >
                  <ProjectList
                    projects={dash.inMotion}
                    emptyMessage="No active projects right now. Open Projects to plan the next one, or resume a paused project."
                    compact
                  />
                </Section>

                <Section
                  id="cc-waiting-paused"
                  title="Blocked / Paused"
                  count={waitingPaused.length}
                  className="cc-section-waiting"
                >
                  <ProjectList
                    projects={waitingPaused}
                    emptyMessage="Nothing waiting or paused."
                    showBlocker
                    compact
                  />
                </Section>
              </div>

              <div className="cc-col cc-col-center">
                <Section
                  id="cc-resume"
                  title="Resume"
                  count={dash.resumePreview.length}
                  className="cc-section-resume"
                  action={
                    <Link to="/resume" className="btn btn-sm">
                      Open
                    </Link>
                  }
                >
                  {dash.resumePreview.length === 0 ? (
                    <div className="empty-state empty-state-compact">
                      No paused projects to resume. Pause from a project detail
                      when you need a clean handoff.
                    </div>
                  ) : (
                    <ul className="resume-preview-list">
                      {dash.resumePreview.map((item) => {
                        const verified =
                          item.latest_checkpoint?.last_verified_state?.trim() ||
                          "";
                        const savedAt =
                          item.checkpoint_at ?? item.project.paused_at;
                        return (
                          <li
                            key={item.project.id}
                            className="resume-preview-card"
                          >
                            <div className="item-card-head">
                              <Link
                                to={`/projects/${encodeURIComponent(item.project.id)}`}
                                className="project-row-title"
                              >
                                {item.project.name}
                              </Link>
                              <span className="muted">
                                {savedAt
                                  ? `Saved ${formatFriendlyDate(savedAt)}`
                                  : "—"}
                              </span>
                            </div>
                            <div className="resume-preview-verified">
                              <span className="muted">Last verified</span>
                              <span>
                                {verified
                                  ? snippet(verified, 100)
                                  : item.checkpoint_context
                                    ? snippet(item.checkpoint_context, 100)
                                    : "—"}
                              </span>
                            </div>
                            <div className="project-row-next resume-preview-next">
                              <span className="muted">Next action</span>{" "}
                              <span>{item.next_action || "—"}</span>
                            </div>
                            <div className="resume-preview-actions">
                              <button
                                type="button"
                                className="btn btn-primary btn-sm"
                                onClick={() => setResumeId(item.project.id)}
                              >
                                Resume
                              </button>
                            </div>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Section>

                <Section
                  id="cc-activity"
                  title="Recent Activity"
                  className="cc-section-activity"
                  action={
                    <Link to="/search" className="quiet-link">
                      Search →
                    </Link>
                  }
                >
                  <ActivityFeed
                    events={dash.recentActivity}
                    title=""
                    compact
                    showProject
                    emptyMessage="No recent activity yet. It appears as you create and update projects."
                  />
                </Section>
              </div>

              <div className="cc-col cc-col-right">
                <Section
                  id="cc-next-actions"
                  title="What to do next"
                  count={dash.nextActions.length}
                  className="cc-section-next"
                >
                  {dash.nextActions.length === 0 ? (
                    <div className="empty-state empty-state-compact">
                      No next actions on open projects. Set one on a project to
                      surface it here.
                    </div>
                  ) : (
                    <ul className="next-actions-list">
                      {dash.nextActions.slice(0, 8).map((item) => {
                        const signal = statusSignalForProject({
                          needs_attention: item.needs_attention,
                          lifecycle_state: item.lifecycle_state,
                        });
                        return (
                          <li key={item.projectId} className="next-action-item">
                            <Link
                              to={`/projects/${encodeURIComponent(item.projectId)}`}
                              className="next-action-link"
                            >
                              <span
                                className={`next-action-status status-signal status-${signal.key}`}
                                title={formatStatusLabel(signal)}
                              >
                                <span className="status-dot" aria-hidden="true" />
                                <span className="status-label sr-only">
                                  {signal.label}
                                </span>
                              </span>
                              <span className="next-action-project">
                                {item.projectName}
                              </span>
                              <span className="next-action-text">
                                {item.next_action}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}

                  {dash.recentOpenTasks.length > 0 ? (
                    <div className="open-tasks-strip">
                      <div className="open-tasks-strip-head">
                        <span className="muted">Open tasks</span>
                        <Link to="/tasks" className="quiet-link">
                          All →
                        </Link>
                      </div>
                      <ul className="open-tasks-mini">
                        {dash.recentOpenTasks.slice(0, 5).map((t) => (
                          <li key={t.id}>
                            <Link
                              to={`/projects/${encodeURIComponent(t.project_id)}?tab=Tasks`}
                              className="open-task-mini-link"
                            >
                              <span className="open-task-title">{t.title}</span>
                              <span className="muted open-task-project">
                                {t.project_name}
                              </span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ) : null}
                </Section>

                <Section
                  id="cc-attention"
                  title="Needs Attention"
                  count={dash.needsAttention.length}
                  className="cc-section-attention cc-attention-compact"
                >
                  <ProjectList
                    projects={dash.needsAttention}
                    emptyMessage="Nothing needs attention."
                    compact
                  />
                </Section>
              </div>
            </div>
          </div>
        </>
      ) : null}

      <ResumeModal
        open={resumeId !== null}
        onClose={() => setResumeId(null)}
        onSubmit={handleResume}
      />
    </>
  );
}
