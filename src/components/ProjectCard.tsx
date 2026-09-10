import { Link } from "react-router-dom";
import type { ProjectDTO } from "../lib/validation";
import StatusPill from "./StatusPill";

type ProjectCardProps = {
  project: ProjectDTO;
  /** Horizontal compact layout for Resume later */
  variant?: "default" | "resume";
  meta?: string;
  className?: string;
};

function snippet(text: string, max = 96): string {
  const t = text.trim();
  if (!t) return "";
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

function hueFromId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 360;
}

function isFounderOsProject(name: string): boolean {
  const n = name.trim().toLowerCase();
  return n === "founder os" || n === "founder-os" || n.includes("founder os");
}

/** Polished glyph icons — prefer ring / mountain / spark over plain letters */
function ProjectGlyph({
  name,
  id,
}: {
  name: string;
  id: string;
}) {
  if (isFounderOsProject(name)) {
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <circle
          cx="12"
          cy="12"
          r="7.25"
          stroke="currentColor"
          strokeWidth="1.85"
        />
        <circle cx="12" cy="12" r="2.4" fill="currentColor" opacity="0.95" />
      </svg>
    );
  }

  const variant = hueFromId(id) % 4;
  if (variant === 0) {
    // mountain / peaks
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M3.5 17.5 9 9l3.2 4.4L15.5 8l5 9.5H3.5z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (variant === 1) {
    // folder
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M3.5 8A1.5 1.5 0 0 1 5 6.5h4.2L11 8.5h8A1.5 1.5 0 0 1 20.5 10v7A1.5 1.5 0 0 1 19 18.5H5A1.5 1.5 0 0 1 3.5 17V8z"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinejoin="round"
        />
      </svg>
    );
  }
  if (variant === 2) {
    // spark / star
    return (
      <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
        <path
          d="M12 4.5v3.2M12 16.3v3.2M4.5 12h3.2M16.3 12h3.2M7.2 7.2l2.2 2.2M14.6 14.6l2.2 2.2M16.8 7.2l-2.2 2.2M9.4 14.6l-2.2 2.2"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
        <circle cx="12" cy="12" r="2.1" fill="currentColor" opacity="0.9" />
      </svg>
    );
  }
  // orbit / target
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="7.25" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="3.4" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="1.15" fill="currentColor" />
    </svg>
  );
}

export default function ProjectCard({
  project: p,
  variant = "default",
  meta,
  className = "",
}: ProjectCardProps) {
  const desc =
    snippet(p.short_description, variant === "resume" ? 72 : 100) ||
    snippet(p.objective, variant === "resume" ? 72 : 100);
  const next = p.next_action.trim();
  const hue = hueFromId(p.id);
  const ring = isFounderOsProject(p.name);

  return (
    <Link
      to={`/projects/${encodeURIComponent(p.id)}`}
      className={`project-card project-card--${variant}${
        p.needs_attention ? " is-attention" : ""
      } ${className}`.trim()}
    >
      <div className="project-card-top">
        <span
          className={`project-card-icon${ring ? " is-ring" : ""}`}
          aria-hidden="true"
          style={
            ring
              ? undefined
              : {
                  background: `linear-gradient(145deg, hsla(${hue}, 38%, 24%, 0.92), hsla(${(hue + 40) % 360}, 42%, 14%, 0.92))`,
                  borderColor: `hsla(${hue}, 45%, 42%, 0.38)`,
                  color: `hsla(${hue}, 55%, 78%, 0.95)`,
                }
          }
        >
          <ProjectGlyph name={p.name} id={p.id} />
        </span>
        <div className="project-card-heading">
          <div className="project-card-title-row">
            <span className="project-card-name">{p.name}</span>
            {variant === "default" ? <StatusPill project={p} /> : null}
          </div>
          {desc ? <p className="project-card-desc">{desc}</p> : null}
        </div>
        {variant === "resume" ? (
          <div className="project-card-resume-meta">
            <StatusPill project={p} />
            {meta ? <span className="project-card-picked muted">{meta}</span> : null}
          </div>
        ) : null}
      </div>

      {variant === "default" ? (
        <div className="project-card-next">
          <span className="project-card-next-label muted">Next step</span>
          <div className="project-card-next-row">
            <span className="project-card-next-icon" aria-hidden="true">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none">
                <path
                  d="M7 4h8l3 3v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1z"
                  stroke="currentColor"
                  strokeWidth="1.75"
                  strokeLinejoin="round"
                />
              </svg>
            </span>
            <span className="project-card-next-text">
              {next || "Set a next step"}
            </span>
            <span className="project-card-next-arrow" aria-hidden="true">
              →
            </span>
          </div>
        </div>
      ) : null}
    </Link>
  );
}
