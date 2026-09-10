import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import CheckpointsPanel from "../components/CheckpointsPanel";
import CloseModal from "../components/CloseModal";
import DecisionsPanel from "../components/DecisionsPanel";
import LinksPanel from "../components/LinksPanel";
import NotesPanel from "../components/NotesPanel";
import PauseModal from "../components/PauseModal";
import ProjectForm, { type ProjectFormValues } from "../components/ProjectForm";
import ProjectUpdatesPanel from "../components/ProjectUpdatesPanel";
import ReopenModal from "../components/ReopenModal";
import ResumeModal from "../components/ResumeModal";
import TasksPanel from "../components/TasksPanel";
import IconActionButton from "../components/IconActionButton";
import {
  IconArrowLeft,
  IconCheckCircle,
  IconDownload,
  IconMore,
  IconPause,
  IconPencil,
  IconPlay,
  IconReopen,
} from "../components/ProjectActionIcons";
import {
  closeProject,
  downloadProjectMarkdown,
  fetchActivity,
  fetchCheckpoints,
  pauseProject,
  fetchProject,
  reopenProject,
  resumeProject,
  updateProject,
} from "../lib/api";
import type { ActivityEventDTO } from "../lib/activity";
import {
  formatCreatedLabel,
  formatFriendlyDate,
  formatPriorityLabel,
  formatUpdatedLabel,
} from "../lib/activityLabels";
import {
  formatStatusLabel,
  statusSignalForProject,
} from "../lib/dashboard";
import { hasRecentCheckpoint } from "../lib/projectLibrary";
import type {
  CheckpointDTO,
  PauseProjectInput,
  ProjectDTO,
  ReopenProjectInput,
  ResumeProjectInput,
} from "../lib/validation";

const TABS = [
  "Overview",
  "Updates",
  "Tasks",
  "Notes",
  "Decisions",
  "Checkpoints",
  "Links",
] as const;

/** Bounded timeline for Updates tab (project-scoped activity). */
const UPDATES_ACTIVITY_LIMIT = 80;

type Tab = (typeof TABS)[number];

function tabFromParam(raw: string | null): Tab {
  if (raw && (TABS as readonly string[]).includes(raw)) {
    return raw as Tab;
  }
  return "Overview";
}

function displayOrDash(text: string): string {
  const t = text.trim();
  return t || "—";
}

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [project, setProject] = useState<ProjectDTO | null>(null);
  const [activity, setActivity] = useState<ActivityEventDTO[]>([]);
  const [latestCheckpoint, setLatestCheckpoint] = useState<CheckpointDTO | null>(
    null,
  );
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(() => tabFromParam(searchParams.get("tab")));
  const [editing, setEditing] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [postCloseBanner, setPostCloseBanner] = useState(false);

  useEffect(() => {
    setTab(tabFromParam(searchParams.get("tab")));
  }, [searchParams]);

  useEffect(() => {
    if (!id) {
      setProject(null);
      setError("Missing project id");
      return;
    }
    let cancelled = false;
    setError(null);
    setProject(null);
    setActivity([]);
    setLatestCheckpoint(null);
    setEditing(false);
    setShowDetails(false);

    fetchProject(id)
      .then(async (data) => {
        if (cancelled) return;
        setProject(data);
        const [activityResult, checkpointResult] = await Promise.allSettled([
          fetchActivity({ projectId: id, limit: UPDATES_ACTIVITY_LIMIT }),
          fetchCheckpoints(id),
        ]);
        if (cancelled) return;
        if (activityResult.status === "fulfilled") {
          setActivity(activityResult.value);
        }
        if (checkpointResult.status === "fulfilled") {
          setLatestCheckpoint(checkpointResult.value[0] ?? null);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setProject(null);
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function refreshActivity() {
    if (!id) return;
    try {
      const events = await fetchActivity({
        projectId: id,
        limit: UPDATES_ACTIVITY_LIMIT,
      });
      setActivity(events);
    } catch {
      /* non-fatal */
    }
  }

  async function refreshCheckpoints() {
    if (!id) return;
    try {
      const checkpoints = await fetchCheckpoints(id);
      setLatestCheckpoint(checkpoints[0] ?? null);
    } catch {
      /* non-fatal */
    }
  }

  async function handleSubmit(values: ProjectFormValues) {
    if (!id) return;
    if (values.lifecycle_state === "PAUSED") {
      setPauseOpen(true);
      return;
    }
    if (values.lifecycle_state === "CLOSED") {
      setCloseOpen(true);
      return;
    }
    const updated = await updateProject(id, {
      ...values,
      category: values.category || null,
    });
    setProject(updated);
    setSavedAt(new Date().toLocaleTimeString());
    setEditing(false);
    void refreshActivity();
  }

  async function handlePause(input: PauseProjectInput) {
    if (!id) return;
    const result = await pauseProject(id, input);
    setProject(result.project);
    setPauseOpen(false);
    setSavedAt(new Date().toLocaleTimeString());
    setTab("Checkpoints");
    setLatestCheckpoint(result.checkpoint);
    void refreshActivity();
  }

  async function handleResume(input: ResumeProjectInput) {
    if (!id) return;
    const updated = await resumeProject(id, input);
    setProject(updated);
    setResumeOpen(false);
    setSavedAt(new Date().toLocaleTimeString());
    void refreshActivity();
  }

  async function handleClose() {
    if (!id) return;
    const updated = await closeProject(id);
    setProject(updated);
    setCloseOpen(false);
    setPostCloseBanner(true);
    setSavedAt(new Date().toLocaleTimeString());
    void refreshActivity();
  }

  async function handleReopen(input: ReopenProjectInput) {
    if (!id) return;
    const updated = await reopenProject(id, input);
    setProject(updated);
    setReopenOpen(false);
    setPostCloseBanner(false);
    setSavedAt(new Date().toLocaleTimeString());
    void refreshActivity();
  }

  async function handleMarkdownExport() {
    if (!id || !project) return;
    setExportBusy(true);
    try {
      await downloadProjectMarkdown(id, project.name);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Export failed");
    } finally {
      setExportBusy(false);
    }
  }

  if (error && !project) {
    return (
      <div className="page-header">
        <div>
          <h1>Project unavailable</h1>
          <p className="page-subtitle">
            This project could not be loaded. It may have been removed or the id
            is invalid.
          </p>
        </div>
        <div className="form-actions">
          <Link to="/projects" className="btn btn-primary">
            Back to Projects
          </Link>
          <Link to="/" className="btn">
            Home
          </Link>
        </div>
        <div className="error-banner" role="alert" style={{ marginTop: "1rem" }}>
          {error}
        </div>
      </div>
    );
  }

  if (!project) {
    return <div className="loading">Loading project…</div>;
  }

  const isPaused = project.lifecycle_state === "PAUSED";
  const isClosed = project.lifecycle_state === "CLOSED";
  const isOperational = !isPaused && !isClosed;
  const suggestFinalCheckpoint =
    isClosed && !hasRecentCheckpoint(latestCheckpoint?.checkpoint_at);
  const signal = statusSignalForProject(project);
  const statusText = formatStatusLabel(signal);
  return (
    <>
      <div className="page-header project-page-header">
        <div className="project-page-header-main">
          <h1>{project.name}</h1>
          {project.short_description.trim() ? (
            <p className="page-subtitle project-short-desc">
              {project.short_description.trim()}
            </p>
          ) : (
            <p className="page-subtitle muted">No short description</p>
          )}
          <div className="project-header-badges" aria-label="Project status">
            <span
              className={`status-signal status-${signal.key}`}
              title={statusText}
              aria-label={statusText}
            >
              <span className="status-dot" aria-hidden="true" />
              <span className="status-emoji" aria-hidden="true">
                {signal.emoji}
              </span>
              <span className="status-label">{signal.label}</span>
            </span>
            <span className="project-priority-label">
              {formatPriorityLabel(project.priority)}
            </span>
          </div>
          <p className="project-header-meta muted">
            {formatUpdatedLabel(project.updated_at)}
            {savedAt ? ` · Saved ${savedAt}` : null}
            {isPaused && project.paused_at
              ? ` · Paused ${formatFriendlyDate(project.paused_at)}`
              : null}
            {isPaused && latestCheckpoint
              ? ` · Resume point saved ${formatFriendlyDate(latestCheckpoint.checkpoint_at)}`
              : isPaused
                ? " · Resume point saved"
                : null}
            {isClosed && project.closed_at
              ? ` · Finished ${formatFriendlyDate(project.closed_at)}`
              : null}
          </p>
        </div>
        <div className="form-actions project-lifecycle-actions">
          <div className="project-actions-primary">
            {!editing ? (
              <IconActionButton
                label="Edit project"
                variant="primary"
                icon={<IconPencil />}
                onClick={() => {
                  setEditing(true);
                  setTab("Overview");
                }}
              />
            ) : null}
            {isOperational ? (
              <>
                <IconActionButton
                  label="Pause project"
                  icon={<IconPause />}
                  onClick={() => setPauseOpen(true)}
                />
                <IconActionButton
                  label="Finish project"
                  variant="danger"
                  icon={<IconCheckCircle />}
                  onClick={() => setCloseOpen(true)}
                />
              </>
            ) : null}
            {isPaused ? (
              <>
                <IconActionButton
                  label="Resume project"
                  variant="resume"
                  icon={<IconPlay />}
                  onClick={() => setResumeOpen(true)}
                />
                <IconActionButton
                  label="Finish project"
                  variant="danger"
                  icon={<IconCheckCircle />}
                  onClick={() => setCloseOpen(true)}
                />
              </>
            ) : null}
            {isClosed ? (
              <IconActionButton
                label="Reopen project"
                icon={<IconReopen />}
                onClick={() => setReopenOpen(true)}
              />
            ) : null}
          </div>
          <div className="project-actions-secondary">
            <IconActionButton
              label="Export as Markdown"
              icon={<IconDownload />}
              disabled={exportBusy}
              onClick={() => void handleMarkdownExport()}
            />
            <IconActionButton
              label="Back to Projects"
              icon={<IconArrowLeft />}
              onClick={() => navigate("/projects")}
            />
          </div>
          <details className="mobile-more project-actions-more">
            <summary
              className="icon-action project-actions-more-summary"
              aria-label="More actions"
              title="More actions"
              data-tooltip="More actions"
            >
              <span className="icon-action-glyph" aria-hidden="true">
                <IconMore />
              </span>
              <span className="icon-action-tooltip" role="tooltip" aria-hidden="true">
                More actions
              </span>
            </summary>
            <div className="mobile-more-menu">
              <button
                type="button"
                className="btn"
                disabled={exportBusy}
                onClick={() => void handleMarkdownExport()}
              >
                {exportBusy ? "Exporting…" : "Export as Markdown"}
              </button>
              <button
                type="button"
                className="btn"
                onClick={() => navigate("/projects")}
              >
                Back to Projects
              </button>
            </div>
          </details>
        </div>
      </div>

      <details
        className="project-more-details"
        open={showDetails}
        onToggle={(e) => setShowDetails((e.target as HTMLDetailsElement).open)}
      >
        <summary>More details</summary>
        <p className="muted" style={{ marginBottom: 0 }}>
          ID <code>{project.id}</code>
          {project.category && project.category !== "__archive" ? (
            <> · Category {project.category}</>
          ) : null}
        </p>
      </details>

      {error ? <div className="error-banner">{error}</div> : null}

      {isPaused ? (
        <div className="info-banner card paused-resume-banner" role="status">
          <div className="paused-resume-banner-main">
            <strong>Paused</strong>
            <span className="muted">
              {latestCheckpoint
                ? `Resume point saved ${formatFriendlyDate(latestCheckpoint.checkpoint_at)}`
                : project.paused_at
                  ? `Paused ${formatFriendlyDate(project.paused_at)} — no checkpoint on record`
                  : "Resume point saved"}
            </span>
          </div>
          <div className="form-actions paused-resume-banner-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setResumeOpen(true)}
            >
              Resume project
            </button>
            {latestCheckpoint ? (
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setTab("Checkpoints")}
              >
                View latest checkpoint
              </button>
            ) : null}
          </div>
        </div>
      ) : null}

      {postCloseBanner && isClosed ? (
        <div className="info-banner card" role="status">
          <strong>Project finished.</strong> Entities are preserved.
          <div className="form-actions" style={{ marginTop: "0.75rem" }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={exportBusy}
              onClick={() => void handleMarkdownExport()}
            >
              {exportBusy ? "Exporting…" : "Export Markdown"}
            </button>
            {suggestFinalCheckpoint ? (
              <button
                type="button"
                className="btn"
                onClick={() => {
                  setTab("Checkpoints");
                  setPostCloseBanner(false);
                }}
              >
                Create Final Checkpoint
              </button>
            ) : null}
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setPostCloseBanner(false)}
            >
              Dismiss
            </button>
          </div>
          {suggestFinalCheckpoint ? (
            <p className="muted" style={{ marginBottom: 0, marginTop: "0.5rem" }}>
              No recent checkpoint on file — consider writing a final checkpoint
              before you archive context elsewhere.
            </p>
          ) : null}
        </div>
      ) : null}

      <div className="project-top-summary card" aria-label="Project summary">
        <dl className="project-summary-grid">
          <div>
            <dt>Goal</dt>
            <dd>{displayOrDash(project.objective)}</dd>
          </div>
          <div>
            <dt>Where now</dt>
            <dd>{displayOrDash(project.current_state)}</dd>
          </div>
          <div>
            <dt>What next</dt>
            <dd>{displayOrDash(project.next_action)}</dd>
          </div>
          {project.blocker.trim() ? (
            <div>
              <dt>Blocker</dt>
              <dd>{project.blocker.trim()}</dd>
            </div>
          ) : null}
        </dl>
      </div>

      <div className="tabs tabs-scroll" role="tablist" aria-label="Project sections">
        {TABS.map((t) => (
          <button
            key={t}
            type="button"
            role="tab"
            aria-selected={tab === t}
            className={`tab${tab === t ? " active" : ""}`}
            onClick={() => setTab(t)}
          >
            {t}
          </button>
        ))}
      </div>

      <div className="tab-panel" role="tabpanel">
        {tab === "Overview" ? (
          editing ? (
            <div className="project-edit-panel">
              <div className="project-edit-panel-head">
                <h2 className="sr-only">Edit project</h2>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setEditing(false)}
                >
                  Cancel edit
                </button>
              </div>
              <ProjectForm
                key={project.updated_at}
                initial={project}
                submitLabel="Save changes"
                onSubmit={handleSubmit}
                onCancel={() => setEditing(false)}
                excludeLifecycle={["PAUSED", "CLOSED"]}
                lifecycleLocked={isClosed}
                onPauseIntent={
                  isOperational ? () => setPauseOpen(true) : undefined
                }
              />
            </div>
          ) : (
            <div className="project-overview-read panel-stack">
              <section className="card overview-read-card">
                <div className="overview-read-head">
                  <h2>Overview</h2>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => setEditing(true)}
                  >
                    Edit project
                  </button>
                </div>
                <dl className="overview-read-grid">
                  {project.short_description.trim() ? (
                    <div>
                      <dt>Short description</dt>
                      <dd>{project.short_description.trim()}</dd>
                    </div>
                  ) : null}
                  {project.blocker.trim() ? (
                    <div>
                      <dt>Blocker</dt>
                      <dd>{project.blocker.trim()}</dd>
                    </div>
                  ) : null}
                  {project.category && project.category !== "__archive" ? (
                    <div>
                      <dt>Category</dt>
                      <dd>{project.category}</dd>
                    </div>
                  ) : null}
                  <div>
                    <dt>Priority</dt>
                    <dd>{formatPriorityLabel(project.priority)}</dd>
                  </div>
                </dl>
                <p className="muted overview-read-foot">
                  {formatCreatedLabel(project.created_at)}
                  {" · "}
                  {formatUpdatedLabel(project.updated_at)}
                  {isPaused && project.paused_at
                    ? ` · Paused ${formatFriendlyDate(project.paused_at)}`
                    : null}
                  {isClosed && project.closed_at
                    ? ` · Finished ${formatFriendlyDate(project.closed_at)}`
                    : null}
                </p>
              </section>
            </div>
          )
        ) : null}
        {tab === "Updates" ? <ProjectUpdatesPanel events={activity} /> : null}
        {tab === "Tasks" ? (
          <TasksPanel
            projectId={project.id}
            onProjectUpdated={(p) => {
              setProject(p);
              void refreshActivity();
            }}
          />
        ) : null}
        {tab === "Notes" ? <NotesPanel projectId={project.id} /> : null}
        {tab === "Decisions" ? <DecisionsPanel projectId={project.id} /> : null}
        {tab === "Checkpoints" ? (
          <CheckpointsPanel
            projectId={project.id}
            onCreated={() => {
              void refreshCheckpoints();
              void refreshActivity();
            }}
          />
        ) : null}
        {tab === "Links" ? <LinksPanel projectId={project.id} /> : null}
      </div>

      <PauseModal
        open={pauseOpen}
        onClose={() => setPauseOpen(false)}
        onSubmit={handlePause}
        defaults={{
          last_verified_state: project.current_state,
          exact_next_action: project.next_action,
          unresolved_items: project.blocker,
        }}
      />
      <ResumeModal
        open={resumeOpen}
        onClose={() => setResumeOpen(false)}
        onSubmit={handleResume}
      />
      <CloseModal
        open={closeOpen}
        projectName={project.name}
        nextAction={project.next_action}
        latestCheckpoint={latestCheckpoint}
        onClose={() => setCloseOpen(false)}
        onConfirm={handleClose}
      />
      <ReopenModal
        open={reopenOpen}
        projectName={project.name}
        onClose={() => setReopenOpen(false)}
        onSubmit={handleReopen}
      />
    </>
  );
}
