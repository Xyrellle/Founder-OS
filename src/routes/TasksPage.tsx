import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { fetchAllTasks, type TaskWithProjectDTO } from "../lib/api";

type StatusFilter = "OPEN" | "DONE" | "ALL";

export default function TasksPage() {
  const [tasks, setTasks] = useState<TaskWithProjectDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<StatusFilter>("OPEN");

  useEffect(() => {
    let cancelled = false;
    fetchAllTasks({ limit: 300 })
      .then((list) => {
        if (!cancelled) setTasks(list);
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

  const visible = useMemo(() => {
    if (!tasks) return [];
    if (filter === "ALL") return tasks;
    return tasks.filter((t) => t.status === filter);
  }, [tasks, filter]);

  const openCount = tasks?.filter((t) => t.status === "OPEN").length ?? 0;

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Tasks</h1>
          <p className="page-subtitle">
            Open work across your projects — edit details on each project.
          </p>
        </div>
        <div className="greeting-meta">
          <div className="muted">{openCount} open</div>
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}
      {tasks === null && !error ? (
        <div className="loading">Loading tasks…</div>
      ) : null}

      {tasks ? (
        <div className="aggregate-page panel-card">
          <div className="aggregate-filters" role="group" aria-label="Status">
            {(
              [
                ["OPEN", "Open"],
                ["DONE", "Done"],
                ["ALL", "All"],
              ] as const
            ).map(([value, label]) => (
              <button
                key={value}
                type="button"
                className={`tab${filter === value ? " active" : ""}`}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>

          {visible.length === 0 ? (
            <div className="empty-state empty-state-compact">
              <p>
                Tasks capture open work across projects. Nothing matches this
                filter yet.
              </p>
              <p className="muted">
                Add a task from a project&apos;s Tasks tab, or open{" "}
                <Link to="/projects">Projects</Link> to start one.
              </p>
            </div>
          ) : (
            <ul className="aggregate-list">
              {visible.map((t) => (
                <li key={t.id} className="aggregate-row">
                  <Link
                    to={`/projects/${encodeURIComponent(t.project_id)}?tab=Tasks`}
                    className="aggregate-row-link"
                  >
                    <span
                      className={`aggregate-status status-${t.status.toLowerCase()}`}
                    >
                      {t.status}
                    </span>
                    <span className="aggregate-title">{t.title}</span>
                    <span className="muted aggregate-meta">{t.project_name}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      ) : null}
    </>
  );
}
