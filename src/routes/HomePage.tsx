import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import ActivityFeed from "../components/ActivityFeed";
import ProjectList from "../components/ProjectList";
import ResumeModal from "../components/ResumeModal";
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

function FirstRunHome() {
  return (
    <div className="first-run-home" aria-labelledby="first-run-title">
      <div className="first-run-card card">
        <p className="first-run-brand muted">Founder OS</p>
        <h1 id="first-run-title">Welcome to Founder OS</h1>
        <p className="first-run-lead">
          Keep each project&apos;s goal, current state, next step, tasks, and
          updates in one calm place.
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
            <strong>Set the next step</strong>
            <span className="muted">
              One concrete action so Home always knows what to do next.
            </span>
          </li>
          <li>
            <strong>Pause when you step away</strong>
            <span className="muted">
              Leave a short note so you can continue later without digging.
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

  const showFirstRun = useMemo(
    () => (dash ? isEmptyFirstRun(dash.counts) : false),
    [dash],
  );

  const activeProjects = useMemo(() => {
    if (!dash) return [];
    return dash.inMotion;
  }, [dash]);

  const plannedProjects = useMemo(() => {
    if (!dash) return [];
    const attentionIds = new Set(dash.needsAttention.map((p) => p.id));
    return dash.planning.filter((p) => !attentionIds.has(p.id));
  }, [dash]);

  const pausedProjects = useMemo(() => {
    if (!dash) return [];
    return dash.paused;
  }, [dash]);

  const blockedProjects = useMemo(() => {
    if (!dash) return [];
    const attentionIds = new Set(dash.needsAttention.map((p) => p.id));
    return dash.waiting.filter((p) => !attentionIds.has(p.id));
  }, [dash]);

  const hasYourProjects =
    activeProjects.length > 0 ||
    plannedProjects.length > 0 ||
    pausedProjects.length > 0;

  const showAttention =
    Boolean(dash) &&
    (dash!.needsAttention.length > 0 || blockedProjects.length > 0);

  return (
    <>
      {error ? <div className="error-banner">{error}</div> : null}
      {dash === null && !error ? (
        <div className="loading">Loading…</div>
      ) : null}

      {dash && showFirstRun ? <FirstRunHome /> : null}

      {dash && !showFirstRun ? (
        <>
          <div className="page-header home-header">
            <div>
              <h1 className="home-greeting">{greeting}</h1>
              <p className="page-subtitle">Your projects and what to do next.</p>
            </div>
            <div className="greeting-meta">
              <div className="greeting-date">{dateLabel}</div>
            </div>
          </div>

          <div className="command-center home-simple">
            {hasYourProjects ? (
              <Section id="cc-your-projects" title="YOUR PROJECTS">
                {activeProjects.length > 0 ? (
                  <div className="home-bucket">
                    <h3 className="home-bucket-title">Active</h3>
                    <ProjectList
                      projects={activeProjects}
                      emptyMessage=""
                      compact
                    />
                  </div>
                ) : null}
                {plannedProjects.length > 0 ? (
                  <div className="home-bucket">
                    <h3 className="home-bucket-title">Planned</h3>
                    <ProjectList
                      projects={plannedProjects}
                      emptyMessage=""
                      compact
                    />
                  </div>
                ) : null}
                {pausedProjects.length > 0 ? (
                  <div className="home-bucket">
                    <h3 className="home-bucket-title">Paused</h3>
                    <ProjectList
                      projects={pausedProjects}
                      emptyMessage=""
                      compact
                    />
                  </div>
                ) : null}
              </Section>
            ) : null}

            <Section
              id="cc-next-actions"
              title="WHAT TO DO NEXT"
              count={dash.nextActions.length || undefined}
            >
              {dash.nextActions.length === 0 ? (
                <div className="empty-state empty-state-compact">
                  No next steps yet. Open a project and set one.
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
            </Section>

            {dash.recentActivity.length > 0 ? (
              <Section id="cc-activity" title="RECENT UPDATES">
                <ActivityFeed
                  events={dash.recentActivity}
                  title=""
                  compact
                  showProject
                  emptyMessage=""
                />
              </Section>
            ) : null}

            {showAttention ? (
              <Section id="cc-attention" title="NEEDS ATTENTION">
                {dash.needsAttention.length > 0 ? (
                  <ProjectList
                    projects={dash.needsAttention}
                    emptyMessage=""
                    compact
                  />
                ) : null}
                {blockedProjects.length > 0 ? (
                  <div className="home-bucket">
                    <h3 className="home-bucket-title">Blocked</h3>
                    <ProjectList
                      projects={blockedProjects}
                      emptyMessage=""
                      showBlocker
                      compact
                    />
                  </div>
                ) : null}
              </Section>
            ) : null}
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
