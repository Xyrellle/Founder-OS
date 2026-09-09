import { Link } from "react-router-dom";
import type { ActivityEventDTO } from "../lib/activity";
import { activityLabel } from "../lib/activityLabels";

type ActivityFeedProps = {
  events: ActivityEventDTO[];
  title?: string;
  emptyMessage?: string;
  showProject?: boolean;
  compact?: boolean;
};

function formatWhen(iso: string): string {
  try {
    const d = new Date(iso);
    return d.toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

export default function ActivityFeed({
  events,
  title = "Recent activity",
  emptyMessage = "No activity yet.",
  showProject = true,
  compact = false,
}: ActivityFeedProps) {
  return (
    <section className={`activity-feed${compact ? " compact" : ""}`}>
      {title ? (
        <div className="activity-feed-head">
          <h2>{title}</h2>
        </div>
      ) : null}
      {events.length === 0 ? (
        <p className="muted">{emptyMessage}</p>
      ) : (
        <ul className="activity-list">
          {events.map((e) => (
            <li key={e.id} className="activity-item">
              <div className="activity-meta">
                <span className="badge" title={e.event_type}>{activityLabel(e.event_type)}</span>
                <time dateTime={e.created_at}>{formatWhen(e.created_at)}</time>
              </div>
              <div className="activity-summary">{e.summary}</div>
              {showProject && e.project_id ? (
                <Link
                  className="activity-project"
                  to={`/projects/${e.project_id}`}
                >
                  {e.project_name ?? e.project_id}
                </Link>
              ) : null}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
