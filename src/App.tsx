import { useEffect, useMemo, type ReactNode } from "react";
import {
  NavLink,
  Route,
  Routes,
  useLocation,
  useNavigate,
} from "react-router-dom";
import {
  BrandMark,
  IconHome,
  IconNotes,
  IconPlus,
  IconProjects,
  IconResume,
  IconSearch,
  IconSettings,
  IconTasks,
} from "./components/NavIcons";
import HomePage from "./routes/HomePage";
import NewProjectPage from "./routes/NewProjectPage";
import NotesPage from "./routes/NotesPage";
import ProjectsPage from "./routes/ProjectsPage";
import ProjectPage from "./routes/ProjectPage";
import ResumeCenterPage from "./routes/ResumeCenterPage";
import SearchPage from "./routes/SearchPage";
import SettingsPage from "./routes/SettingsPage";
import TasksPage from "./routes/TasksPage";
import ThemeToggle from "./components/ThemeToggle";

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest("[contenteditable='true']"));
}

function focusSearchInput() {
  window.setTimeout(() => {
    const input = document.querySelector<HTMLInputElement>(
      'input[name="q"], input[type="search"], .search-form input, .topbar-search-input',
    );
    input?.focus();
    input?.select();
  }, 0);
}

function SearchShortcut() {
  const navigate = useNavigate();

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented || e.altKey) return;

      const metaK =
        (e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey);
      const slash =
        e.key === "/" && !e.metaKey && !e.ctrlKey && !isEditableTarget(e.target);

      if (!metaK && !slash) return;

      e.preventDefault();
      navigate("/search");
      focusSearchInput();
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  return null;
}

function shortcutHint(): string {
  if (typeof navigator !== "undefined") {
    const platform = navigator.platform || "";
    const ua = navigator.userAgent || "";
    if (/Mac|iPhone|iPad|iPod/i.test(platform) || /Mac OS/i.test(ua)) {
      return "⌘K";
    }
  }
  return "Ctrl+K";
}

type NavItem = {
  to: string;
  label: string;
  end?: boolean;
  icon: ReactNode;
  /** Optional hover/title hint — no permanent clutter. */
  title?: string;
  /** Custom active check; when omitted, NavLink default is used. */
  match?: (pathname: string) => boolean;
};

function AppSidebar() {
  const { pathname } = useLocation();

  const items: NavItem[] = useMemo(
    () => [
      {
        to: "/",
        label: "Home",
        end: true,
        icon: <IconHome />,
        title: "Daily command center",
        match: (p) => p === "/",
      },
      {
        to: "/projects",
        label: "Projects",
        end: false,
        icon: <IconProjects />,
        title: "Full project inventory",
        // Active on library + detail/new; Home stays exclusive on "/".
        match: (p) => p === "/projects" || p.startsWith("/projects/"),
      },
      {
        to: "/tasks",
        label: "Tasks",
        icon: <IconTasks />,
        title: "Open work across projects",
        match: (p) => p === "/tasks" || p.startsWith("/tasks/"),
      },
      {
        to: "/notes",
        label: "Notes",
        icon: <IconNotes />,
        title: "Notes across projects",
        match: (p) => p === "/notes" || p.startsWith("/notes/"),
      },
      {
        to: "/resume",
        label: "Resume Center",
        icon: <IconResume />,
        title: "Paused projects with checkpoints",
        match: (p) => p === "/resume" || p.startsWith("/resume/"),
      },
      {
        to: "/search",
        label: "Search",
        icon: <IconSearch />,
        title: "Search projects, notes, decisions",
        match: (p) => p === "/search" || p.startsWith("/search/"),
      },
      {
        to: "/settings",
        label: "Settings",
        icon: <IconSettings />,
        title: "Backup and export",
        match: (p) => p === "/settings" || p.startsWith("/settings/"),
      },
    ],
    [],
  );

  return (
    <aside className="app-sidebar" aria-label="Primary">
      <NavLink to="/" className="sidebar-brand" end>
        <BrandMark className="sidebar-brand-mark" />
        <span className="sidebar-brand-text">Founder OS</span>
      </NavLink>

      <nav className="sidebar-nav">
        <ul className="sidebar-nav-list">
          {items.map((item) => {
            const active = item.match ? item.match(pathname) : false;
            return (
              <li key={item.label}>
                <NavLink
                  to={item.to}
                  end={item.end}
                  className={`sidebar-link${active ? " active" : ""}`}
                  aria-current={active ? "page" : undefined}
                  title={item.title}
                >
                  <span className="sidebar-link-icon" aria-hidden="true">
                    {item.icon}
                  </span>
                  <span className="sidebar-link-label">{item.label}</span>
                </NavLink>
              </li>
            );
          })}
        </ul>
      </nav>

      <div className="sidebar-footer">
        <NavLink to="/projects/new" className="sidebar-new-project">
          <IconPlus />
          <span>New Project</span>
        </NavLink>
      </div>
    </aside>
  );
}

function TopUtilityBar() {
  const navigate = useNavigate();
  const hint = shortcutHint();

  function goSearch() {
    navigate("/search");
    focusSearchInput();
  }

  return (
    <header className="top-utility-bar">
      <button
        type="button"
        className="topbar-search"
        onClick={goSearch}
        aria-label="Open search"
      >
        <span className="topbar-search-glow" aria-hidden="true" />
        <IconSearch className="topbar-search-icon" />
        <span className="topbar-search-placeholder">
          Search projects, notes, decisions…
        </span>
        <kbd className="topbar-kbd">{hint}</kbd>
      </button>

      <div className="topbar-trailing">
        <ThemeToggle />
        <div className="topbar-identity" title="Founder">
          <span className="topbar-avatar" aria-hidden="true">
            F
          </span>
          <span className="topbar-identity-text">Founder</span>
        </div>
      </div>
    </header>
  );
}

function MobileTopNav() {
  const { pathname } = useLocation();
  const projectsActive =
    pathname === "/projects" || pathname.startsWith("/projects/");
  const homeActive = pathname === "/";

  return (
    <header className="mobile-top-nav">
      <NavLink to="/" className="sidebar-brand mobile-brand" end>
        <BrandMark />
        <span className="sidebar-brand-text">Founder OS</span>
      </NavLink>
      <nav aria-label="Primary">
        <ul className="mobile-nav-links">
          <li>
            <NavLink
              to="/"
              end
              className={homeActive ? "active" : undefined}
              aria-current={homeActive ? "page" : undefined}
            >
              Home
            </NavLink>
          </li>
          <li>
            <NavLink
              to="/projects"
              className={projectsActive ? "active" : undefined}
              aria-current={projectsActive ? "page" : undefined}
            >
              Projects
            </NavLink>
          </li>
          <li>
            <NavLink to="/tasks">Tasks</NavLink>
          </li>
          <li>
            <NavLink to="/resume">Resume</NavLink>
          </li>
          <li>
            <NavLink to="/search">Search</NavLink>
          </li>
          <li className="mobile-nav-overflow">
            <details className="mobile-more">
              <summary>More</summary>
              <div className="mobile-more-menu">
                <NavLink to="/notes">Notes</NavLink>
                <NavLink to="/settings">Settings</NavLink>
                <NavLink to="/projects/new">New Project</NavLink>
              </div>
            </details>
          </li>
          <li>
            <NavLink to="/projects/new" className="mobile-new-project">
              New
            </NavLink>
          </li>
        </ul>
      </nav>
    </header>
  );
}

export default function App() {
  return (
    <div className="app-shell">
      <div className="app-glow" aria-hidden="true" />
      <AppSidebar />
      <div className="app-frame">
        <MobileTopNav />
        <TopUtilityBar />
        <SearchShortcut />
        <main className="main">
          <div className="main-inner">
            <Routes>
              <Route path="/" element={<HomePage />} />
              <Route path="/projects" element={<ProjectsPage />} />
              <Route path="/projects/new" element={<NewProjectPage />} />
              <Route path="/projects/:id" element={<ProjectPage />} />
              <Route path="/tasks" element={<TasksPage />} />
              <Route path="/notes" element={<NotesPage />} />
              <Route path="/resume" element={<ResumeCenterPage />} />
              <Route path="/search" element={<SearchPage />} />
              <Route path="/settings" element={<SettingsPage />} />
            </Routes>
          </div>
        </main>
      </div>
    </div>
  );
}
