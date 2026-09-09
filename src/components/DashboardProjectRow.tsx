import { Link } from "react-router-dom";
import {
  formatStatusLabel,
  statusSignalForProject,
} from "../lib/dashboard";
import { PRIORITY_LABELS } from "../lib/constants";
import type { ProjectDTO } from "../lib/validation";
import Badge from "./Badge";

type DashboardProjectRowProps = {
  project: ProjectDTO;
  /** Show blocker line (Waiting section). */
  showBlocker?: boolean;
  compact?: boolean;
};

function snippet(text: string, max = 100): string {
  const t = text.trim();
  if (!t) return "—";
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

function formatUpdated(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

/** One concise line: prefer next action, else current state. */
function primaryLine(p: ProjectDTO): string {
  const next = p.next_action.trim();
  if (next) return next;
  const state = p.current_state.trim();
  if (state) return state;
  return "";
}

export default function DashboardProjectRow({
  project: p,
  showBlocker = false,
  compact = false,
}: DashboardProjectRowProps) {
  const signal = statusSignalForProject(p);
  const statusText = formatStatusLabel(signal);
  const line = primaryLine(p);
  const showBlockerLine =
    showBlocker || (p.lifecycle_state === "WAITING" && p.blocker.trim());

  return (
    <Link
      to={`/projects/${encodeURIComponent(p.id)}`}
      className={`project-row dashboard-row${compact ? " compact" : ""}${
        p.needs_attention ? " needs-attention" : ""
      }`}
    >
      <div className="dashboard-row-main">
        <div className="dashboard-row-top">
          <span
            className={`status-signal status-${signal.key}${
              compact ? " status-signal-block" : ""
            }`}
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
          {!compact ? (
            <Badge kind="priority" value={p.priority}>
              {PRIORITY_LABELS[p.priority]}
            </Badge>
          ) : (
            <span className="dashboard-row-priority muted">
              {PRIORITY_LABELS[p.priority]}
            </span>
          )}
          {!compact && p.needs_attention && signal.kind !== "attention" ? (
            <Badge kind="attention">Needs attention</Badge>
          ) : null}
        </div>
        <div className="dashboard-row-body">
          {compact ? (
            <>
              {line ? (
                <div className="project-row-next project-row-primary-line">
                  {snippet(line, showBlockerLine ? 72 : 100)}
                </div>
              ) : null}
              {showBlockerLine ? (
                <div className="project-row-blocker">
                  <span className="muted">Blocker:</span>{" "}
                  {snippet(p.blocker || "—", 90)}
                </div>
              ) : null}
            </>
          ) : (
            <>
              {p.current_state.trim() ? (
                <div className="project-row-state">
                  <span className="muted">State:</span>{" "}
                  {snippet(p.current_state, 90)}
                </div>
              ) : null}
              <div className="project-row-next">
                <span className="muted">Next:</span> {snippet(p.next_action)}
              </div>
              {showBlockerLine ? (
                <div className="project-row-blocker">
                  <span className="muted">Blocker:</span>{" "}
                  {snippet(p.blocker || "—", 120)}
                </div>
              ) : null}
            </>
          )}
        </div>
        <div className="dashboard-row-foot muted">
          Updated {formatUpdated(p.updated_at)}
          {!compact && signal.kind === "attention" ? (
            <>
              {" "}
              · status {p.lifecycle_state === "CLOSED" ? "Finished" : p.lifecycle_state}
            </>
          ) : null}
        </div>
      </div>
    </Link>
  );
}
