import { Link } from "react-router-dom";
import {
  formatStatusLabel,
  statusSignalForProject,
} from "../lib/dashboard";
import { PRIORITY_LABELS } from "../lib/constants";
import type { ProjectDTO } from "../lib/validation";
import Badge from "./Badge";
import ProjectIcon from "./ProjectIcon";

type DashboardProjectRowProps = {
  project: ProjectDTO;
  showBlocker?: boolean;
  compact?: boolean;
};

function snippet(text: string, max = 100): string {
  const t = text.trim();
  if (!t) return "—";
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

export default function DashboardProjectRow({
  project: p,
  showBlocker = false,
  compact = false,
}: DashboardProjectRowProps) {
  const signal = statusSignalForProject(p);
  const statusText = formatStatusLabel(signal);
  const next = p.next_action.trim();
  const showBlockerLine =
    showBlocker || (p.lifecycle_state === "WAITING" && p.blocker.trim());

  return (
    <Link
      to={`/projects/${encodeURIComponent(p.id)}`}
      className={`project-row dashboard-row${compact ? " compact" : ""}${
        p.needs_attention ? " needs-attention" : ""
      }`}
    >
      <div className="dashboard-row-icon">
        <ProjectIcon project={p} size="sm" />
      </div>
      <div className="dashboard-row-main">
        <div className="dashboard-row-top">
          <span
            className={`status-signal status-${signal.key}${
              compact ? " status-signal-block" : ""
            }`}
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
            compact ? (
              <span className="dashboard-row-priority muted">
                {PRIORITY_LABELS[p.priority]}
              </span>
            ) : (
              <Badge kind="priority" value={p.priority}>
                {PRIORITY_LABELS[p.priority]}
              </Badge>
            )
          ) : null}
        </div>
        <div className="dashboard-row-body">
          {p.short_description.trim() ? (
            <div className="project-row-desc muted">
              {snippet(p.short_description, compact ? 90 : 140)}
            </div>
          ) : null}
          {next ? (
            <div className="project-row-next project-row-primary-line">
              <span className="muted">Next:</span>{" "}
              {snippet(next, showBlockerLine ? 72 : 100)}
            </div>
          ) : null}
          {showBlockerLine ? (
            <div className="project-row-blocker">
              <span className="muted">Blocker:</span>{" "}
              {snippet(p.blocker || "—", 90)}
            </div>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
