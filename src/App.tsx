import { NavLink, Route, Routes } from "react-router-dom";
import HomePage from "./routes/HomePage";
import NewProjectPage from "./routes/NewProjectPage";
import ProjectPage from "./routes/ProjectPage";
import PlaceholderPage from "./routes/PlaceholderPage";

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
                Projects
              </NavLink>
            </li>
            <li>
              <NavLink to="/resume" className="stub">
                Resume Center
              </NavLink>
            </li>
            <li>
              <NavLink to="/search" className="stub">
                Search
              </NavLink>
            </li>
            <li>
              <NavLink to="/settings" className="stub">
                Settings
              </NavLink>
            </li>
          </ul>
        </nav>
      </header>
      <main className="main">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/projects/new" element={<NewProjectPage />} />
          <Route path="/projects/:id" element={<ProjectPage />} />
          <Route
            path="/resume"
            element={
              <PlaceholderPage title="Resume Center" phase="Phase 2+" />
            }
          />
          <Route
            path="/search"
            element={<PlaceholderPage title="Search" phase="Phase 2+" />}
          />
          <Route
            path="/settings"
            element={<PlaceholderPage title="Settings" phase="Phase 0 stub" />}
          />
        </Routes>
      </main>
    </div>
  );
}
