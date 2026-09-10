import { founderInitials } from "../lib/founderProfile";
import { projectIconUrl } from "../lib/mediaUpload";
import type { ProjectDTO } from "../lib/validation";

type ProjectIconProps = {
  project: Pick<
    ProjectDTO,
    "id" | "name" | "icon_object_key" | "updated_at"
  >;
  size?: "sm" | "md" | "lg";
  className?: string;
};

function hueFromId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return h % 360;
}

function isFounderOsProject(name: string): boolean {
  const n = name.trim().toLowerCase();
  return n === "founder os" || n === "founder-os" || n.includes("founder os");
}

function Glyph({ name, id }: { name: string; id: string }) {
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
  return (
    <svg viewBox="0 0 24 24" fill="none" aria-hidden="true">
      <circle cx="12" cy="12" r="7.25" stroke="currentColor" strokeWidth="1.7" />
      <circle cx="12" cy="12" r="3.4" stroke="currentColor" strokeWidth="1.5" />
      <circle cx="12" cy="12" r="1.15" fill="currentColor" />
    </svg>
  );
}

export default function ProjectIcon({
  project,
  size = "sm",
  className = "",
}: ProjectIconProps) {
  const hasIcon = Boolean(project.icon_object_key);
  const hue = hueFromId(project.id);
  const ring = isFounderOsProject(project.name);
  const initials = founderInitials(project.name);

  return (
    <span
      className={`project-icon project-icon--${size}${ring ? " is-ring" : ""}${hasIcon ? " has-image" : ""}${className ? ` ${className}` : ""}`}
      aria-hidden="true"
      style={
        hasIcon || ring
          ? undefined
          : {
              background: `linear-gradient(145deg, hsla(${hue}, 38%, 24%, 0.92), hsla(${(hue + 40) % 360}, 42%, 14%, 0.92))`,
              borderColor: `hsla(${hue}, 45%, 42%, 0.38)`,
              color: `hsla(${hue}, 55%, 78%, 0.95)`,
            }
      }
    >
      {hasIcon ? (
        <img
          className="project-icon-img"
          src={projectIconUrl(project.id, project.updated_at)}
          alt=""
          draggable={false}
        />
      ) : (
        <span className="project-icon-fallback">
          <Glyph name={project.name} id={project.id} />
          <span className="project-icon-sr-initials">{initials}</span>
        </span>
      )}
    </span>
  );
}
