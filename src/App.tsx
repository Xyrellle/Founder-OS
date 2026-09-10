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
  IconProjects,
  IconSearch,
  IconSettings,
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

function formatTopbarDate(d = new Date()): string {
  return d.toLocaleDateString(undefined, {
    weekday: "short",
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function timeGreeting(): string {
  const hour = new Date().getHours();
  if (hour < 12) return "Good morning";
  if (hour < 18) return "Good afternoon";
  return "Good evening";
}

type NavItem = {
  to: string;
  label: string;
  end?: boolean;
  icon: ReactNode;
  title?: string;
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
        title: "Home",
        match: (p) => p === "/",
      },
      {
        to: "/projects",
        label: "Projects",
        end: false,
        icon: <IconProjects />,
        title: "All projects",
        match: (p) => p === "/projects" || p.startsWith("/projects/"),
      },
      {
        to: "/search",
        label: "Search",
        icon: <IconSearch />,
        title: "Search projects, tasks, notes, updates",
        match: (p) => p === "/search" || p.startsWith("/search/"),
      },
      {
        to: "/settings",
        label: "Settings",
        icon: <IconSettings />,
        title: "Appearance and data",
        match: (p) => p === "/settings" || p.startsWith("/settings/"),
      },
    ],
    [],
  );

  return (
    <aside className="app-sidebar" aria-label="Primary">
      <div className="sidebar-panel">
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

        <div className="sidebar-atmosphere" aria-hidden="true">
          <div className="sidebar-atmosphere-fade" />
          <blockquote className="sidebar-quote">
            A clearer mind builds a brighter future.
          </blockquote>
          <div className="sidebar-quote-rule" />
          <ul className="sidebar-values">
            <li>IDEAS</li>
            <li>PROGRESS</li>
            <li>A BETTER YOU</li>
          </ul>
        </div>
      </div>
    </aside>
  );
}

function TopUtilityBar() {
  const navigate = useNavigate();
  const hint = shortcutHint();
  const dateLabel = useMemo(() => formatTopbarDate(), []);
  const greeting = useMemo(() => timeGreeting(), []);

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
          Search projects, tasks, notes…
        </span>
        <kbd className="topbar-kbd">{hint}</kbd>
      </button>

      <div className="topbar-trailing">
        <time className="topbar-date" dateTime={new Date().toISOString()}>
          {dateLabel}
        </time>
        <span className="topbar-divider" aria-hidden="true" />
        <ThemeToggle />
        <div className="topbar-identity" title="Founder">
          <span className="topbar-avatar" aria-hidden="true">
            F
          </span>
          <span className="topbar-identity-text">
            <span className="topbar-greet">{greeting},</span>{" "}
            <strong>Founder</strong>
          </span>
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
  const searchActive = pathname === "/search" || pathname.startsWith("/search/");
  const settingsActive =
    pathname === "/settings" || pathname.startsWith("/settings/");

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
            <NavLink
              to="/search"
              className={searchActive ? "active" : undefined}
              aria-current={searchActive ? "page" : undefined}
            >
              Search
            </NavLink>
          </li>
          <li>
            <NavLink
              to="/settings"
              className={settingsActive ? "active" : undefined}
              aria-current={settingsActive ? "page" : undefined}
            >
              Settings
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
      <div className="app-scene" aria-hidden="true">
        <div className="app-scene-image" />
        <div className="app-scene-mist" />
        <div className="app-scene-vignette" />
        <div className="app-glow" />
      </div>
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
              {/* Compatibility routes — not in primary nav */}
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
