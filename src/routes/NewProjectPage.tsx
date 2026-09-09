import { useNavigate } from "react-router-dom";
import ProjectForm, { type ProjectFormValues } from "../components/ProjectForm";
import { createProject } from "../lib/api";
import { CREATE_PROJECT_DEFAULTS } from "../lib/projectLibrary";

export default function NewProjectPage() {
  const navigate = useNavigate();

  async function handleSubmit(values: ProjectFormValues) {
    const project = await createProject({
      ...values,
      category: values.category || null,
    });
    navigate(`/projects/${project.id}`);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>New project</h1>
          <p className="page-subtitle">
            Answer a few questions to start. Advanced fields stay under More
            options — defaults Planning, Normal, no attention flag.
          </p>
        </div>
      </div>
      <ProjectForm
        mode="create"
        initial={CREATE_PROJECT_DEFAULTS}
        submitLabel="Create project"
        onSubmit={handleSubmit}
        onCancel={() => navigate("/projects")}
        excludeLifecycle={["PAUSED", "CLOSED"]}
      />
    </>
  );
}
