import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ImportProjectFileModal from "../components/ImportProjectFileModal";
import ProjectCard from "../components/ProjectCard";
import { IconPlus } from "../components/NavIcons";
import { fetchProjects } from "../lib/api";
import {
  DEFAULT_LIBRARY_FILTERS,
  LIBRARY_LIFECYCLE_FILTER_LABELS,
  LIBRARY_LIFECYCLE_FILTERS,
  filterAndSortProjects,
  hasActiveLibraryFilters,
  type LibraryLifecycleFilter,
  type ProjectLibraryFilters,
} from "../lib/projectLibrary";
import type { ProjectDTO } from "../lib/validation";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ProjectLibraryFilters>(
    DEFAULT_LIBRARY_FILTERS,
  );
  const [importOpen, setImportOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;
    fetchProjects({ includeArchive: true })
      .then((list) => {
        if (!cancelled) setProjects(list);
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

  const visible = useMemo(() => {
    if (!projects) return [];
    return filterAndSortProjects(projects, filters, "updated_desc");
  }, [projects, filters]);

  const filtered = hasActiveLibraryFilters(filters);

  function updateFilter<K extends keyof ProjectLibraryFilters>(
    key: K,
    value: ProjectLibraryFilters[K],
  ) {
    setFilters((f) => ({ ...f, [key]: value }));
  }

  function clearFilters() {
    setFilters(DEFAULT_LIBRARY_FILTERS);
  }

  if (error && !projects) {
    return <div className="error-banner">{error}</div>;
  }

  if (!projects) {
    return <div className="loading">Loading projects…</div>;
  }

  return (
    <>
      <div className="page-header projects-page-header">
        <div>
          <h1>
            All <span className="accent-word">projects</span>
          </h1>
          <p className="page-subtitle">
            All your current projects and future plans.
          </p>
        </div>
        <div className="form-actions">
          <button
            type="button"
            className="btn"
            onClick={() => setImportOpen(true)}
          >
            Import
          </button>
          <Link to="/projects/new" className="btn btn-primary btn-glow">
            <IconPlus /> New Project
          </Link>
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}

      <div className="library-controls glass-panel" role="search">
        <div className="library-controls-row library-controls-simple">
          <div className="form-row library-search">
            <label htmlFor="library-q" className="sr-only">
              Search
            </label>
            <input
              id="library-q"
              type="search"
              placeholder="Search name, goal, next step…"
              value={filters.query}
              onChange={(e) => updateFilter("query", e.target.value)}
              autoComplete="off"
            />
          </div>
        </div>

        <div
          className="filter-chip-row"
          role="group"
          aria-label="Filter by status"
        >
          {LIBRARY_LIFECYCLE_FILTERS.map((v) => {
            const active = filters.lifecycle === v;
            return (
              <button
                key={v}
                type="button"
                className={`filter-chip${active ? " active" : ""}`}
                aria-pressed={active}
                onClick={() => updateFilter("lifecycle", v as LibraryLifecycleFilter)}
              >
                {LIBRARY_LIFECYCLE_FILTER_LABELS[v]}
              </button>
            );
          })}
        </div>

        <div className="library-controls-meta">
          <span className="muted">Showing {visible.length}</span>
          <label className="library-archive-toggle muted">
            <input
              type="checkbox"
              checked={filters.includeArchive}
              onChange={(e) => updateFilter("includeArchive", e.target.checked)}
            />{" "}
            View archived
          </label>
          {filtered ? (
            <button type="button" className="btn btn-sm" onClick={clearFilters}>
              Reset
            </button>
          ) : null}
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="empty-state glass-panel">
          <p>No projects yet.</p>
          <p className="muted">
            Create a project to track goal, current state, next step, and tasks.
          </p>
          <Link to="/projects/new" className="btn btn-primary btn-glow">
            Create your first project
          </Link>
        </div>
      ) : visible.length === 0 ? (
        <div className="empty-state glass-panel">
          <p>No projects match these filters.</p>
          <button type="button" className="btn" onClick={clearFilters}>
            Reset filters
          </button>
        </div>
      ) : (
        <div className="project-card-grid project-card-grid--library" aria-label="Projects">
          {visible.map((p) => (
            <ProjectCard key={p.id} project={p} />
          ))}
        </div>
      )}
      <ImportProjectFileModal
        open={importOpen}
        onClose={() => setImportOpen(false)}
        onApplied={async () => {
          const list = await fetchProjects({ includeArchive: true });
          setProjects(list);
        }}
      />
    </>
  );
}

