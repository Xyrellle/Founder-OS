import { Link } from "react-router-dom";
import {
  formatStatusLabel,
  statusSignalForProject,
} from "../lib/dashboard";
import { PRIORITY_LABELS } from "../lib/constants";
import type { ProjectDTO } from "../lib/validation";
import Badge from "./Badge";

type ProjectLibraryRowProps = {
  project: ProjectDTO;
};

function snippet(text: string, max = 110): string {
  const t = text.trim();
  if (!t) return "—";
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

function formatUpdated(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function ProjectLibraryRow({ project: p }: ProjectLibraryRowProps) {
  const signal = statusSignalForProject(p);
  const statusText = formatStatusLabel(signal);
  const closed = p.lifecycle_state === "CLOSED";
  const paused = p.lifecycle_state === "PAUSED";

  return (
    <Link
      to={`/projects/${encodeURIComponent(p.id)}`}
      className={`project-row dashboard-row library-row${
        p.needs_attention ? " needs-attention" : ""
      }${closed ? " is-closed" : ""}${paused ? " is-paused" : ""}`}
    >
      <div className="dashboard-row-main">
        <div className="dashboard-row-top">
          <span
            className={`status-signal status-${signal.key}`}
            title={
              signal.kind === "attention"
                ? `Needs attention · ${p.lifecycle_state}`
                : signal.label
            }
            aria-label={statusText}
          >
            <span className="status-dot" aria-hidden="true" />
            <span className="status-emoji" aria-hidden="true">
              {signal.emoji}
            </span>
            <span className="status-label">{signal.label}</span>
          </span>
          <span className="project-row-title">{p.name}</span>
          <Badge kind="priority" value={p.priority}>
            {PRIORITY_LABELS[p.priority]}
          </Badge>
          {p.category && p.category !== "__archive" ? (
            <span className="library-category muted">{p.category}</span>
          ) : null}
        </div>
        <div className="dashboard-row-body">
          {p.short_description.trim() ? (
            <div className="project-row-desc muted">
              {snippet(p.short_description, 140)}
            </div>
          ) : null}
          {p.current_state.trim() ? (
            <div className="project-row-state">
              <span className="muted">State:</span>{" "}
              {snippet(p.current_state, 90)}
            </div>
          ) : null}
          <div className="project-row-next">
            <span className="muted">Next:</span> {snippet(p.next_action)}
          </div>
          {p.blocker.trim() ? (
            <div className="project-row-blocker">
              <span className="muted">Blocker:</span> {snippet(p.blocker, 120)}
            </div>
          ) : null}
        </div>
        <div className="dashboard-row-foot muted">
          Updated {formatUpdated(p.updated_at)}
          {closed && p.closed_at ? (
            <> · Finished {formatUpdated(p.closed_at)}</>
          ) : null}
          {paused && p.paused_at ? (
            <> · Paused {formatUpdated(p.paused_at)} · Resumable</>
          ) : null}
          {signal.kind === "attention" ? (
            <> · status {p.lifecycle_state === "CLOSED" ? "Finished" : p.lifecycle_state}</>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
