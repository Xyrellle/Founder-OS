import { useEffect, useMemo, useState, type ReactNode } from "react";
import { Link } from "react-router-dom";
import ProjectCard from "../components/ProjectCard";
import SectionHeader from "../components/SectionHeader";
import {
  IconCheckCircle,
  IconClock,
  IconFolder,
  IconNotes,
  IconPlus,
} from "../components/NavIcons";
import { fetchDashboard, fetchGlobalNotes, updateProject } from "../lib/api";
import type { GlobalNoteDTO, ProjectDTO } from "../lib/validation";
import type { DashboardPayload } from "../lib/dashboard";
import {
  HOME_ACTIVITY_LIMIT,
  isEmptyFirstRun,
} from "../lib/dashboard";
import { activityLabel } from "../lib/activityLabels";
import {
  formatRelativeTime,
  formatShortDay,
} from "../lib/relativeTime";
import type { ActivityEventDTO } from "../lib/activity";
import {
  HOME_WIDGET_LABELS,
  moveHomeWidget,
  persistHomeWidgets,
  readHomeWidgets,
  type HomeWidgetConfig,
  type HomeWidgetId,
} from "../lib/homeWidgets";
import { noteAppearanceStyle, parseNoteAppearance } from "../lib/noteAppearance";
import { globalNoteCoverUrl } from "../lib/mediaUpload";
import type { CSSProperties } from "react";

function GlassSection({
  id,
  title,
  icon,
  viewAllTo,
  children,
  className = "",
}: {
  id: string;
  title: string;
  icon?: ReactNode;
  viewAllTo?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={`glass-panel home-section ${className}`.trim()}
      aria-labelledby={id}
    >
      <SectionHeader
        id={id}
        title={title}
        icon={icon}
        viewAllTo={viewAllTo}
      />
      {children}
    </section>
  );
}

function activityTone(eventType: string): string {
  if (eventType.startsWith("task.")) return "tone-task";
  if (eventType.startsWith("note.") || eventType.includes("next_action"))
    return "tone-note";
  if (eventType === "project.created") return "tone-project";
  if (eventType.includes("paused") || eventType.includes("closed"))
    return "tone-warn";
  return "tone-default";
}

function FirstRunHome() {
  return (
    <div className="first-run-home" aria-labelledby="first-run-title">
      <div className="home-hero home-hero--empty">
        <div className="home-hero-copy">
          <h1 id="first-run-title" className="home-hero-title">
            Your <span className="accent-word">projects</span>
          </h1>
          <p className="home-hero-sub">
            Turn ideas into progress. Keep moving forward.
          </p>
        </div>
        <div className="home-hero-aside">
          <Link to="/projects/new" className="btn btn-primary btn-glow home-new-project">
            <IconPlus /> New Project
          </Link>
          <div className="home-hero-motto" aria-hidden="true">
            <span className="home-hero-motto-rule" />
            <span>SMALL STEPS</span>
            <span>BIG THINGS</span>
            <span>A BETTER TOMORROW</span>
          </div>
        </div>
      </div>
      <div className="first-run-card glass-panel">
        <p className="first-run-brand muted">Founder OS</p>
        <h2>Start with one clear project</h2>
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
          <Link to="/projects/new" className="btn btn-primary btn-glow">
            <IconPlus /> Create your first project
          </Link>
          <Link to="/projects" className="btn">
            View Projects
          </Link>
        </div>
      </div>
    </div>
  );
}

function RecentUpdateRow({ event }: { event: ActivityEventDTO }) {
  const label = activityLabel(event.event_type);
  const summary = event.summary?.trim() || label;
  const projectName = event.project_name ?? "Project";
  const when = formatRelativeTime(event.created_at);

  return (
    <li className="home-update-row">
      <Link
        to={
          event.project_id
            ? `/projects/${encodeURIComponent(event.project_id)}`
            : "/projects"
        }
        className="home-update-link"
      >
        <span
          className={`home-update-icon ${activityTone(event.event_type)}`}
          aria-hidden="true"
        />
        <span className="home-update-body">
          <span className="home-update-title">{summary}</span>
          <span className="home-update-project muted">{projectName}</span>
        </span>
        <time className="home-update-when muted" dateTime={event.created_at}>
          {when}
        </time>
      </Link>
    </li>
  );
}

export default function HomePage() {
  const [dash, setDash] = useState<DashboardPayload | null>(null);
  const [recentNotes, setRecentNotes] = useState<GlobalNoteDTO[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [widgets, setWidgets] = useState<HomeWidgetConfig[]>(() =>
    typeof window === "undefined" ? [] : readHomeWidgets(),
  );
  const [customizeOpen, setCustomizeOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    Promise.all([
      fetchDashboard({ activityLimit: HOME_ACTIVITY_LIMIT }),
      fetchGlobalNotes({ limit: 6 }),
    ])
      .then(([data, notes]) => {
        if (!cancelled) {
          setDash(data);
          setRecentNotes(notes);
        }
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

  const pinnedProjects = useMemo(() => dash?.pinned ?? [], [dash]);

  function saveWidgets(next: HomeWidgetConfig[]) {
    setWidgets(next);
    persistHomeWidgets(next);
  }

  function isVisible(id: HomeWidgetId): boolean {
    return widgets.find((w) => w.id === id)?.visible !== false;
  }

  async function togglePin(p: ProjectDTO) {
    try {
      const next = await updateProject(p.id, { pinned: !p.pinned });
      setDash((prev) => {
        if (!prev) return prev;
        const map = (list: ProjectDTO[]) =>
          list.map((x) => (x.id === next.id ? next : x));
        const all = [
          ...prev.needsAttention,
          ...prev.inMotion,
          ...prev.planning,
          ...prev.waiting,
          ...prev.paused,
          ...prev.pinned,
        ];
        const byId = new Map(all.map((x) => [x.id, x.id === next.id ? next : x]));
        const projects = [...byId.values()];
        const pinned = projects.filter((x) => x.pinned && x.lifecycle_state !== "CLOSED");
        return {
          ...prev,
          needsAttention: map(prev.needsAttention),
          inMotion: map(prev.inMotion),
          planning: map(prev.planning),
          waiting: map(prev.waiting),
          paused: map(prev.paused),
          pinned,
        };
      });
    } catch {
      /* ignore */
    }
  }

  const spotlightProjects = useMemo(() => {
    if (!dash) return [];
    const attentionIds = new Set(dash.needsAttention.map((p) => p.id));
    const planned = dash.planning.filter((p) => !attentionIds.has(p.id));
    const merged = [
      ...dash.inMotion,
      ...planned,
      ...dash.needsAttention,
    ];
    const seen = new Set<string>();
    const unique = [];
    for (const p of merged) {
      if (seen.has(p.id)) continue;
      seen.add(p.id);
      unique.push(p);
    }
    return unique.slice(0, 3);
  }, [dash]);

  const pausedProjects = useMemo(() => {
    if (!dash) return [];
    return dash.paused;
  }, [dash]);

  const resumeItems = useMemo(() => {
    if (!dash || pausedProjects.length === 0) return [];
    const pausedIds = new Set(pausedProjects.map((p) => p.id));
    const fromPreview = dash.resumePreview.filter((item) =>
      pausedIds.has(item.project.id),
    );
    if (fromPreview.length > 0) return fromPreview.slice(0, 4);
    return pausedProjects.slice(0, 4).map((project) => ({
      project,
      latest_checkpoint: null,
      next_action: project.next_action,
      checkpoint_at: project.paused_at,
      checkpoint_context: "",
    }));
  }, [dash, pausedProjects]);

  const nextActions = dash?.nextActions ?? [];
  const recentActivity = dash?.recentActivity ?? [];

  const widgetBlocks: Record<HomeWidgetId, ReactNode> = {
    pinnedProjects:
      pinnedProjects.length > 0 ? (
        <GlassSection
          id="home-pinned"
          title="Pinned Projects"
          className="home-section-pinned"
        >
          <div className="project-card-grid">
            {pinnedProjects.map((proj) => (
              <ProjectCard
                key={proj.id}
                project={proj}
                onTogglePin={(p) => void togglePin(p)}
              />
            ))}
          </div>
        </GlassSection>
      ) : null,
    activeProjects:
      spotlightProjects.length > 0 ? (
        <GlassSection
          id="home-projects"
          title="Active Projects"
          icon={<IconFolder />}
          viewAllTo="/projects"
          className="home-section-projects"
        >
          <div className="project-card-grid">
            {spotlightProjects.map((proj) => (
              <ProjectCard
                key={proj.id}
                project={proj}
                onTogglePin={(p) => void togglePin(p)}
              />
            ))}
          </div>
        </GlassSection>
      ) : null,
    whatToDoNext:
      nextActions.length > 0 ? (
        <GlassSection
          id="home-next"
          title="What to Do Next"
          icon={<IconCheckCircle />}
          viewAllTo="/projects"
          className="home-section-next"
        >
          <ul className="home-next-list">
            {nextActions.slice(0, 8).map((item) => (
              <li key={item.projectId} className="home-next-row">
                <Link
                  to={`/projects/${encodeURIComponent(item.projectId)}`}
                  className="home-next-link"
                >
                  <span className="home-next-check" aria-hidden="true" />
                  <span className="home-next-body">
                    <span className="home-next-title">{item.next_action}</span>
                    <span className="home-next-project muted">
                      {item.projectName}
                    </span>
                  </span>
                  <span className="home-next-when muted">
                    {formatShortDay(item.updated_at)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </GlassSection>
      ) : null,
    resumeLater:
      resumeItems.length > 0 ? (
        <GlassSection
          id="home-resume"
          title="Resume Later"
          icon={<IconClock />}
          viewAllTo="/resume"
          className="home-section-resume"
        >
          <div className="resume-card-grid">
            {resumeItems.map((item) => (
              <ProjectCard
                key={item.project.id}
                project={item.project}
                variant="resume"
                meta={
                  item.checkpoint_at || item.project.paused_at
                    ? `Picked up ${formatRelativeTime(
                        item.checkpoint_at ||
                          item.project.paused_at ||
                          item.project.updated_at,
                      )}`
                    : undefined
                }
              />
            ))}
          </div>
        </GlassSection>
      ) : null,
    recentUpdates:
      recentActivity.length > 0 ? (
        <GlassSection
          id="home-updates"
          title="Recent Updates"
          icon={<IconClock />}
          viewAllTo="/search"
          className="home-section-updates"
        >
          <ul className="home-update-list">
            {recentActivity.map((e) => (
              <RecentUpdateRow key={e.id} event={e} />
            ))}
          </ul>
        </GlassSection>
      ) : null,
    recentNotes:
      recentNotes.length > 0 ? (
        <GlassSection
          id="home-notes"
          title="Recent Notes"
          icon={<IconNotes />}
          viewAllTo="/notes"
          className="home-section-notes"
        >
          <ul className="home-notes-list">
            {recentNotes.map((n) => {
              const appearance = parseNoteAppearance(n.appearance);
              const tones = noteAppearanceStyle(
                appearance,
                n.appearance_custom_color,
              );
              return (
                <li key={n.id}>
                  <Link
                    to="/notes"
                    className="home-note-row glass-panel accent-neon-surface"
                    style={
                      {
                        "--note-soft": tones.soft,
                        "--note-border": tones.border,
                        "--note-surface": tones.surface,
                      } as CSSProperties
                    }
                  >
                    {n.cover_object_key ? (
                      <img
                        className="home-note-thumb"
                        src={globalNoteCoverUrl(n.id, n.updated_at)}
                        alt=""
                      />
                    ) : null}
                    <span className="home-note-copy">
                      <span className="home-note-title">
                        {n.title.trim() || "(untitled)"}
                      </span>
                      <span className="home-note-body muted">
                        {n.body.slice(0, 120)}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </GlassSection>
      ) : null,
  };

  return (
    <>
      {error ? <div className="error-banner">{error}</div> : null}
      {dash === null && !error ? (
        <div className="loading">Loading…</div>
      ) : null}

      {dash && showFirstRun ? <FirstRunHome /> : null}

      {dash && !showFirstRun ? (
        <div className="home-dashboard">
          <header className="home-hero">
            <div className="home-hero-copy">
              <h1 className="home-hero-title">
                Your <span className="accent-word">projects</span>
              </h1>
              <p className="home-hero-sub">
                Turn ideas into progress. Keep moving forward.
              </p>
            </div>
            <div className="home-hero-aside">
              <button
                type="button"
                className="btn"
                onClick={() => setCustomizeOpen((v) => !v)}
              >
                Customize
              </button>
              <Link to="/projects/new" className="btn btn-primary btn-glow home-new-project">
                <IconPlus /> New Project
              </Link>
              <div className="home-hero-motto" aria-hidden="true">
                <span className="home-hero-motto-rule" />
                <span>SMALL STEPS</span>
                <span>BIG THINGS</span>
                <span>A BETTER TOMORROW</span>
              </div>
            </div>
          </header>

          {customizeOpen ? (
            <div className="home-customize glass-panel accent-neon-surface">
              <h2 className="home-customize-title">Home widgets</h2>
              <p className="muted" style={{ marginTop: 0 }}>
                Show / hide and reorder. Saved on this device. No marketplace or
                resize.
              </p>
              <ul className="home-customize-list">
                {widgets.map((w, idx) => (
                  <li key={w.id} className="home-customize-row">
                    <label className="home-customize-label">
                      <input
                        type="checkbox"
                        checked={w.visible}
                        onChange={(e) => {
                          const next = widgets.map((x) =>
                            x.id === w.id
                              ? { ...x, visible: e.target.checked }
                              : x,
                          );
                          saveWidgets(next);
                        }}
                      />
                      {HOME_WIDGET_LABELS[w.id]}
                    </label>
                    <div className="home-customize-move">
                      <button
                        type="button"
                        className="btn btn-ghost"
                        disabled={idx === 0}
                        aria-label={`Move ${HOME_WIDGET_LABELS[w.id]} up`}
                        onClick={() =>
                          saveWidgets(moveHomeWidget(widgets, w.id, -1))
                        }
                      >
                        ↑
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        disabled={idx === widgets.length - 1}
                        aria-label={`Move ${HOME_WIDGET_LABELS[w.id]} down`}
                        onClick={() =>
                          saveWidgets(moveHomeWidget(widgets, w.id, 1))
                        }
                      >
                        ↓
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          ) : null}

          {widgets.map((w) =>
            w.visible ? (
              <div key={w.id} className="home-widget-slot">
                {widgetBlocks[w.id]}
              </div>
            ) : null,
          )}

          {/* Keep split layout cue for next+updates when both visible consecutive */}
          {!isVisible("whatToDoNext") && !isVisible("recentUpdates") ? null : null}
        </div>
      ) : null}
    </>
  );
}
