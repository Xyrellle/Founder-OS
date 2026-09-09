import { useEffect, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import ActivityFeed from "../components/ActivityFeed";
import CheckpointsPanel from "../components/CheckpointsPanel";
import DecisionsPanel from "../components/DecisionsPanel";
import LinksPanel from "../components/LinksPanel";
import NotesPanel from "../components/NotesPanel";
import PauseModal from "../components/PauseModal";
import ProjectForm, { type ProjectFormValues } from "../components/ProjectForm";
import ResumeModal from "../components/ResumeModal";
import TasksPanel from "../components/TasksPanel";
import {
  downloadProjectMarkdown,
  fetchActivity,
  pauseProject,
  fetchProject,
  resumeProject,
  updateProject,
} from "../lib/api";
import type { ActivityEventDTO } from "../lib/activity";
import type { PauseProjectInput, ProjectDTO, ResumeProjectInput } from "../lib/validation";

const TABS = [
  "Overview",
  "Decisions",
  "Notes",
  "Links",
  "Checkpoints",
  "Tasks",
] as const;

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
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(() => tabFromParam(searchParams.get("tab")));
  const [pauseOpen, setPauseOpen] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);

  useEffect(() => {
    setTab(tabFromParam(searchParams.get("tab")));
  }, [searchParams]);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    Promise.all([fetchProject(id), fetchActivity({ projectId: id, limit: 8 })])
      .then(([data, events]) => {
        if (!cancelled) {
          setProject(data);
          setActivity(events);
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
  }, [id]);

  async function refreshActivity() {
    if (!id) return;
    try {
      const events = await fetchActivity({ projectId: id, limit: 8 });
      setActivity(events);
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
    return <div className="error-banner">{error}</div>;
  }

  if (!project) {
    return <div className="loading">Loading project…</div>;
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{project.name}</h1>
          <p className="page-subtitle">
            ID <code>{project.id}</code>
            {savedAt ? ` · Saved ${savedAt}` : null}
            {project.lifecycle_state === "PAUSED" ? " · PAUSED" : null}
          </p>
        </div>
        <div className="form-actions">
          {project.lifecycle_state === "PAUSED" ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setResumeOpen(true)}
            >
              Resume project…
            </button>
          ) : null}
          <button
            type="button"
            className="btn"
            disabled={exportBusy}
            onClick={() => void handleMarkdownExport()}
          >
            {exportBusy ? "Exporting…" : "Export as Markdown"}
          </button>
          <button type="button" className="btn" onClick={() => navigate("/")}>
            Back to list
          </button>
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}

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
              onCancel={() => navigate("/")}
              excludeLifecycle={["PAUSED"]}
              onPauseIntent={
                project.lifecycle_state === "PAUSED"
                  ? undefined
                  : () => setPauseOpen(true)
              }
            />
            <p className="muted" style={{ marginTop: "1rem" }}>
              paused_at: {project.paused_at ?? "—"} · closed_at:{" "}
              {project.closed_at ?? "—"} · updated: {project.updated_at}
            </p>
            <div className="project-activity">
              <ActivityFeed
                events={activity}
                title="Recent project activity"
                emptyMessage="No activity for this project yet."
                showProject={false}
                compact
              />
            </div>
          </>
        ) : null}
        {tab === "Decisions" ? <DecisionsPanel projectId={project.id} /> : null}
        {tab === "Notes" ? <NotesPanel projectId={project.id} /> : null}
        {tab === "Links" ? <LinksPanel projectId={project.id} /> : null}
        {tab === "Checkpoints" ? (
          <CheckpointsPanel projectId={project.id} />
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
    </>
  );
}
