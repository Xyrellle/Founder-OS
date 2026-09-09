import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import ActivityFeed from "../components/ActivityFeed";
import ProjectList from "../components/ProjectList";
import { fetchDashboard } from "../lib/api";
import type { DashboardPayload } from "../lib/dashboard";
import { formatStatusLabel, statusSignalForProject } from "../lib/dashboard";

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

function SummaryCards({ counts }: { counts: DashboardPayload["counts"] }) {
  const cards: {
    key: string;
    label: string;
    value: number;
    tone?: string;
  }[] = [
    { key: "active", label: "Active", value: counts.active, tone: "tone-active" },
    {
      key: "planning",
      label: "Planning",
      value: counts.planning,
      tone: "tone-planning",
    },
    {
      key: "waiting",
      label: "Waiting",
      value: counts.waiting,
      tone: "tone-waiting",
    },
    {
      key: "attention",
      label: "Needs Attention",
      value: counts.needsAttention,
      tone: "tone-attention",
    },
    {
      key: "paused",
      label: "Paused",
      value: counts.paused,
      tone: "tone-paused",
    },
  ];

  return (
    <div className="summary-cards" role="group" aria-label="Project counts">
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

function formatWhen(iso: string | null): string {
  if (!iso) return "—";
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

function snippet(text: string, max = 140): string {
  const t = text.trim();
  if (!t) return "";
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

export default function HomePage() {
  const [dash, setDash] = useState<DashboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);
  const greeting = useMemo(() => timeGreeting(), []);
  const dateLabel = useMemo(() => formatDateLabel(), []);

  useEffect(() => {
    let cancelled = false;
    fetchDashboard({ activityLimit: 10 })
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

  return (
    <>
      <div className="page-header">
        <div>
          <p className="muted" style={{ marginBottom: "0.35rem" }}>
            {greeting}
          </p>
          <h1>Command Center</h1>
          <p className="page-subtitle">
            Attention, motion, blockers, and next actions — keep the system
            truthful.
          </p>
        </div>
        <div className="greeting-meta">
          <div className="greeting-date">{dateLabel}</div>
          <Link to="/projects/new" className="btn btn-primary">
            New Project
          </Link>
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}
      {dash === null && !error ? (
        <div className="loading">Loading command center…</div>
      ) : null}

      {dash ? (
        <div className="command-center">
          <SummaryCards counts={dash.counts} />

          <div className="cc-grid">
            <div className="cc-col cc-col-left">
              <Section
                id="cc-attention"
                title="Needs Attention"
                count={dash.needsAttention.length}
              >
                <ProjectList
                  projects={dash.needsAttention}
                  emptyMessage="Nothing needs attention."
                  compact
                />
              </Section>

              <Section
                id="cc-active"
                title="Active"
                count={dash.inMotion.length}
              >
                <p className="muted section-hint">
                  Active, Ongoing, and Experimental (excluding attention-flagged).
                </p>
                <ProjectList
                  projects={dash.inMotion}
                  emptyMessage="No active / ongoing / experimental projects."
                  compact
                />
              </Section>
            </div>

            <div className="cc-col cc-col-center">
              <Section
                id="cc-resume"
                title="Resume"
                count={dash.resumePreview.length}
                action={
                  <Link to="/resume" className="btn btn-sm">
                    Resume Center
                  </Link>
                }
              >
                {dash.resumePreview.length === 0 ? (
                  <div className="empty-state empty-state-compact">
                    No paused projects.
                  </div>
                ) : (
                  <ul className="resume-preview-list">
                    {dash.resumePreview.map((item) => {
                      const verified =
                        item.latest_checkpoint?.last_verified_state?.trim() ||
                        "";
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
                              Checkpoint {formatWhen(item.checkpoint_at)}
                            </span>
                          </div>
                          {verified ? (
                            <p className="resume-verified">
                              Last verified: {snippet(verified, 120)}
                            </p>
                          ) : null}
                          {item.checkpoint_context ? (
                            <p className="muted resume-context">
                              {snippet(item.checkpoint_context, 140)}
                            </p>
                          ) : null}
                          <div className="project-row-next">
                            <span className="muted">Next:</span>{" "}
                            {item.next_action || "—"}
                          </div>
                          <div className="resume-preview-actions">
                            <Link
                              to={`/projects/${encodeURIComponent(item.project.id)}`}
                              className="btn btn-primary btn-sm"
                            >
                              Resume
                            </Link>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Section>

              <Section
                id="cc-next-actions"
                title="Next Actions"
                count={dash.nextActions.length}
              >
                {dash.nextActions.length === 0 ? (
                  <div className="empty-state empty-state-compact">
                    No next actions on open projects.
                  </div>
                ) : (
                  <ul className="next-actions-list">
                    {dash.nextActions.map((item) => {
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
              </Section>
            </div>

            <div className="cc-col cc-col-right">
              <Section
                id="cc-activity"
                title="Recent Activity"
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
                  emptyMessage="No recent activity."
                />
              </Section>
            </div>
          </div>

          <div className="cc-secondary-strip">
            <Section
              id="cc-planning"
              title="Next / Planning"
              count={dash.planning.length}
            >
              <ProjectList
                projects={dash.planning}
                emptyMessage="No planning projects."
                compact
              />
            </Section>

            <Section
              id="cc-waiting"
              title="Waiting"
              count={dash.waiting.length}
            >
              <ProjectList
                projects={dash.waiting}
                emptyMessage="Nothing waiting."
                showBlocker
                compact
              />
            </Section>
          </div>
        </div>
      ) : null}
    </>
  );
}
