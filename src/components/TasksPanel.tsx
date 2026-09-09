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
};

export default function TasksPanel({
  projectId,
  onProjectUpdated,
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
  }, [projectId]);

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
        <ul className="item-list">
          {tasks.map((task) => (
            <li key={task.id} className="card item-card">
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
                <Badge>{task.status}</Badge>
              </div>
              <div className="form-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => toggleDone(task)}
                >
                  {task.status === "DONE" ? "Reopen" : "Complete"}
                </button>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => promote(task)}
                >
                  Promote to next action
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
