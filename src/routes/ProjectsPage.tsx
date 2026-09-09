import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ProjectLibraryRow from "../components/ProjectLibraryRow";
import { fetchProjects } from "../lib/api";
import {
  DEFAULT_LIBRARY_FILTERS,
  LIBRARY_ATTENTION_FILTER_LABELS,
  LIBRARY_ATTENTION_FILTERS,
  LIBRARY_LIFECYCLE_FILTER_LABELS,
  LIBRARY_LIFECYCLE_FILTERS,
  LIBRARY_PRIORITY_FILTER_LABELS,
  LIBRARY_PRIORITY_FILTERS,
  LIBRARY_SORT_LABELS,
  LIBRARY_SORTS,
  filterAndSortProjects,
  hasActiveLibraryFilters,
  type LibraryAttentionFilter,
  type LibraryLifecycleFilter,
  type LibraryPriorityFilter,
  type LibrarySort,
  type ProjectLibraryFilters,
} from "../lib/projectLibrary";
import type { ProjectDTO } from "../lib/validation";

export default function ProjectsPage() {
  const [projects, setProjects] = useState<ProjectDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [filters, setFilters] = useState<ProjectLibraryFilters>(
    DEFAULT_LIBRARY_FILTERS,
  );
  const [sort, setSort] = useState<LibrarySort>("updated_desc");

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
    return filterAndSortProjects(projects, filters, sort);
  }, [projects, filters, sort]);

  const filtered = hasActiveLibraryFilters(filters);

  function updateFilter<K extends keyof ProjectLibraryFilters>(
    key: K,
    value: ProjectLibraryFilters[K],
  ) {
    setFilters((f) => ({ ...f, [key]: value }));
  }

  function clearFilters() {
    setFilters(DEFAULT_LIBRARY_FILTERS);
    setSort("updated_desc");
  }

  if (error && !projects) {
    return <div className="error-banner">{error}</div>;
  }

  if (!projects) {
    return <div className="loading">Loading projects…</div>;
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Projects</h1>
          <p className="page-subtitle">
            All your real projects and future plans.
          </p>
        </div>
        <div className="form-actions">
          <Link to="/projects/new" className="btn btn-primary">
            New Project
          </Link>
        </div>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}

      <div className="library-controls card" role="search">
        <div className="library-controls-row">
          <div className="form-row library-search">
            <label htmlFor="library-q">Search</label>
            <input
              id="library-q"
              type="search"
              placeholder="Name, objective, state, next action…"
              value={filters.query}
              onChange={(e) => updateFilter("query", e.target.value)}
              autoComplete="off"
            />
          </div>
          <div className="form-row">
            <label htmlFor="library-lifecycle">Status</label>
            <select
              id="library-lifecycle"
              value={filters.lifecycle}
              onChange={(e) =>
                updateFilter(
                  "lifecycle",
                  e.target.value as LibraryLifecycleFilter,
                )
              }
            >
              {LIBRARY_LIFECYCLE_FILTERS.map((v) => (
                <option key={v} value={v}>
                  {LIBRARY_LIFECYCLE_FILTER_LABELS[v]}
                </option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <label htmlFor="library-attention">Attention</label>
            <select
              id="library-attention"
              value={filters.attention}
              onChange={(e) =>
                updateFilter(
                  "attention",
                  e.target.value as LibraryAttentionFilter,
                )
              }
            >
              {LIBRARY_ATTENTION_FILTERS.map((v) => (
                <option key={v} value={v}>
                  {LIBRARY_ATTENTION_FILTER_LABELS[v]}
                </option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <label htmlFor="library-priority">Priority</label>
            <select
              id="library-priority"
              value={filters.priority}
              onChange={(e) =>
                updateFilter(
                  "priority",
                  e.target.value as LibraryPriorityFilter,
                )
              }
            >
              {LIBRARY_PRIORITY_FILTERS.map((v) => (
                <option key={v} value={v}>
                  {LIBRARY_PRIORITY_FILTER_LABELS[v]}
                </option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <label htmlFor="library-sort">Sort</label>
            <select
              id="library-sort"
              value={sort}
              onChange={(e) => setSort(e.target.value as LibrarySort)}
            >
              {LIBRARY_SORTS.map((v) => (
                <option key={v} value={v}>
                  {LIBRARY_SORT_LABELS[v]}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="library-controls-meta">
          <span className="muted">
            Showing {visible.length}
            {filters.includeArchive ? ` of ${projects.length}` : null}
          </span>
          <label className="library-archive-toggle muted">
            <input
              type="checkbox"
              checked={filters.includeArchive}
              onChange={(e) => updateFilter("includeArchive", e.target.checked)}
            />{" "}
            Show archived / development history
          </label>
          {filtered || sort !== "updated_desc" ? (
            <button type="button" className="btn btn-sm" onClick={clearFilters}>
              Reset filters
            </button>
          ) : null}
        </div>
      </div>

      {projects.length === 0 ? (
        <div className="empty-state card">
          <p>Projects is your inventory of real work and future plans.</p>
          <p className="muted">
            Create a project to track current state, next action, notes, and
            decisions — then return here anytime.
          </p>
          <Link to="/projects/new" className="btn btn-primary">
            Create your first project
          </Link>
        </div>
      ) : visible.length === 0 ? (
        <div className="empty-state card">
          <p>No projects match these filters.</p>
          <p className="muted">Try clearing search or widening status.</p>
          <button type="button" className="btn" onClick={clearFilters}>
            Reset filters
          </button>
        </div>
      ) : (
        <div className="project-list library-list" aria-label="Project library">
          {visible.map((p) => (
            <ProjectLibraryRow key={p.id} project={p} />
          ))}
        </div>
      )}
    </>
  );
}
