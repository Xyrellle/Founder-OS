import { useEffect, useMemo, useState } from "react";
import type { FormEvent } from "react";
import { Link, useSearchParams } from "react-router-dom";
import PremiumSearchField from "../components/PremiumSearchField";
import { fetchProjects, fetchSearch } from "../lib/api";
import {
  SEARCH_RESULT_TYPES,
  highlightSegments,
  type SearchResultDTO,
} from "../lib/search";
import type { ProjectDTO } from "../lib/validation";

const PRIMARY_TYPES = ["project", "task", "note", "prompt"] as const;
const ADVANCED_TYPES = ["decision", "checkpoint", "link"] as const;

const TYPE_LABELS: Record<(typeof SEARCH_RESULT_TYPES)[number], string> = {
  project: "Project",
  task: "Task",
  note: "Note",
  prompt: "Prompt",
  decision: "Decision",
  checkpoint: "Checkpoint",
  link: "Update",
};

function resultTypeLabel(type: SearchResultDTO["type"]): string {
  if (type === "link") return "Update";
  return TYPE_LABELS[type] ?? type;
}

export default function SearchPage() {
  const [params, setParams] = useSearchParams();
  const initialQ = params.get("q") ?? "";
  const initialType = params.get("type") ?? "";
  const initialProjectId = params.get("projectId") ?? "";

  const [q, setQ] = useState(initialQ);
  const [type, setType] = useState(initialType);
  const [projectId, setProjectId] = useState(initialProjectId);
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [results, setResults] = useState<SearchResultDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [showAdvanced, setShowAdvanced] = useState(
    () =>
      ADVANCED_TYPES.includes(
        initialType as (typeof ADVANCED_TYPES)[number],
      ),
  );

  useEffect(() => {
    let cancelled = false;
    fetchProjects()
      .then((data) => {
        if (!cancelled) setProjects(data);
      })
      .catch(() => {
        /* project filter is optional */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const activeQuery = useMemo(
    () => ({
      q: params.get("q") ?? "",
      type: params.get("type") ?? "",
      projectId: params.get("projectId") ?? "",
    }),
    [params],
  );

  useEffect(() => {
    setQ(activeQuery.q);
    setType(activeQuery.type);
    setProjectId(activeQuery.projectId);
  }, [activeQuery.q, activeQuery.type, activeQuery.projectId]);

  useEffect(() => {
    if (!activeQuery.q.trim()) {
      setResults([]);
      setError(null);
      setLoading(false);
      return;
    }
    let cancelled = false;
    setLoading(true);
    setError(null);
    fetchSearch({
      q: activeQuery.q,
      type: activeQuery.type || undefined,
      projectId: activeQuery.projectId || undefined,
    })
      .then((data) => {
        if (!cancelled) {
          // Hide decision/checkpoint from default "all" results unless advanced filter
          const filtered =
            activeQuery.type || showAdvanced
              ? data
              : data.filter(
                  (r) => r.type !== "decision" && r.type !== "checkpoint",
                );
          setResults(filtered);
          setLoading(false);
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setResults(null);
          setError(err instanceof Error ? err.message : "Search failed");
          setLoading(false);
        }
      });
    return () => {
      cancelled = true;
    };
  }, [activeQuery, showAdvanced]);

  function onSubmit(e: FormEvent) {
    e.preventDefault();
    const next = new URLSearchParams();
    if (q.trim()) next.set("q", q.trim());
    if (type) next.set("type", type);
    if (projectId) next.set("projectId", projectId);
    setParams(next);
  }

  return (
    <>
      <div className="page-header">
        <div>
          <h1>Search</h1>
          <p className="page-subtitle">
            Find projects, tasks, notes, prompts, and updates.
          </p>
        </div>
      </div>

      <form className="card search-form elevated accent-neon-surface search-panel" onSubmit={onSubmit}>
        <div className="form-row">
          <label htmlFor="search-q">Query</label>
          <PremiumSearchField mode="page" autoFocus className="search-page-premium" />
        </div>
        <div className="form-row two-col">
          <div className="form-row">
            <label htmlFor="search-type">Advanced type</label>
            <select
              id="search-type"
              value={type}
              onChange={(e) => setType(e.target.value)}
            >
              <option value="">All types</option>
              {PRIMARY_TYPES.map((t) => (
                <option key={t} value={t}>
                  {TYPE_LABELS[t]}
                </option>
              ))}
              <option value="link">Update</option>
              {showAdvanced
                ? ADVANCED_TYPES.filter((t) => t !== "link").map((t) => (
                    <option key={t} value={t}>
                      {TYPE_LABELS[t]} (advanced)
                    </option>
                  ))
                : null}
            </select>
          </div>
          <div className="form-row">
            <label htmlFor="search-project">Project</label>
            <select
              id="search-project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
            >
              <option value="">All projects</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary">
            Search
          </button>
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setShowAdvanced((v) => !v)}
          >
            {showAdvanced ? "Hide advanced" : "Advanced"}
          </button>
        </div>
      </form>

      {error ? <div className="error-banner">{error}</div> : null}
      {loading ? <div className="loading">Searching…</div> : null}

      {!loading && !error && results && results.length === 0 ? (
        <div className="empty-state">
          {activeQuery.q.trim()
            ? "No matches."
            : "Enter a query to search."}
        </div>
      ) : null}

      {!loading && results && results.length > 0 ? (
        <ul className="search-results item-list">
          {results.map((r, i) => (
            <li key={`${r.type}-${r.projectId}-${r.href}-${i}`} className="card">
              <div className="item-card-head">
                <div>
                  <span className="badge">{resultTypeLabel(r.type)}</span>{" "}
                  <Link to={r.href}>
                    {highlightSegments(r.title, activeQuery.q).map((seg, j) =>
                      seg.hit ? (
                        <mark key={j} className="search-hit">
                          {seg.text}
                        </mark>
                      ) : (
                        <span key={j}>{seg.text}</span>
                      ),
                    )}
                  </Link>
                </div>
                {r.projectId ? (
                  <Link className="muted" to={`/projects/${r.projectId}`}>
                    {r.projectName}
                  </Link>
                ) : (
                  <span className="muted">{r.projectName}</span>
                )}
              </div>
              {r.snippet ? (
                <p className="item-body muted">
                  {highlightSegments(r.snippet, activeQuery.q).map((seg, j) =>
                    seg.hit ? (
                      <mark key={j} className="search-hit">
                        {seg.text}
                      </mark>
                    ) : (
                      <span key={j}>{seg.text}</span>
                    ),
                  )}
                </p>
              ) : null}
            </li>
          ))}
        </ul>
      ) : null}
    </>
  );
}
