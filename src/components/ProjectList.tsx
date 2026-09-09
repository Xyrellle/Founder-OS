import type { ProjectDTO } from "../lib/validation";
import DashboardProjectRow from "./DashboardProjectRow";

type ProjectListProps = {
  projects: ProjectDTO[];
  emptyMessage?: string;
  showBlocker?: boolean;
  compact?: boolean;
};

export default function ProjectList({
  projects,
  emptyMessage = "No projects in this section.",
  showBlocker = false,
  compact = false,
}: ProjectListProps) {
  if (projects.length === 0) {
    return <div className="empty-state empty-state-compact">{emptyMessage}</div>;
  }

  return (
    <div className="project-list">
      {projects.map((p) => (
        <DashboardProjectRow
          key={p.id}
          project={p}
          showBlocker={showBlocker}
          compact={compact}
        />
      ))}
    </div>
  );
}
