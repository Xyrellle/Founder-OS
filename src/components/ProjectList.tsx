import { Link } from "react-router-dom";
import { LIFECYCLE_LABELS, PRIORITY_LABELS } from "../lib/constants";
import type { ProjectDTO } from "../lib/validation";
import Badge from "./Badge";

type ProjectListProps = {
  projects: ProjectDTO[];
};

function snippet(text: string, max = 120): string {
  const t = text.trim();
  if (!t) return "—";
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

export default function ProjectList({ projects }: ProjectListProps) {
  if (projects.length === 0) {
    return (
      <div className="empty-state">
        No projects yet. Create one to start the Phase 1 vertical slice.
      </div>
    );
  }

  return (
    <div className="project-list">
      {projects.map((p) => (
        <Link key={p.id} to={`/projects/${p.id}`} className="project-row">
          <div>
            <div className="project-row-title">{p.name}</div>
            <div className="project-row-meta">
              <Badge kind="lifecycle" value={p.lifecycle_state}>
                {LIFECYCLE_LABELS[p.lifecycle_state]}
              </Badge>
              <Badge kind="priority" value={p.priority}>
                {PRIORITY_LABELS[p.priority]}
              </Badge>
              {p.needs_attention ? (
                <Badge kind="attention">Needs attention</Badge>
              ) : null}
              {p.category ? <Badge>{p.category}</Badge> : null}
            </div>
            <div className="project-row-next">
              <span className="muted">Next:</span> {snippet(p.next_action)}
            </div>
          </div>
        </Link>
      ))}
    </div>
  );
}
