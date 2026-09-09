import { useEffect } from "react";
import { NavLink, Route, Routes, useNavigate } from "react-router-dom";
import HomePage from "./routes/HomePage";
import NewProjectPage from "./routes/NewProjectPage";
import ProjectPage from "./routes/ProjectPage";
import ResumeCenterPage from "./routes/ResumeCenterPage";
import SearchPage from "./routes/SearchPage";
import SettingsPage from "./routes/SettingsPage";

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return true;
  if (target.isContentEditable) return true;
  return Boolean(target.closest("[contenteditable='true']"));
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
      if (metaK && isEditableTarget(e.target)) {
        // Allow Ctrl/Cmd+K even from inputs — navigates to Search.
      }

      e.preventDefault();
      navigate("/search");
      // Focus search input after navigation.
      window.setTimeout(() => {
        const input = document.querySelector<HTMLInputElement>(
          'input[name="q"], input[type="search"], .search-form input',
        );
        input?.focus();
        input?.select();
      }, 0);
    }

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [navigate]);

  return null;
}

export default function App() {
  return (
    <div className="app-shell">
      <header className="top-nav">
        <NavLink to="/" className="brand">
          Founder OS
        </NavLink>
        <nav aria-label="Primary">
          <ul className="nav-links">
            <li>
              <NavLink to="/" end>
                Home
              </NavLink>
            </li>
            <li>
              <NavLink to="/resume">Resume</NavLink>
            </li>
            <li>
              <NavLink to="/search" className="nav-search">
                Search
                <kbd className="nav-kbd" title="Ctrl/Cmd+K or /">
                  ⌘K
                </kbd>
              </NavLink>
            </li>
            <li>
              <NavLink to="/settings">Settings</NavLink>
            </li>
          </ul>
        </nav>
      </header>
      <SearchShortcut />
      <main className="main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/projects/new" element={<NewProjectPage />} />
          <Route path="/projects/:id" element={<ProjectPage />} />
          <Route path="/resume" element={<ResumeCenterPage />} />
          <Route path="/search" element={<SearchPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </main>
    </div>
  );
}
