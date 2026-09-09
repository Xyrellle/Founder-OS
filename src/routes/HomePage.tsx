import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ActivityFeed from "../components/ActivityFeed";
import ProjectList from "../components/ProjectList";
import { fetchActivity, fetchProjects } from "../lib/api";
import type { ActivityEventDTO } from "../lib/activity";
import type { ProjectDTO } from "../lib/validation";

export default function HomePage() {
  const [projects, setProjects] = useState<ProjectDTO[] | null>(null);
  const [activity, setActivity] = useState<ActivityEventDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    Promise.all([fetchProjects(), fetchActivity({ limit: 8 })])
      .then(([projectData, activityData]) => {
        if (!cancelled) {
          setProjects(projectData);
          setActivity(activityData);
        }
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

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Projects</h1>
          <p className="muted">Operational list — lifecycle, priority, next action.</p>
        </div>
        <Link to="/projects/new" className="btn btn-primary">
          New project
        </Link>
      </div>
      {error ? <div className="error-banner">{error}</div> : null}
      {projects === null && !error ? (
        <div className="loading">Loading projects…</div>
      ) : null}
      {projects ? <ProjectList projects={projects} /> : null}
      {activity ? (
        <div className="home-activity">
          <ActivityFeed events={activity} compact showProject />
        </div>
      ) : null}
    </>
  );
}
