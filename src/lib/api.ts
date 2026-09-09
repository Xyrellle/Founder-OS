import type { CreateProjectInput, ProjectDTO, UpdateProjectInput } from "./validation";

async function parseJson<T>(res: Response): Promise<T> {
  const data: unknown = await res.json();
  if (!res.ok) {
    const message =
      typeof data === "object" &&
      data !== null &&
      "error" in data &&
      typeof (data as { error: unknown }).error === "string"
        ? (data as { error: string }).error
        : `Request failed (${res.status})`;
    throw new Error(message);
  }
  return data as T;
}

export async function fetchProjects(): Promise<ProjectDTO[]> {
  const res = await fetch("/api/projects");
  const data = await parseJson<{ projects: ProjectDTO[] }>(res);
  return data.projects;
}

export async function fetchProject(id: string): Promise<ProjectDTO> {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`);
  const data = await parseJson<{ project: ProjectDTO }>(res);
  return data.project;
}

export async function createProject(
  input: CreateProjectInput,
): Promise<ProjectDTO> {
  const res = await fetch("/api/projects", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ project: ProjectDTO }>(res);
  return data.project;
}

export async function updateProject(
  id: string,
  input: UpdateProjectInput,
): Promise<ProjectDTO> {
  const res = await fetch(`/api/projects/${encodeURIComponent(id)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ project: ProjectDTO }>(res);
  return data.project;
}

export async function fetchHealth(): Promise<{ ok: boolean; service: string }> {
  const res = await fetch("/api/health");
  return parseJson(res);
}
