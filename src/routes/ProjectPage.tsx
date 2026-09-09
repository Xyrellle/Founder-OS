import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import ProjectForm, { type ProjectFormValues } from "../components/ProjectForm";
import { fetchProject, updateProject } from "../lib/api";
import type { ProjectDTO } from "../lib/validation";

export default function ProjectPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [project, setProject] = useState<ProjectDTO | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [savedAt, setSavedAt] = useState<string | null>(null);

  useEffect(() => {
    if (!id) return;
    let cancelled = false;
    fetchProject(id)
      .then((data) => {
        if (!cancelled) setProject(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [id]);

  async function handleSubmit(values: ProjectFormValues) {
    if (!id) return;
    const updated = await updateProject(id, {
      ...values,
      category: values.category || null,
    });
    setProject(updated);
    setSavedAt(new Date().toLocaleTimeString());
  }

  if (error) {
    return <div className="error-banner">{error}</div>;
  }

  if (!project) {
    return <div className="loading">Loading project…</div>;
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>{project.name}</h1>
          <p className="muted">
            ID <code>{project.id}</code>
            {savedAt ? ` · Saved ${savedAt}` : null}
          </p>
        </div>
        <button type="button" className="btn" onClick={() => navigate("/")}>
          Back to list
        </button>
      </div>
      <ProjectForm
        key={project.updated_at}
        initial={project}
        submitLabel="Save changes"
        onSubmit={handleSubmit}
        onCancel={() => navigate("/")}
      />
      <p className="muted" style={{ marginTop: "1rem" }}>
        paused_at: {project.paused_at ?? "—"} · closed_at:{" "}
        {project.closed_at ?? "—"} · updated: {project.updated_at}
      </p>
    </>
  );
}
