import { useNavigate } from "react-router-dom";
import ProjectForm, { type ProjectFormValues } from "../components/ProjectForm";
import { createProject } from "../lib/api";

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
          <p className="muted">Create a Phase 1 project record.</p>
        </div>
      </div>
      <ProjectForm
        submitLabel="Create project"
        onSubmit={handleSubmit}
        onCancel={() => navigate("/")}
      />
    </>
  );
}
