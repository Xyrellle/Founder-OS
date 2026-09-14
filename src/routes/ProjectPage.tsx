import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import CloseModal from "../components/CloseModal";
import ImportProjectModal from "../components/ImportProjectModal";
import LinksPanel from "../components/LinksPanel";
import NotesPanel from "../components/NotesPanel";
import PauseModal from "../components/PauseModal";
import { useAiAssist } from "../components/AiAssistProvider";
import ProjectForm, { type ProjectFormValues } from "../components/ProjectForm";
import ProjectUpdatesPanel from "../components/ProjectUpdatesPanel";
import ReopenModal from "../components/ReopenModal";
import ResumeModal from "../components/ResumeModal";
import TasksPanel from "../components/TasksPanel";
import IconActionButton from "../components/IconActionButton";
import StatusPill from "../components/StatusPill";
import {
  serializeProjectExchangeJson,
  slugJsonFilename,
} from "../lib/projectExchange";
import { downloadTextFile } from "../lib/downloadTextFile";
import {
  ProjectCoverHero,
  ProjectIconEditor,
} from "../components/ProjectDetailMedia";
import {
  IconArrowLeft,
  IconCheckCircle,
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
  fetchLinks,
  fetchNotes,
  fetchProjectMarkdown,
  fetchTasks,
  pauseProject,
  fetchProject,
  fetchPrompts,
  reopenProject,
  resumeProject,
  softDeleteProject,
  updateProject,
} from "../lib/api";
import type { ActivityEventDTO } from "../lib/activity";
import {
  formatCreatedLabel,
  formatFriendlyDate,
  formatPriorityLabel,
  formatUpdatedLabel,
} from "../lib/activityLabels";
import { linkChipLabel } from "../lib/constants";
import {
  statusSignalForProject,
} from "../lib/dashboard";
import type {
  CheckpointDTO,
  NoteDTO,
  PauseProjectInput,
  ProjectDTO,
  ProjectLinkDTO,
  PromptDTO,
  ReopenProjectInput,
  ResumeProjectInput,
  TaskDTO,
} from "../lib/validation";

const TABS = ["Overview", "Tasks", "Updates"] as const;
const UPDATES_ACTIVITY_LIMIT = 80;
const OVERVIEW_NOTES_PREVIEW = 3;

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
  const [links, setLinks] = useState<ProjectLinkDTO[]>([]);
  const [notes, setNotes] = useState<NoteDTO[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>(() => tabFromParam(searchParams.get("tab")));
  const [editing, setEditing] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [showAllNotes, setShowAllNotes] = useState(false);
  const [showManageLinks, setShowManageLinks] = useState(false);
  const [pauseOpen, setPauseOpen] = useState(false);
  const [resumeOpen, setResumeOpen] = useState(false);
  const [closeOpen, setCloseOpen] = useState(false);
  const [reopenOpen, setReopenOpen] = useState(false);
  const [exportBusy, setExportBusy] = useState(false);
  const [copyToast, setCopyToast] = useState(false);
  const [importOpen, setImportOpen] = useState(false);
  const [tasks, setTasks] = useState<TaskDTO[]>([]);
  const [linkedPrompts, setLinkedPrompts] = useState<PromptDTO[]>([]);
  const [postCloseBanner, setPostCloseBanner] = useState(false);
  const [tasksRefreshKey, setTasksRefreshKey] = useState(0);
  const [overflowOpen, setOverflowOpen] = useState(false);
  const [trashBusy, setTrashBusy] = useState(false);
  const overflowRef = useRef<HTMLDivElement | null>(null);
  const { aiPref, openAssist } = useAiAssist();

  useEffect(() => {
    setTab(tabFromParam(searchParams.get("tab")));
  }, [searchParams]);

  useEffect(() => {
    if (!overflowOpen) return;
    function onDoc(e: MouseEvent) {
      if (!overflowRef.current?.contains(e.target as Node)) {
        setOverflowOpen(false);
      }
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setOverflowOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [overflowOpen]);

  useEffect(() => {
    function onTasksAdded() {
      setTasksRefreshKey((n) => n + 1);
      void refreshActivity();
    }
    function onNoteSaved() {
      void refreshOverviewExtras();
      void refreshActivity();
    }
    window.addEventListener("founder-os-ai-tasks-added", onTasksAdded);
    window.addEventListener("founder-os-ai-note-saved", onNoteSaved);
    return () => {
      window.removeEventListener("founder-os-ai-tasks-added", onTasksAdded);
      window.removeEventListener("founder-os-ai-note-saved", onNoteSaved);
    };
  }, [id]);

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
    setLinks([]);
    setNotes([]);
    setTasks([]);
    setEditing(false);
    setShowDetails(false);
    setShowAllNotes(false);
    setShowManageLinks(false);

    fetchProject(id)
      .then(async (data) => {
        if (cancelled) return;
        setProject(data);
        const [activityResult, checkpointResult, linksResult, notesResult, tasksResult] =
          await Promise.allSettled([
            fetchActivity({ projectId: id, limit: UPDATES_ACTIVITY_LIMIT }),
            fetchCheckpoints(id),
            fetchLinks(id),
            fetchNotes(id),
            fetchTasks(id),
          ]);
        if (cancelled) return;
        if (activityResult.status === "fulfilled") {
          setActivity(activityResult.value);
        }
        if (checkpointResult.status === "fulfilled") {
          setLatestCheckpoint(checkpointResult.value[0] ?? null);
        }
        if (linksResult.status === "fulfilled") {
          setLinks(linksResult.value);
        }
        if (notesResult.status === "fulfilled") {
          setNotes(notesResult.value);
        }
        if (tasksResult.status === "fulfilled") {
          setTasks(tasksResult.value);
          void fetchPrompts({ projectId: id, limit: 20 })
            .then(setLinkedPrompts)
            .catch(() => setLinkedPrompts([]));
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

  async function refreshOverviewExtras() {
    if (!id) return;
    try {
      const [l, n] = await Promise.all([fetchLinks(id), fetchNotes(id)]);
      setLinks(l);
      setNotes(n);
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
    setLatestCheckpoint(result.checkpoint);
    setTab("Overview");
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

  function handleJsonExport() {
    if (!project) return;
    try {
      const json = serializeProjectExchangeJson({
        project,
        tasks,
        notes,
        links,
        activity,
      });
      downloadTextFile(
        slugJsonFilename(project.name),
        json,
        "application/json",
      );
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "JSON export failed");
    }
  }

  async function handleCopyForAi() {
    if (!id) return;
    setExportBusy(true);
    try {
      const { markdown } = await fetchProjectMarkdown(id);
      await navigator.clipboard.writeText(markdown);
      setCopyToast(true);
      window.setTimeout(() => setCopyToast(false), 2200);
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Copy failed");
    } finally {
      setExportBusy(false);
    }
  }

  async function handleMoveToTrash() {
    if (!id || !project) return;
    const ok = window.confirm(
      `Move “${project.name}” to Trash? You can restore it from Trash within 30 days.`,
    );
    if (!ok) return;
    setTrashBusy(true);
    setOverflowOpen(false);
    try {
      await softDeleteProject(id);
      navigate("/projects");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "Could not move to Trash");
    } finally {
      setTrashBusy(false);
    }
  }

  async function refreshExchangeData() {
    if (!id) return;
    const [proj, t, n, l, a] = await Promise.all([
      fetchProject(id),
      fetchTasks(id),
      fetchNotes(id),
      fetchLinks(id),
      fetchActivity({ projectId: id, limit: UPDATES_ACTIVITY_LIMIT }),
    ]);
    setProject(proj);
    setTasks(t);
    setNotes(n);
    setLinks(l);
    setActivity(a);
    setTasksRefreshKey((k) => k + 1);
    setSavedAt(new Date().toLocaleTimeString());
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
  const signal = statusSignalForProject(project);

  const stoppedHere =
    (latestCheckpoint?.summary?.trim() &&
    latestCheckpoint.summary.trim() !== "Paused"
      ? latestCheckpoint.summary.trim()
      : "") ||
    project.current_state.trim() ||
    (latestCheckpoint?.last_verified_state?.trim() ?? "") ||
    "—";
  const resumeNext =
    project.next_action.trim() ||
    latestCheckpoint?.exact_next_action?.trim() ||
    "—";

  const previewNotes = notes.slice(0, OVERVIEW_NOTES_PREVIEW);

  return (
    <>
      <div className="page-header project-page-header">
        <div className="project-page-header-main">
          <ProjectCoverHero
            project={project}
            onChange={(next) => setProject(next)}
          />
          <div className="project-page-title-row">
            <ProjectIconEditor
              project={project}
              onChange={(next) => setProject(next)}
            />
            <h1>{project.name}</h1>
          </div>
          {project.short_description.trim() ? (
            <p className="page-subtitle project-short-desc">
              {project.short_description.trim()}
            </p>
          ) : null}
          <div className="project-header-badges" aria-label="Project status">
            <StatusPill signal={signal} />
            {project.priority === "HIGH" ? (
              <span className="project-priority-label">
                {formatPriorityLabel(project.priority)}
              </span>
            ) : null}
            <button
              type="button"
              className={`settings-chip project-pin-chip${project.pinned ? " is-active" : ""}`}
              aria-pressed={project.pinned}
              title={project.pinned ? "Unpin from Home" : "Pin to Home"}
              onClick={() => {
                void (async () => {
                  try {
                    const updated = await updateProject(project.id, {
                      pinned: !project.pinned,
                    });
                    setProject(updated);
                  } catch {
                    /* ignore */
                  }
                })();
              }}
            >
              {project.pinned ? "★ Pinned" : "☆ Pin"}
            </button>
          </div>
          <p className="project-header-meta muted">
            {formatUpdatedLabel(project.updated_at)}
            {savedAt ? ` · Saved ${savedAt}` : null}
            {isPaused && project.paused_at
              ? ` · Paused ${formatFriendlyDate(project.paused_at)}`
              : null}
            {isClosed && project.closed_at
              ? ` · Finished ${formatFriendlyDate(project.closed_at)}`
              : null}
          </p>
        </div>
        <div className="form-actions project-lifecycle-actions">
          <div className="project-actions-primary">
            {aiPref === "on" ? (
              <button
                type="button"
                className="btn btn-sm ai-assist-entry"
                onClick={() => openAssist(project.id)}
              >
                <span className="ai-assist-spark" aria-hidden="true">
                  ✦
                </span>{" "}
                AI Assist
              </button>
            ) : null}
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
              <IconActionButton
                label="Pause project"
                icon={<IconPause />}
                onClick={() => setPauseOpen(true)}
              />
            ) : null}
            {isPaused ? (
              <IconActionButton
                label="Resume project"
                variant="resume"
                icon={<IconPlay />}
                onClick={() => setResumeOpen(true)}
              />
            ) : null}
            {isClosed ? (
              <IconActionButton
                label="Reopen project"
                icon={<IconReopen />}
                onClick={() => setReopenOpen(true)}
              />
            ) : null}
            {!isClosed ? (
              <IconActionButton
                label="Finish project"
                variant="danger"
                icon={<IconCheckCircle />}
                onClick={() => setCloseOpen(true)}
              />
            ) : null}
            <IconActionButton
              label="Back to Projects"
              icon={<IconArrowLeft />}
              onClick={() => navigate("/projects")}
            />
            <div className="project-overflow" ref={overflowRef}>
              <IconActionButton
                label="More actions"
                icon={<IconMore />}
                onClick={() => setOverflowOpen((v) => !v)}
              />
              {overflowOpen ? (
                <div className="project-overflow-menu" role="menu">
                  <button
                    type="button"
                    role="menuitem"
                    disabled={exportBusy}
                    onClick={() => {
                      setOverflowOpen(false);
                      void handleCopyForAi();
                    }}
                  >
                    Copy for AI
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={exportBusy}
                    onClick={() => {
                      setOverflowOpen(false);
                      void handleMarkdownExport();
                    }}
                  >
                    Download Markdown
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    disabled={exportBusy}
                    onClick={() => {
                      setOverflowOpen(false);
                      handleJsonExport();
                    }}
                  >
                    Download JSON
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={() => {
                      setOverflowOpen(false);
                      setImportOpen(true);
                    }}
                  >
                    Import Update
                  </button>
                  <div className="menu-sep" role="separator" />
                  <button
                    type="button"
                    role="menuitem"
                    className="is-danger"
                    disabled={trashBusy}
                    onClick={() => void handleMoveToTrash()}
                  >
                    {trashBusy ? "Moving…" : "Move to Trash"}
                  </button>
                </div>
              ) : null}
            </div>
          </div>
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}

      {isPaused ? (
        <div className="info-banner card paused-resume-banner" role="status">
          <div className="paused-resume-banner-main">
            <strong>YOU PAUSED THIS PROJECT</strong>
            <div className="paused-resume-lines">
              <div>
                <span className="muted">Stopped here</span>
                <div>{stoppedHere}</div>
              </div>
              <div>
                <span className="muted">Next</span>
                <div>{resumeNext}</div>
              </div>
            </div>
          </div>
          <div className="form-actions paused-resume-banner-actions">
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setResumeOpen(true)}
            >
              Resume Project
            </button>
          </div>
        </div>
      ) : null}

      {postCloseBanner && isClosed ? (
        <div className="info-banner card" role="status">
          <strong>Project finished.</strong> Your history is preserved.
          <div className="form-actions" style={{ marginTop: "0.75rem" }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={exportBusy}
              onClick={() => void handleMarkdownExport()}
            >
              {exportBusy ? "Exporting…" : "Export Markdown"}
            </button>
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setPostCloseBanner(false)}
            >
              Dismiss
            </button>
          </div>
        </div>
      ) : null}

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
                projectId={project.id}
                onProjectMediaChange={(next) => setProject(next)}
                hideMediaFields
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
                    Edit
                  </button>
                </div>
                <dl className="overview-read-grid overview-stack">
                  <div>
                    <dt>STATUS</dt>
                    <dd>{signal.label}</dd>
                  </div>
                  <div>
                    <dt>GOAL</dt>
                    <dd>{displayOrDash(project.objective)}</dd>
                  </div>
                  <div>
                    <dt>CURRENT STATE</dt>
                    <dd>{displayOrDash(project.current_state)}</dd>
                  </div>
                  <div>
                    <dt>NEXT STEP</dt>
                    <dd>{displayOrDash(project.next_action)}</dd>
                  </div>
                  {project.blocker.trim() ? (
                    <div>
                      <dt>BLOCKER</dt>
                      <dd>{project.blocker.trim()}</dd>
                    </div>
                  ) : null}
                </dl>
              </section>

              <section className="card overview-resources-card" aria-label="Resources">
                <div className="overview-read-head">
                  <h2>LINKS</h2>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setShowManageLinks((v) => !v)}
                  >
                    {showManageLinks ? "Hide" : "Manage"}
                  </button>
                </div>
                {links.length === 0 ? (
                  <p className="muted" style={{ marginBottom: 0 }}>
                    No resources yet.
                  </p>
                ) : (
                  <div className="overview-link-chips">
                    {links.map((link) => (
                      <a
                        key={link.id}
                        className="overview-link-chip"
                        href={link.url}
                        target="_blank"
                        rel="noreferrer"
                        title={link.label ?? link.url}
                      >
                        {linkChipLabel(link.kind)}
                        {link.label?.trim() ? (
                          <span className="overview-link-chip-label">
                            {link.label.trim()}
                          </span>
                        ) : null}
                      </a>
                    ))}
                  </div>
                )}
                {showManageLinks ? (
                  <div className="overview-manage-panel">
                    <LinksPanel projectId={project.id} />
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => void refreshOverviewExtras()}
                    >
                      Refresh resources
                    </button>
                  </div>
                ) : null}
              </section>

              <section className="card overview-notes-card" aria-label="Notes">
                <div className="overview-read-head">
                  <h2>NOTES</h2>
                  <button
                    type="button"
                    className="btn btn-sm"
                    onClick={() => setShowAllNotes((v) => !v)}
                  >
                    {showAllNotes ? "Hide all" : "View all"}
                  </button>
                </div>
                {!showAllNotes ? (
                  <>
                    {previewNotes.length === 0 ? (
                      <p className="muted">No notes yet.</p>
                    ) : (
                      <ul className="overview-note-preview item-list">
                        {previewNotes.map((note) => (
                          <li key={note.id} className="overview-note-card">
                            <strong>
                              {note.title?.trim() || "Untitled note"}
                            </strong>
                            <p className="muted">
                              {note.body.trim().slice(0, 160)}
                              {note.body.trim().length > 160 ? "…" : ""}
                            </p>
                          </li>
                        ))}
                      </ul>
                    )}
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setShowAllNotes(true)}
                    >
                      Add note
                    </button>
                  </>
                ) : (
                  <div className="overview-manage-panel">
                    <NotesPanel projectId={project.id} />
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => void refreshOverviewExtras()}
                    >
                      Done
                    </button>
                  </div>
                )}
              </section>

              <section className="card overview-prompts-card" aria-label="Linked prompts">
                <div className="overview-read-head">
                  <h2>LINKED PROMPTS</h2>
                  <Link
                    className="btn btn-sm"
                    to={`/prompt-lab?projectId=${encodeURIComponent(project.id)}`}
                  >
                    Open Prompt Lab
                  </Link>
                </div>
                {linkedPrompts.length === 0 ? (
                  <p className="muted">
                    No prompts linked to this project. Optional — link from Prompt Lab.
                  </p>
                ) : (
                  <ul className="overview-note-preview item-list">
                    {linkedPrompts.map((p) => (
                      <li key={p.id} className="overview-note-card">
                        <Link to={`/prompt-lab?prompt=${encodeURIComponent(p.id)}`}>
                          <strong>{p.pinned ? "📌 " : ""}{p.title.trim() || "Untitled prompt"}</strong>
                        </Link>
                        <p className="muted">
                          {p.body.trim().slice(0, 120)}
                          {p.body.trim().length > 120 ? "…" : ""}
                        </p>
                      </li>
                    ))}
                  </ul>
                )}
              </section>

              <details
                className="project-more-details card"
                open={showDetails}
                onToggle={(e) =>
                  setShowDetails((e.target as HTMLDetailsElement).open)
                }
              >
                <summary>More details</summary>
                <dl className="overview-read-grid">
                  <div>
                    <dt>Priority</dt>
                    <dd>{formatPriorityLabel(project.priority)}</dd>
                  </div>
                  {project.category && project.category !== "__archive" ? (
                    <div>
                      <dt>Category</dt>
                      <dd>{project.category}</dd>
                    </div>
                  ) : null}
                  <div>
                    <dt>Created</dt>
                    <dd>{formatCreatedLabel(project.created_at)}</dd>
                  </div>
                  <div>
                    <dt>Updated</dt>
                    <dd>{formatUpdatedLabel(project.updated_at)}</dd>
                  </div>
                </dl>
              </details>
            </div>
          )
        ) : null}
        {tab === "Tasks" ? (
          <TasksPanel
            projectId={project.id}
            refreshKey={tasksRefreshKey}
            onProjectUpdated={(p) => {
              setProject(p);
              void refreshActivity();
            }}
          />
        ) : null}
        {tab === "Updates" ? <ProjectUpdatesPanel events={activity} /> : null}
      </div>

      {copyToast ? (
        <div className="exchange-toast" role="status">
          Project copied
        </div>
      ) : null}

      <ImportProjectModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        currentProject={project}
        tasks={tasks}
        notes={notes}
        links={links}
        onApplied={() => refreshExchangeData()}
      />

      <PauseModal
        open={pauseOpen}
        onClose={() => setPauseOpen(false)}
        onSubmit={handlePause}
        defaults={{
          current_state: project.current_state,
          next_action: project.next_action,
          blocker: project.blocker,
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
