import { useEffect, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import ActivityFeed from "../components/ActivityFeed";
import CheckpointsPanel from "../components/CheckpointsPanel";
import CloseModal from "../components/CloseModal";
import DecisionsPanel from "../components/DecisionsPanel";
import LinksPanel from "../components/LinksPanel";
import NotesPanel from "../components/NotesPanel";
import PauseModal from "../components/PauseModal";
import ProjectForm, { type ProjectFormValues } from "../components/ProjectForm";
import ReopenModal from "../components/ReopenModal";
import ResumeModal from "../components/ResumeModal";
import TasksPanel from "../components/TasksPanel";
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
  "Decisions",
  "Notes",
  "Links",
  "Checkpoints",
  "Tasks",
] as const;

/** Bounded timeline for Updates tab (project-scoped activity). */
const UPDATES_ACTIVITY_LIMIT = 40;

type Tab = (typeof TABS)[number];

function tabFromParam(raw: string | null): Tab {
  if (raw && (TABS as readonly string[]).includes(raw)) {
    return raw as Tab;
  }
  return "Overview";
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

    // Load project first so secondary failures do not blank the page.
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
            Back to library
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
      <div className="page-header">
        <div>
          <h1>{project.name}</h1>
          <p className="page-subtitle">
            ID <code>{project.id}</code>
            {savedAt ? ` · Saved ${savedAt}` : null}
            {isPaused ? " · PAUSED" : null}
            {isClosed ? " · Finished" : null}
          </p>
        </div>
        <div className="form-actions project-lifecycle-actions">
          {isOperational ? (
            <>
              <button
                type="button"
                className="btn"
                onClick={() => setPauseOpen(true)}
              >
                Pause
              </button>
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => setCloseOpen(true)}
              >
                Close
              </button>
            </>
          ) : null}
          {isPaused ? (
            <>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setResumeOpen(true)}
              >
                Resume
              </button>
              <button
                type="button"
                className="btn btn-danger-outline"
                onClick={() => setCloseOpen(true)}
              >
                Close
              </button>
            </>
          ) : null}
          {isClosed ? (
            <>
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => setReopenOpen(true)}
              >
                Reopen
              </button>
              <button
                type="button"
                className="btn"
                disabled={exportBusy}
                onClick={() => void handleMarkdownExport()}
              >
                {exportBusy ? "Exporting…" : "Export Markdown"}
              </button>
            </>
          ) : (
            <button
              type="button"
              className="btn"
              disabled={exportBusy}
              onClick={() => void handleMarkdownExport()}
            >
              {exportBusy ? "Exporting…" : "Export as Markdown"}
            </button>
          )}
          <button
            type="button"
            className="btn"
            onClick={() => navigate("/projects")}
          >
            Back to library
          </button>
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}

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
            <dd>{project.objective.trim() || "—"}</dd>
          </div>
          <div>
            <dt>Where it is now</dt>
            <dd>{project.current_state.trim() || "—"}</dd>
          </div>
          <div>
            <dt>What to do next</dt>
            <dd>{project.next_action.trim() || "—"}</dd>
          </div>
          {project.blocker.trim() ? (
            <div>
              <dt>Blocker</dt>
              <dd>{project.blocker.trim()}</dd>
            </div>
          ) : null}
          <div>
            <dt>Status</dt>
            <dd>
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
            </dd>
          </div>
        </dl>
      </div>

      <div className="tabs" role="tablist" aria-label="Project sections">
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
          <>
            <ProjectForm
              key={project.updated_at}
              initial={project}
              submitLabel="Save changes"
              onSubmit={handleSubmit}
              onCancel={() => navigate("/projects")}
              excludeLifecycle={["PAUSED", "CLOSED"]}
              lifecycleLocked={isClosed}
              onPauseIntent={
                isOperational ? () => setPauseOpen(true) : undefined
              }
            />
            <p className="muted" style={{ marginTop: "1rem" }}>
              paused_at: {project.paused_at ?? "—"} · closed_at:{" "}
              {project.closed_at ?? "—"} · updated: {project.updated_at}
            </p>
            <div className="project-activity">
              <ActivityFeed
                events={activity.slice(0, 8)}
                title="Recent updates"
                emptyMessage="No updates for this project yet."
                showProject={false}
                compact
              />
            </div>
          </>
        ) : null}
        {tab === "Updates" ? (
          <div className="project-updates card panel-card">
            <ActivityFeed
              events={activity}
              title="Updates / Timeline"
              emptyMessage="No updates yet — saves, checkpoints, and status changes will show here."
              showProject={false}
            />
          </div>
        ) : null}
        {tab === "Decisions" ? <DecisionsPanel projectId={project.id} /> : null}
        {tab === "Notes" ? <NotesPanel projectId={project.id} /> : null}
        {tab === "Links" ? <LinksPanel projectId={project.id} /> : null}
        {tab === "Checkpoints" ? (
          <CheckpointsPanel
            projectId={project.id}
            onCreated={() => {
              void refreshCheckpoints();
              void refreshActivity();
            }}
          />
        ) : null}
        {tab === "Tasks" ? (
          <TasksPanel
            projectId={project.id}
            onProjectUpdated={setProject}
          />
        ) : null}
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
