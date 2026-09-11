import {
  useCallback,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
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
  IconProjects,
  IconSearch,
} from "./components/NavIcons";
import CommandPalette, {
  type CommandItem,
} from "./components/CommandPalette";
import ShortcutCenter from "./components/ShortcutCenter";
import HomePage from "./routes/HomePage";
import NewProjectPage from "./routes/NewProjectPage";
import NotesPage from "./routes/NotesPage";
import ProjectsPage from "./routes/ProjectsPage";
import ProjectPage from "./routes/ProjectPage";
import ResumeCenterPage from "./routes/ResumeCenterPage";
import SearchPage from "./routes/SearchPage";
import AppearancePage from "./routes/AppearancePage";
import SettingsPage from "./routes/SettingsPage";
import TasksPage from "./routes/TasksPage";
import TrashPage from "./routes/TrashPage";
import ThemeToggle from "./components/ThemeToggle";
import IdentityMenu from "./components/IdentityMenu";
import AiAssistProvider, { useAiAssist } from "./components/AiAssistProvider";
import ProfilePage from "./routes/ProfilePage";
import { useAppearance } from "./components/AppearanceProvider";
import {
  focalToCssPosition,
  focalToCssZoom,
} from "./lib/imageCrop";
import BackgroundEffectLayer from "./components/BackgroundEffectLayer";

const SIDEBAR_COLLAPSE_KEY = "founder-os-sidebar-collapsed";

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

function readSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSE_KEY) === "1";
  } catch {
    return false;
  }
}

type NavItem = {
  to: string;
  label: string;
  end?: boolean;
  icon: ReactNode;
  title?: string;
  match?: (pathname: string) => boolean;
};

function AppSidebar({
  collapsed,
  onToggle,
}: {
  collapsed: boolean;
  onToggle: () => void;
}) {
  const { pathname } = useLocation();
  const { backgroundSrc, sidebarFocal } = useAppearance();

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
        to: "/notes",
        label: "Notes",
        icon: <IconNotes />,
        title: "Notes and ideas",
        match: (p) => p === "/notes" || p.startsWith("/notes/"),
      },
    ],
    [],
  );

  return (
    <aside
      className={`app-sidebar${collapsed ? " is-collapsed" : ""}`}
      aria-label="Primary"
      data-collapsed={collapsed ? "true" : "false"}
    >
      <div className="sidebar-panel">
        {backgroundSrc ? (
          <div className="sidebar-media-layer" aria-hidden="true">
            <img
              className="sidebar-media-image"
              src={backgroundSrc}
              alt=""
              style={{
                objectPosition: focalToCssPosition(sidebarFocal),
                transform: `scale(${focalToCssZoom(sidebarFocal)})`,
                transformOrigin: focalToCssPosition(sidebarFocal),
              }}
              draggable={false}
            />
            <div className="sidebar-media-overlay" />
          </div>
        ) : null}
        <div className="sidebar-brand-row">
          <NavLink to="/" className="sidebar-brand" end>
            <BrandMark className="sidebar-brand-mark" />
            <span className="sidebar-brand-text">Founder OS</span>
          </NavLink>
          <button
            type="button"
            className="sidebar-collapse-btn"
            onClick={onToggle}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand" : "Collapse"}
          >
            {collapsed ? "›" : "‹"}
          </button>
        </div>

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

function SidebarRevealChip({
  visible,
  onClick,
}: {
  visible: boolean;
  onClick: () => void;
}) {
  if (!visible) return null;
  return (
    <button
      type="button"
      className="sidebar-reveal-chip"
      onClick={onClick}
      aria-label="Show sidebar"
      title="Show sidebar"
    >
      ›
    </button>
  );
}

function TopbarAiButton() {
  const { aiPref, openAssist } = useAiAssist();
  if (aiPref !== "on") return null;
  return (
    <button
      type="button"
      className="topbar-ai-btn ai-assist-entry"
      onClick={() => openAssist()}
      aria-label="AI Assist"
      title="AI Assist"
    >
      <span className="ai-assist-spark" aria-hidden="true">
        ✦
      </span>
      <span className="topbar-ai-label">AI</span>
    </button>
  );
}

function TopUtilityBar({ onOpenPalette }: { onOpenPalette: () => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const hint = shortcutHint();
  const dateLabel = useMemo(() => formatTopbarDate(), []);
  const [topQuery, setTopQuery] = useState(() => {
    if (typeof window === "undefined") return "";
    const params = new URLSearchParams(window.location.search);
    return location.pathname.startsWith("/search")
      ? (params.get("q") ?? "")
      : "";
  });

  useEffect(() => {
    if (!location.pathname.startsWith("/search")) {
      setTopQuery("");
      return;
    }
    const params = new URLSearchParams(location.search);
    setTopQuery(params.get("q") ?? "");
  }, [location.pathname, location.search]);

  function goSearch(q?: string) {
    const query = (q ?? topQuery).trim();
    const next = query
      ? `/search?q=${encodeURIComponent(query)}`
      : "/search";
    navigate(next);
    focusSearchInput();
  }

  return (
    <header className="top-utility-bar">
      <div className="topbar-search">
        <span className="topbar-search-glow" aria-hidden="true" />
        <IconSearch className="topbar-search-icon" />
        <input
          type="search"
          className="topbar-search-input"
          placeholder="Search projects, tasks, notes…"
          aria-label="Search"
          value={topQuery}
          onFocus={() => {
            if (!location.pathname.startsWith("/search")) {
              goSearch(topQuery);
            }
          }}
          onChange={(e) => {
            const v = e.target.value;
            setTopQuery(v);
            navigate(
              v.trim()
                ? `/search?q=${encodeURIComponent(v.trim())}`
                : "/search",
              { replace: location.pathname.startsWith("/search") },
            );
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              goSearch();
            }
          }}
        />
        <kbd className="topbar-kbd" title="Command palette">
          {hint}
        </kbd>
      </div>

      <div className="topbar-trailing">
        <button
          type="button"
          className="topbar-palette-btn"
          onClick={onOpenPalette}
          aria-label="Open command palette"
          title={`Command palette (${hint})`}
        >
          ⌘
        </button>
        <time className="topbar-date" dateTime={new Date().toISOString()}>
          {dateLabel}
        </time>
        <span className="topbar-divider" aria-hidden="true" />
        <ThemeToggle />
        <TopbarAiButton />
        <IdentityMenu />
      </div>
    </header>
  );
}

function MobileTopNav() {
  const { pathname } = useLocation();
  const projectsActive =
    pathname === "/projects" || pathname.startsWith("/projects/");
  const homeActive = pathname === "/";
  const notesActive = pathname === "/notes" || pathname.startsWith("/notes/");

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
              to="/notes"
              className={notesActive ? "active" : undefined}
              aria-current={notesActive ? "page" : undefined}
            >
              Notes
            </NavLink>
          </li>
        </ul>
      </nav>
    </header>
  );
}

function ShellChrome() {
  const navigate = useNavigate();
  const [collapsed, setCollapsed] = useState(() =>
    typeof window === "undefined" ? false : readSidebarCollapsed(),
  );
  const [paletteOpen, setPaletteOpen] = useState(false);
  const [shortcutOpen, setShortcutOpen] = useState(false);

  const persistCollapsed = useCallback((next: boolean) => {
    setCollapsed(next);
    try {
      localStorage.setItem(SIDEBAR_COLLAPSE_KEY, next ? "1" : "0");
    } catch {
      /* ignore */
    }
  }, []);

  const commandItems: CommandItem[] = useMemo(
    () => [
      {
        id: "home",
        label: "Home",
        group: "Go",
        run: () => navigate("/"),
      },
      {
        id: "projects",
        label: "Projects",
        group: "Go",
        run: () => navigate("/projects"),
      },
      {
        id: "notes",
        label: "Notes",
        group: "Go",
        run: () => navigate("/notes"),
      },
      {
        id: "search",
        label: "Search",
        hint: "/",
        group: "Go",
        run: () => {
          navigate("/search");
          focusSearchInput();
        },
      },
      {
        id: "tasks",
        label: "Tasks",
        group: "Go",
        run: () => navigate("/tasks"),
      },
      {
        id: "new-note",
        label: "Create Note",
        group: "Create",
        run: () => navigate("/notes?new=1"),
      },
      {
        id: "new-task",
        label: "Create Task",
        group: "Create",
        run: () => navigate("/tasks?new=1"),
      },
      {
        id: "new-project",
        label: "New project",
        group: "Create",
        run: () => navigate("/projects/new"),
      },
      {
        id: "appearance",
        label: "Appearance",
        group: "Go",
        run: () => navigate("/appearance"),
      },
      {
        id: "settings",
        label: "Settings",
        group: "Go",
        run: () => navigate("/settings"),
      },
      {
        id: "trash",
        label: "Trash",
        group: "Go",
        run: () => navigate("/trash"),
      },
      {
        id: "shortcuts",
        label: "Shortcut Center",
        hint: "?",
        group: "Help",
        run: () => setShortcutOpen(true),
      },
    ],
    [navigate],
  );

  useEffect(() => {
    function onKeyDown(e: KeyboardEvent) {
      if (e.defaultPrevented || e.altKey) return;

      const metaK =
        (e.key === "k" || e.key === "K") && (e.metaKey || e.ctrlKey) && !e.shiftKey;
      const typing = isEditableTarget(e.target);
      const slash =
        e.key === "/" && !e.metaKey && !e.ctrlKey && !typing;
      const newNote =
        (e.key === "n" || e.key === "N") &&
        !e.metaKey &&
        !e.ctrlKey &&
        !e.shiftKey &&
        !typing;
      const help =
        e.key === "?" && !e.metaKey && !e.ctrlKey && !typing;

      if (metaK) {
        e.preventDefault();
        setPaletteOpen(true);
        return;
      }
      if (slash) {
        e.preventDefault();
        navigate("/search");
        focusSearchInput();
        return;
      }
      if (newNote) {
        e.preventDefault();
        navigate("/notes?new=1");
        return;
      }
      if (help) {
        e.preventDefault();
        setShortcutOpen(true);
      }
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  useEffect(() => {
    document.documentElement.setAttribute(
      "data-sidebar-collapsed",
      collapsed ? "true" : "false",
    );
  }, [collapsed]);

  return (
    <div className={`app-shell${collapsed ? " sidebar-collapsed" : ""}`}>
      <BackgroundEffectLayer />
      <AppSidebar
        collapsed={collapsed}
        onToggle={() => persistCollapsed(!collapsed)}
      />
      <SidebarRevealChip
        visible={collapsed}
        onClick={() => persistCollapsed(false)}
      />
      <div className="app-frame">
        <AiAssistProvider>
          <MobileTopNav />
          <TopUtilityBar onOpenPalette={() => setPaletteOpen(true)} />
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
                <Route path="/profile" element={<ProfilePage />} />
                <Route path="/appearance" element={<AppearancePage />} />
                <Route path="/settings" element={<SettingsPage />} />
                <Route path="/trash" element={<TrashPage />} />
              </Routes>
            </div>
          </main>
          <CommandPalette
            open={paletteOpen}
            onClose={() => setPaletteOpen(false)}
            items={commandItems}
          />
          <ShortcutCenter
            open={shortcutOpen}
            onClose={() => setShortcutOpen(false)}
          />
        </AiAssistProvider>
      </div>
    </div>
  );
}

export default function App() {
  return <ShellChrome />;
}
