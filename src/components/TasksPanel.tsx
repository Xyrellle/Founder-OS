import { useEffect, useState, type FormEvent } from "react";
import {
  createTask,
  fetchTasks,
  promoteTaskToNextAction,
  updateTask,
} from "../lib/api";
import type { ProjectDTO, TaskDTO } from "../lib/validation";
import Badge from "./Badge";

type TasksPanelProps = {
  projectId: string;
  onProjectUpdated?: (project: ProjectDTO) => void;
  /** Bump to reload tasks (e.g. after AI Assist Add selected). */
  refreshKey?: number;
};

export default function TasksPanel({
  projectId,
  onProjectUpdated,
  refreshKey = 0,
}: TasksPanelProps) {
  const [tasks, setTasks] = useState<TaskDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [title, setTitle] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setTasks(await fetchTasks(projectId));
  }

  useEffect(() => {
    let cancelled = false;
    fetchTasks(projectId)
      .then((data) => {
        if (!cancelled) setTasks(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [projectId, refreshKey]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await createTask(projectId, { title });
      setTitle("");
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setSaving(false);
    }
  }

  async function toggleDone(task: TaskDTO) {
    setError(null);
    try {
      await updateTask(projectId, task.id, {
        status: task.status === "DONE" ? "OPEN" : "DONE",
      });
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Update failed");
    }
  }

  async function promote(task: TaskDTO) {
    setError(null);
    try {
      const result = await promoteTaskToNextAction(projectId, task.id);
      onProjectUpdated?.(result.project);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Promote failed");
    }
  }

  const open = (tasks ?? []).filter((t) => t.status === "OPEN");
  const done = (tasks ?? []).filter((t) => t.status === "DONE");

  function renderTask(task: TaskDTO) {
    return (
      <li key={task.id} className="card item-card item-card-compact">
        <div className="item-card-head">
          <strong
            style={{
              textDecoration:
                task.status === "DONE" ? "line-through" : undefined,
              opacity: task.status === "DONE" ? 0.7 : 1,
            }}
          >
            {task.title}
          </strong>
          <Badge>{task.status === "DONE" ? "Done" : "To do"}</Badge>
        </div>
        <div className="form-actions">
          <button
            type="button"
            className="btn"
            onClick={() => toggleDone(task)}
          >
            {task.status === "DONE" ? "Reopen" : "Complete"}
          </button>
          {task.status === "OPEN" ? (
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => promote(task)}
            >
              Set as next step
            </button>
          ) : null}
        </div>
      </li>
    );
  }

  return (
    <div className="panel-stack">
      {error ? <div className="error-banner">{error}</div> : null}
      <form className="card form-grid" onSubmit={handleSubmit}>
        <h3>Add task</h3>
        <div className="form-row">
          <label htmlFor="task-title">Title</label>
          <input
            id="task-title"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            required
          />
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : "Add task"}
          </button>
        </div>
      </form>

      {tasks === null ? (
        <div className="loading">Loading tasks…</div>
      ) : tasks.length === 0 ? (
        <div className="empty-state">No tasks yet.</div>
      ) : (
        <>
          <section className="task-section" aria-label="Open tasks">
            <h3 className="task-section-title">
              TO DO <span className="muted">({open.length})</span>
            </h3>
            {open.length === 0 ? (
              <p className="muted empty-state-compact">No open tasks.</p>
            ) : (
              <ul className="item-list">{open.map(renderTask)}</ul>
            )}
          </section>
          <section className="task-section" aria-label="Done tasks">
            <h3 className="task-section-title">
              DONE <span className="muted">({done.length})</span>
            </h3>
            {done.length === 0 ? (
              <p className="muted empty-state-compact">No completed tasks.</p>
            ) : (
              <ul className="item-list">{done.map(renderTask)}</ul>
            )}
          </section>
        </>
      )}
    </div>
  );
}
