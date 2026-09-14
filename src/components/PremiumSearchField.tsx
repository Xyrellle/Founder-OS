import { useEffect, useMemo, useState } from "react";
import { useLocation, useNavigate, useSearchParams } from "react-router-dom";
import { IconSearch } from "./NavIcons";
import FounderSelect, { type FounderSelectOption } from "./FounderSelect";

export type SearchScope = "" | "project" | "task" | "note" | "prompt";

const SCOPE_OPTIONS: FounderSelectOption[] = [
  { value: "", label: "All" },
  { value: "project", label: "Projects" },
  { value: "task", label: "Tasks" },
  { value: "note", label: "Notes" },
  { value: "prompt", label: "Prompts" },
];

function parseScope(value: string | null): SearchScope {
  if (
    value === "project" ||
    value === "task" ||
    value === "note" ||
    value === "prompt"
  ) {
    return value;
  }
  return "";
}

type PremiumSearchFieldProps = {
  /** Optional class on the outer shell */
  className?: string;
  /** Auto-focus the input (Search page) */
  autoFocus?: boolean;
  /** When true, sync scope/query to URL via setSearchParams (Search page form) */
  mode?: "topbar" | "page";
};

/**
 * Premium Search — Founder-token luminous field.
 * Animated Accent perimeter · search icon left · scope filter right.
 * Works with existing /search architecture. Cmd+K stays separate.
 */
export default function PremiumSearchField({
  className = "",
  autoFocus = false,
  mode = "topbar",
}: PremiumSearchFieldProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const [params, setParams] = useSearchParams();
  const onSearchRoute = location.pathname.startsWith("/search");

  const [query, setQuery] = useState(() => {
    if (typeof window === "undefined") return "";
    if (!onSearchRoute && mode === "topbar") return "";
    return params.get("q") ?? "";
  });
  const [scope, setScope] = useState<SearchScope>(() =>
    parseScope(params.get("type")),
  );

  useEffect(() => {
    if (mode === "topbar" && !onSearchRoute) {
      setQuery("");
      return;
    }
    setQuery(params.get("q") ?? "");
    setScope(parseScope(params.get("type")));
  }, [mode, onSearchRoute, params]);

  const shellClass = useMemo(
    () =>
      `premium-search topbar-search${className ? ` ${className}` : ""}`,
    [className],
  );

  function commit(nextQ: string, nextScope: SearchScope, replace: boolean) {
    const q = nextQ.trim();
    if (mode === "page") {
      const next = new URLSearchParams();
      if (q) next.set("q", q);
      if (nextScope) next.set("type", nextScope);
      const projectId = params.get("projectId");
      if (projectId) next.set("projectId", projectId);
      setParams(next, { replace });
      return;
    }
    const qs = new URLSearchParams();
    if (q) qs.set("q", q);
    if (nextScope) qs.set("type", nextScope);
    const path = qs.toString() ? `/search?${qs}` : "/search";
    navigate(path, { replace: replace && onSearchRoute });
  }

  function onScopeChange(value: string) {
    const next = parseScope(value);
    setScope(next);
    if (onSearchRoute || mode === "page") {
      commit(query, next, true);
    }
  }

  return (
    <div className={shellClass} role="search">
      <span className="premium-search-perimeter" aria-hidden="true" />
      <span className="topbar-search-glow premium-search-glow" aria-hidden="true" />
      <IconSearch className="topbar-search-icon premium-search-icon" />
      <input
        type="search"
        name="q"
        className="topbar-search-input premium-search-input"
        placeholder="Search projects, tasks, notes, prompts…"
        aria-label="Search"
        value={query}
        autoFocus={autoFocus}
        onFocus={() => {
          if (mode === "topbar" && !onSearchRoute) {
            commit(query, scope, false);
          }
        }}
        onChange={(e) => {
          const v = e.target.value;
          setQuery(v);
          if (mode === "topbar") {
            commit(v, scope, onSearchRoute);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") {
            e.preventDefault();
            commit(query, scope, false);
          }
        }}
      />
      <div className="premium-search-filter">
        <FounderSelect
          aria-label="Search filter"
          value={scope}
          options={SCOPE_OPTIONS}
          onChange={onScopeChange}
          className="premium-search-scope"
        />
      </div>
    </div>
  );
}
