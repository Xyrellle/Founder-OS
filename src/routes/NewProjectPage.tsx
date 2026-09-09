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
            Guided create — defaults to Planning, Normal priority, and no
            attention flag. Pause and Close stay on dedicated actions after
            create.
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
