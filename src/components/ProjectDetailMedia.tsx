import { useEffect, useId, useRef, useState } from "react";
import {
  deleteProjectCover,
  deleteProjectIcon,
  uploadProjectCover,
  uploadProjectIcon,
} from "../lib/api";
import { prepareImageForUpload, projectCoverUrl } from "../lib/mediaUpload";
import type { ProjectDTO } from "../lib/validation";
import MediaCropModal from "./MediaCropModal";
import ProjectIcon from "./ProjectIcon";

type MediaProps = {
  project: ProjectDTO;
  onChange: (project: ProjectDTO) => void;
};

export function ProjectCoverHero({ project, onChange }: MediaProps) {
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverCropUrl, setCoverCropUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const cover = project.cover_object_key
    ? projectCoverUrl(project.id, project.updated_at)
    : null;

  return (
    <>
      <div
        className={`project-cover-hero${cover ? " has-cover" : ""}`}
        style={cover ? { backgroundImage: `url("${cover}")` } : undefined}
      >
        <div className="project-cover-hero-overlay" aria-hidden="true" />
        <div className="project-cover-hero-actions">
          <input
            ref={coverInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            id={`project-cover-${project.id}`}
            disabled={coverBusy}
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const url = URL.createObjectURL(file);
              setCoverCropUrl(url);
              if (coverInputRef.current) coverInputRef.current.value = "";
            }}
          />
          <label htmlFor={`project-cover-${project.id}`} className="btn btn-sm">
            {coverBusy ? "Working…" : cover ? "Replace cover" : "Add cover"}
          </label>
          {cover ? (
            <button
              type="button"
              className="btn btn-sm"
              disabled={coverBusy}
              onClick={() => {
                void (async () => {
                  setCoverBusy(true);
                  setError(null);
                  try {
                    onChange(await deleteProjectCover(project.id));
                  } catch (err) {
                    setError(
                      err instanceof Error ? err.message : "Cover remove failed",
                    );
                  } finally {
                    setCoverBusy(false);
                  }
                })();
              }}
            >
              Remove
            </button>
          ) : null}
        </div>
      </div>
      {error ? (
        <div className="error-banner" role="alert">
          {error}
        </div>
      ) : null}
      {coverCropUrl ? (
        <MediaCropModal
          open
          title="Crop project cover"
          imageUrl={coverCropUrl}
          mode="cover"
          aspect={16 / 9}
          confirmLabel="Upload cover"
          onCancel={() => {
            URL.revokeObjectURL(coverCropUrl);
            setCoverCropUrl(null);
          }}
          onConfirm={async ({ blob }) => {
            if (!blob) return;
            setCoverBusy(true);
            setError(null);
            try {
              onChange(await uploadProjectCover(project.id, blob));
              URL.revokeObjectURL(coverCropUrl);
              setCoverCropUrl(null);
            } catch (err) {
              setError(
                err instanceof Error ? err.message : "Cover upload failed",
              );
            } finally {
              setCoverBusy(false);
            }
          }}
        />
      ) : null}
    </>
  );
}

export function ProjectIconEditor({ project, onChange }: MediaProps) {
  const iconMenuId = useId();
  const iconInputRef = useRef<HTMLInputElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const [iconOpen, setIconOpen] = useState(false);
  const [iconBusy, setIconBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!iconOpen) return;
    function onDoc(e: MouseEvent) {
      if (!wrapRef.current?.contains(e.target as Node)) setIconOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setIconOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [iconOpen]);

  return (
    <div className="project-icon-wrap" ref={wrapRef}>
      <button
        type="button"
        className="project-icon-hit"
        aria-haspopup="menu"
        aria-expanded={iconOpen}
        aria-controls={iconMenuId}
        title="Change project icon"
        onClick={() => setIconOpen((v) => !v)}
      >
        <ProjectIcon project={project} size="lg" />
      </button>
      <input
        ref={iconInputRef}
        type="file"
        accept="image/jpeg,image/png,image/webp"
        className="sr-only"
        disabled={iconBusy}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (!file) return;
          void (async () => {
            setIconBusy(true);
            setError(null);
            setIconOpen(false);
            try {
              const blob = await prepareImageForUpload(file);
              onChange(await uploadProjectIcon(project.id, blob));
            } catch (err) {
              setError(
                err instanceof Error ? err.message : "Icon upload failed",
              );
            } finally {
              setIconBusy(false);
              if (iconInputRef.current) iconInputRef.current.value = "";
            }
          })();
        }}
      />
      {iconOpen ? (
        <div id={iconMenuId} className="project-icon-menu" role="menu">
          <button
            type="button"
            role="menuitem"
            disabled={iconBusy}
            onClick={() => iconInputRef.current?.click()}
          >
            {project.icon_object_key ? "Replace icon" : "Upload icon"}
          </button>
          {project.icon_object_key ? (
            <button
              type="button"
              role="menuitem"
              disabled={iconBusy}
              onClick={() => {
                void (async () => {
                  setIconBusy(true);
                  setError(null);
                  setIconOpen(false);
                  try {
                    onChange(await deleteProjectIcon(project.id));
                  } catch (err) {
                    setError(
                      err instanceof Error
                        ? err.message
                        : "Icon remove failed",
                    );
                  } finally {
                    setIconBusy(false);
                  }
                })();
              }}
            >
              Remove icon
            </button>
          ) : null}
        </div>
      ) : null}
      {error ? (
        <div className="error-banner" role="alert">
          {error}
        </div>
      ) : null}
    </div>
  );
}
