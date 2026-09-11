import { Link } from "react-router-dom";
import type { ProjectDTO } from "../lib/validation";
import { projectCoverUrl } from "../lib/mediaUpload";
import ProjectIcon from "./ProjectIcon";
import StatusPill from "./StatusPill";

type ProjectCardProps = {
  project: ProjectDTO;
  /** Horizontal compact layout for Resume later */
  variant?: "default" | "resume";
  meta?: string;
  className?: string;
  onTogglePin?: (project: ProjectDTO) => void;
};

function snippet(text: string, max = 96): string {
  const t = text.trim();
  if (!t) return "";
  return t.length > max ? `${t.slice(0, max)}…` : t;
}

export default function ProjectCard({
  project: p,
  variant = "default",
  meta,
  className = "",
  onTogglePin,
}: ProjectCardProps) {
  const desc =
    snippet(p.short_description, variant === "resume" ? 72 : 100) ||
    snippet(p.objective, variant === "resume" ? 72 : 100);
  const next = p.next_action.trim();
  const cover = p.cover_object_key
    ? projectCoverUrl(p.id, p.updated_at)
    : null;

  return (
    <div
      className={`project-card-wrap${p.pinned ? " is-pinned" : ""} ${className}`.trim()}
    >
      <Link
        to={`/projects/${encodeURIComponent(p.id)}`}
        className={`project-card project-card--${variant}${
          p.needs_attention ? " is-attention" : ""
        }${cover ? " has-cover" : ""}`}
        style={
          cover
            ? {
                backgroundImage: `linear-gradient(180deg, rgba(5,8,7,0.35) 0%, rgba(5,8,7,0.78) 55%, rgba(5,8,7,0.92) 100%), url("${cover}")`,
              }
            : undefined
        }
      >
        <div className="project-card-top">
          <ProjectIcon project={p} size="sm" className="project-card-icon" />
          <div className="project-card-heading">
            <div className="project-card-title-row">
              <span className="project-card-name">
                {p.pinned ? (
                  <span className="project-card-pin-mark" aria-hidden="true">
                    ★{" "}
                  </span>
                ) : null}
                {p.name}
              </span>
              {variant === "default" ? <StatusPill project={p} /> : null}
            </div>
            {desc ? <p className="project-card-desc">{desc}</p> : null}
          </div>
          {variant === "resume" ? (
            <div className="project-card-resume-meta">
              <StatusPill project={p} />
              {meta ? (
                <span className="project-card-picked muted">{meta}</span>
              ) : null}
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
      {onTogglePin ? (
        <button
          type="button"
          className={`project-card-pin-btn${p.pinned ? " is-on" : ""}`}
          aria-label={p.pinned ? "Unpin project" : "Pin project"}
          title={p.pinned ? "Unpin" : "Pin"}
          onClick={(e) => {
            e.preventDefault();
            e.stopPropagation();
            onTogglePin(p);
          }}
        >
          {p.pinned ? "★" : "☆"}
        </button>
      ) : null}
    </div>
  );
}
