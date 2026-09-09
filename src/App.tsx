import { NavLink, Route, Routes } from "react-router-dom";
import HomePage from "./routes/HomePage";
import NewProjectPage from "./routes/NewProjectPage";
import ProjectPage from "./routes/ProjectPage";
import ResumeCenterPage from "./routes/ResumeCenterPage";
import SearchPage from "./routes/SearchPage";
import SettingsPage from "./routes/SettingsPage";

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
              <NavLink to="/resume">Resume Center</NavLink>
            </li>
            <li>
              <NavLink to="/search">Search</NavLink>
            </li>
            <li>
              <NavLink to="/settings">Settings</NavLink>
            </li>
          </ul>
        </nav>
      </header>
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
