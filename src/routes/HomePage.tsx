import { useEffect, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import ActivityFeed from "../components/ActivityFeed";
import ProjectList from "../components/ProjectList";
import { fetchDashboard } from "../lib/api";
import type { DashboardPayload } from "../lib/dashboard";
import { formatStatusLabel, statusSignalForProject } from "../lib/dashboard";

function SummaryCards({ counts }: { counts: DashboardPayload["counts"] }) {
  const cards: { key: string; label: string; value: number; tone?: string }[] = [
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
          <div className="summary-value">{c.value}</div>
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
}: {
  id: string;
  title: string;
  count?: number;
  children: ReactNode;
  action?: ReactNode;
}) {
  return (
    <section className="cc-section" aria-labelledby={id}>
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

export default function HomePage() {
  const [dash, setDash] = useState<DashboardPayload | null>(null);
  const [error, setError] = useState<string | null>(null);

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
          <h1>Command Center</h1>
          <p className="muted">
            Daily operational view — attention, motion, blockers, next actions.
          </p>
        </div>
        <Link to="/projects/new" className="btn btn-primary">
          New project
        </Link>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}
      {dash === null && !error ? (
        <div className="loading">Loading command center…</div>
      ) : null}

      {dash ? (
        <div className="command-center">
          <SummaryCards counts={dash.counts} />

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
                          className="next-action-status"
                          title={formatStatusLabel(signal)}
                        >
                          {signal.emoji}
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

          <Section
            id="cc-resume"
            title="Resume"
            count={dash.resumePreview.length}
            action={
              <Link to="/resume" className="btn">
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
                {dash.resumePreview.map((item) => (
                  <li key={item.project.id} className="resume-preview-card card">
                    <div className="item-card-head">
                      <Link
                        to={`/projects/${encodeURIComponent(item.project.id)}`}
                        className="project-row-title"
                      >
                        ⚪ {item.project.name}
                      </Link>
                      <span className="muted">
                        Checkpoint {formatWhen(item.checkpoint_at)}
                      </span>
                    </div>
                    {item.checkpoint_context ? (
                      <p className="muted resume-context">
                        {item.checkpoint_context.length > 140
                          ? `${item.checkpoint_context.slice(0, 140)}…`
                          : item.checkpoint_context}
                      </p>
                    ) : null}
                    <div className="project-row-next">
                      <span className="muted">Next:</span>{" "}
                      {item.next_action || "—"}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </Section>

          <Section id="cc-activity" title="Recent Activity">
            <ActivityFeed
              events={dash.recentActivity}
              title=""
              compact
              showProject
              emptyMessage="No recent activity."
            />
          </Section>
        </div>
      ) : null}
    </>
  );
}
