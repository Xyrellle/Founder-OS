import { useEffect, useId, useRef, useState } from "react";
import {
  deleteProjectCover,
  deleteProjectIcon,
  uploadProjectCover,
  uploadProjectIcon,
} from "../lib/api";
import { prepareImageForUpload, projectCoverUrl } from "../lib/mediaUpload";
import type { ProjectDTO } from "../lib/validation";
import CoverFinderModal from "./CoverFinderModal";
import MediaCropModal from "./MediaCropModal";
import ProjectIcon from "./ProjectIcon";

type MediaProps = {
  project: ProjectDTO;
  onChange: (project: ProjectDTO) => void;
};

export function ProjectCoverHero({ project, onChange }: MediaProps) {
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const menuWrapRef = useRef<HTMLDivElement | null>(null);
  const menuId = useId();
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverCropUrl, setCoverCropUrl] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [finderOpen, setFinderOpen] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [attributionHint, setAttributionHint] = useState<string | null>(null);

  const cover = project.cover_object_key
    ? projectCoverUrl(project.id, project.updated_at)
    : null;

  useEffect(() => {
    if (!menuOpen) return;
    function onDoc(e: MouseEvent) {
      if (!menuWrapRef.current?.contains(e.target as Node)) setMenuOpen(false);
    }
    function onKey(e: KeyboardEvent) {
      if (e.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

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
              setAttributionHint(null);
              setCoverCropUrl(url);
              if (coverInputRef.current) coverInputRef.current.value = "";
            }}
          />
          <div className="project-cover-menu-wrap" ref={menuWrapRef}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={coverBusy}
              aria-haspopup="menu"
              aria-expanded={menuOpen}
              aria-controls={menuId}
              onClick={() => setMenuOpen((v) => !v)}
            >
              {coverBusy ? "Working…" : cover ? "Replace cover" : "Add cover"}
            </button>
            {menuOpen ? (
              <div id={menuId} className="cover-menu" role="menu">
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    coverInputRef.current?.click();
                  }}
                >
                  Upload Photo
                </button>
                <button
                  type="button"
                  role="menuitem"
                  onClick={() => {
                    setMenuOpen(false);
                    setFinderOpen(true);
                  }}
                >
                  Search Photos
                </button>
              </div>
            ) : null}
          </div>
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
                    setAttributionHint(null);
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
      {attributionHint ? (
        <p className="muted" style={{ fontSize: "0.75rem", marginTop: "0.35rem" }}>
          {attributionHint}
        </p>
      ) : null}
      {error ? (
        <div className="error-banner" role="alert">
          {error}
        </div>
      ) : null}
      {finderOpen ? (
        <CoverFinderModal
          open
          initialQuery={project.name}
          onClose={() => setFinderOpen(false)}
          onUsePhoto={(objectUrl, meta) => {
            setAttributionHint(meta.attribution);
            setCoverCropUrl(objectUrl);
          }}
        />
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
              // Replace safety: upload + meta then delete old (handled in Worker).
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
