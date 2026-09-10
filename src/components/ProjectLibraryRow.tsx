import { Link } from "react-router-dom";
import { formatFriendlyDate } from "../lib/activityLabels";
import {
  formatStatusLabel,
  statusSignalForProject,
} from "../lib/dashboard";
import { PRIORITY_LABELS } from "../lib/constants";
import type { ProjectDTO } from "../lib/validation";
import Badge from "./Badge";
import ProjectIcon from "./ProjectIcon";

type ProjectLibraryRowProps = {
  project: ProjectDTO;
};

function snippet(text: string, max = 110): string {
  const t = text.trim();
  if (!t) return "";
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

export default function ProjectLibraryRow({ project: p }: ProjectLibraryRowProps) {
  const signal = statusSignalForProject(p);
  const statusText = formatStatusLabel(signal);
  const closed = p.lifecycle_state === "CLOSED";
  const paused = p.lifecycle_state === "PAUSED";
  const stateOrNext =
    p.current_state.trim() || p.next_action.trim()
      ? p.current_state.trim() || p.next_action.trim()
      : "";

  return (
    <Link
      to={`/projects/${encodeURIComponent(p.id)}`}
      className={`project-row dashboard-row library-row${
        p.needs_attention ? " needs-attention" : ""
      }${closed ? " is-closed" : ""}${paused ? " is-paused" : ""}`}
    >
      <div className="dashboard-row-icon">
        <ProjectIcon project={p} size="sm" />
      </div>
      <div className="dashboard-row-main">
        <div className="dashboard-row-top">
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
          <span className="project-row-title">{p.name}</span>
          {p.priority === "HIGH" ? (
            <Badge kind="priority" value={p.priority}>
              {PRIORITY_LABELS[p.priority]}
            </Badge>
          ) : null}
        </div>
        <div className="dashboard-row-body">
          {p.short_description.trim() ? (
            <div className="project-row-desc muted">
              {snippet(p.short_description, 140)}
            </div>
          ) : null}
          {stateOrNext ? (
            <div className="project-row-next">
              <span className="muted">
                {p.current_state.trim() ? "State" : "Next"}:
              </span>{" "}
              {snippet(stateOrNext)}
            </div>
          ) : null}
        </div>
        <div className="dashboard-row-foot muted">
          Updated {formatFriendlyDate(p.updated_at)}
        </div>
      </div>
    </Link>
  );
}
