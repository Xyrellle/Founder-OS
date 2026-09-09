import { useMemo, useState } from "react";
import type { ActivityEventDTO } from "../lib/activity";
import {
  ACTIVITY_FILTER_CHIPS,
  activityIcon,
  activityLabel,
  filterActivityByChip,
  formatActivityTime,
  groupActivityByDay,
  isCheckpointEvent,
  timelineEventsAfterLatest,
  type ActivityFilterChip,
} from "../lib/activityLabels";

const INITIAL_VISIBLE = 15;
const PAGE_SIZE = 15;

type ProjectUpdatesPanelProps = {
  events: ActivityEventDTO[];
};

export default function ProjectUpdatesPanel({
  events,
}: ProjectUpdatesPanelProps) {
  const [chip, setChip] = useState<ActivityFilterChip>("All");
  const [visible, setVisible] = useState(INITIAL_VISIBLE);

  const filtered = useMemo(
    () => filterActivityByChip(events, chip),
    [events, chip],
  );

  const latest = filtered[0] ?? null;
  const timelineEvents = useMemo(
    () => timelineEventsAfterLatest(filtered),
    [filtered],
  );
  const shown = timelineEvents.slice(0, visible);
  const groups = useMemo(() => groupActivityByDay(shown), [shown]);
  const hasOlder = visible < timelineEvents.length;

  function onChip(next: ActivityFilterChip) {
    setChip(next);
    setVisible(INITIAL_VISIBLE);
  }

  if (events.length === 0) {
    return (
      <div className="project-updates card panel-card">
        <div className="empty-state">
          <p>
            <strong>No updates yet</strong>
          </p>
          <p className="muted">
            Saves, checkpoints, tasks, and status changes will show up here.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="project-updates panel-stack">
      <div className="updates-filter-chips" role="toolbar" aria-label="Filter updates">
        {ACTIVITY_FILTER_CHIPS.map((c) => (
          <button
            key={c}
            type="button"
            className={`chip${chip === c ? " active" : ""}`}
            aria-pressed={chip === c}
            onClick={() => onChip(c)}
          >
            {c}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="empty-state empty-state-compact">
          No {chip.toLowerCase()} updates in this window.
        </div>
      ) : (
        <>
          {latest ? (
            <section
              className={`card latest-update-card${
                isCheckpointEvent(latest.event_type) ? " is-milestone" : ""
              }`}
              aria-label="Latest update"
            >
              <div className="latest-update-kicker muted">Latest update</div>
              <div className="latest-update-head">
                <span className="activity-icon" aria-hidden="true">
                  {activityIcon(latest.event_type)}
                </span>
                <span className="badge activity-event-label">{activityLabel(latest.event_type)}</span>
                <time dateTime={latest.created_at} className="muted">
                  {formatActivityTime(latest.created_at)}
                </time>
              </div>
              <p className="latest-update-summary">{latest.summary}</p>
            </section>
          ) : null}

          {timelineEvents.length > 0 ? (
          <div className="updates-timeline" aria-label="Update timeline">
            {groups.map((g) => (
              <section key={g.key} className="timeline-day-group">
                <h3 className="timeline-day-label">{g.label}</h3>
                <ul className="timeline-list">
                  {g.events.map((e) => {
                    const milestone = isCheckpointEvent(e.event_type);
                    return (
                      <li
                        key={e.id}
                        className={`timeline-item${
                          milestone ? " timeline-milestone" : ""
                        }`}
                      >
                        <div className="timeline-rail" aria-hidden="true">
                          <span className="timeline-dot">
                            {activityIcon(e.event_type)}
                          </span>
                        </div>
                        <div
                          className={`timeline-card${
                            milestone ? " card is-milestone" : ""
                          }`}
                        >
                          <div className="timeline-meta">
                            <span className="badge activity-event-label">
                              {activityLabel(e.event_type)}
                            </span>
                            <time dateTime={e.created_at} className="muted">
                              {formatActivityTime(e.created_at)}
                            </time>
                          </div>
                          <div className="timeline-summary">{e.summary}</div>
                          {milestone ? (
                            <div className="timeline-milestone-tag muted">
                              Milestone
                            </div>
                          ) : null}
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </section>
            ))}
          </div>
          ) : null}

          {hasOlder ? (
            <div className="form-actions">
              <button
                type="button"
                className="btn"
                onClick={() => setVisible((v) => v + PAGE_SIZE)}
              >
                Load older
              </button>
              <span className="muted">
                Showing {shown.length} of {timelineEvents.length}
              </span>
            </div>
          ) : null}
        </>
      )}
    </div>
  );
}
