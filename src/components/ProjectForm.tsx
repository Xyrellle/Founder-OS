import { useId, useRef, useState, type FormEvent } from "react";
import {
  LIFECYCLE_LABELS,
  LIFECYCLE_STATES,
  PRIORITIES,
  PRIORITY_LABELS,
  type LifecycleState,
  type Priority,
} from "../lib/constants";
import { CREATE_PROJECT_DEFAULTS } from "../lib/projectLibrary";
import type { ProjectDTO } from "../lib/validation";
import {
  deleteProjectCover,
  deleteProjectIcon,
  uploadProjectCover,
  uploadProjectIcon,
} from "../lib/api";
import { prepareImageForUpload } from "../lib/mediaUpload";
import { projectCoverUrl } from "../lib/mediaUpload";
import CoverFinderModal from "./CoverFinderModal";
import MediaCropModal from "./MediaCropModal";
import ProjectIcon from "./ProjectIcon";

export type ProjectFormValues = {
  name: string;
  objective: string;
  short_description: string;
  lifecycle_state: LifecycleState;
  priority: Priority;
  current_state: string;
  blocker: string;
  needs_attention: boolean;
  next_action: string;
  category: string;
};

type ProjectFormProps = {
  initial?: Partial<ProjectFormValues> | ProjectDTO;
  submitLabel: string;
  onSubmit: (values: ProjectFormValues) => Promise<void>;
  onCancel?: () => void;
  excludeLifecycle?: LifecycleState[];
  onPauseIntent?: () => void;
  lifecycleLocked?: boolean;
  mode?: "create" | "edit";
  /** Required for PROJECT ICON upload/remove in edit mode. */
  projectId?: string;
  /** Called after icon upload/remove so parent can refresh project state. */
  onProjectMediaChange?: (project: ProjectDTO) => void;
  /** When true, Overview Edit shows text fields only (icon/cover live in header). */
  hideMediaFields?: boolean;
};

const CREATE_STATUS_OPTIONS: LifecycleState[] = [
  "PLANNING",
  "ACTIVE",
  "PAUSED",
];

function toValues(
  initial?: Partial<ProjectFormValues> | ProjectDTO,
  mode: "create" | "edit" = "edit",
): ProjectFormValues {
  const createDefaults = mode === "create" ? CREATE_PROJECT_DEFAULTS : null;
  return {
    name: initial?.name ?? "",
    objective: initial?.objective ?? "",
    short_description: initial?.short_description ?? "",
    lifecycle_state:
      initial?.lifecycle_state ??
      createDefaults?.lifecycle_state ??
      "PLANNING",
    priority: initial?.priority ?? createDefaults?.priority ?? "NORMAL",
    current_state: initial?.current_state ?? "",
    blocker: initial?.blocker ?? "",
    needs_attention:
      initial?.needs_attention ?? createDefaults?.needs_attention ?? false,
    next_action: initial?.next_action ?? "",
    category: initial?.category ?? "",
  };
}

export default function ProjectForm({
  initial,
  submitLabel,
  onSubmit,
  onCancel,
  excludeLifecycle = [],
  onPauseIntent,
  lifecycleLocked = false,
  mode = "edit",
  projectId,
  onProjectMediaChange,
  hideMediaFields = false,
}: ProjectFormProps) {
  const [values, setValues] = useState<ProjectFormValues>(() =>
    toValues(initial, mode),
  );
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof ProjectFormValues, string>>
  >({});
  const [saving, setSaving] = useState(false);
  const [iconBusy, setIconBusy] = useState(false);
  const [coverBusy, setCoverBusy] = useState(false);
  const [coverCropUrl, setCoverCropUrl] = useState<string | null>(null);
  const [coverFinderOpen, setCoverFinderOpen] = useState(false);
  const [iconProject, setIconProject] = useState<ProjectDTO | null>(() =>
    initial && "id" in initial && typeof initial.id === "string"
      ? (initial as ProjectDTO)
      : null,
  );
  const iconInputRef = useRef<HTMLInputElement | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const iconFieldId = useId();
  const isCreate = mode === "create";

  const lifecycleOptions = isCreate
    ? CREATE_STATUS_OPTIONS
    : LIFECYCLE_STATES.filter(
        (s) => !excludeLifecycle.includes(s) || s === values.lifecycle_state,
      );

  function update<K extends keyof ProjectFormValues>(
    key: K,
    value: ProjectFormValues[K],
  ) {
    setValues((v) => ({ ...v, [key]: value }));
    setFieldErrors((fe) => {
      if (!fe[key]) return fe;
      const next = { ...fe };
      delete next[key];
      return next;
    });
  }

  function validate(): boolean {
    const next: Partial<Record<keyof ProjectFormValues, string>> = {};
    if (!values.name.trim()) {
      next.name = "Name is required";
    } else if (values.name.trim().length > 200) {
      next.name = "Name must be at most 200 characters";
    }
    if (values.short_description.length > 500) {
      next.short_description = "Keep short description under 500 characters";
    }
    setFieldErrors(next);
    return Object.keys(next).length === 0;
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (saving) return;
    setError(null);
    if (!validate()) return;
    setSaving(true);
    try {
      await onSubmit({
        ...values,
        name: values.name.trim(),
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  const nameLabel = isCreate ? "Name" : "Name";
  const objectiveLabel = isCreate
    ? "What are you trying to achieve?"
    : "Goal";
  const currentStateLabel = isCreate
    ? "Where is it now?"
    : "Current state";
  const nextActionLabel = isCreate
    ? "What should you do next?"
    : "Next step";

  const moreOptionsFields = (
    <>
      {!isCreate ? null : (
        <div className="form-row">
          <label htmlFor="short_description">Short description</label>
          <input
            id="short_description"
            name="short_description"
            type="text"
            maxLength={500}
            value={values.short_description}
            onChange={(e) => update("short_description", e.target.value)}
            aria-invalid={Boolean(fieldErrors.short_description)}
            disabled={saving}
          />
          {fieldErrors.short_description ? (
            <p id="short_description-error" className="field-error" role="alert">
              {fieldErrors.short_description}
            </p>
          ) : null}
        </div>
      )}

      {!isCreate ? (
        <div className="form-row">
          <label htmlFor="short_description">Short description</label>
          <input
            id="short_description"
            name="short_description"
            type="text"
            maxLength={500}
            value={values.short_description}
            onChange={(e) => update("short_description", e.target.value)}
            aria-invalid={Boolean(fieldErrors.short_description)}
            disabled={saving}
          />
          {fieldErrors.short_description ? (
            <p className="field-error" role="alert">
              {fieldErrors.short_description}
            </p>
          ) : null}
        </div>
      ) : null}

      {!isCreate ? (
        <div className="form-row">
          <label htmlFor="lifecycle_state">Status</label>
          <select
            id="lifecycle_state"
            name="lifecycle_state"
            value={values.lifecycle_state}
            onChange={(e) =>
              update("lifecycle_state", e.target.value as LifecycleState)
            }
            disabled={saving || lifecycleLocked}
          >
            {lifecycleOptions.map((s) => (
              <option key={s} value={s}>
                {LIFECYCLE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      <div className="form-row">
        <label htmlFor="priority">Priority</label>
        <select
          id="priority"
          name="priority"
          value={values.priority}
          onChange={(e) => update("priority", e.target.value as Priority)}
          disabled={saving}
        >
          {PRIORITIES.map((p) => (
            <option key={p} value={p}>
              {PRIORITY_LABELS[p]}
            </option>
          ))}
        </select>
      </div>

      <div className="form-row">
        <label htmlFor="blocker">Blocker</label>
        <textarea
          id="blocker"
          name="blocker"
          value={values.blocker}
          onChange={(e) => update("blocker", e.target.value)}
          disabled={saving}
        />
      </div>

      <div className="form-row two-col">
        <div className="form-row">
          <label htmlFor="category">Category</label>
          <input
            id="category"
            name="category"
            type="text"
            value={values.category}
            onChange={(e) => update("category", e.target.value)}
            disabled={saving}
          />
        </div>
        <div className="form-row" style={{ justifyContent: "end" }}>
          <div className="checkbox-row" style={{ marginTop: "1.4rem" }}>
            <input
              id="needs_attention"
              name="needs_attention"
              type="checkbox"
              checked={values.needs_attention}
              onChange={(e) => update("needs_attention", e.target.checked)}
              disabled={saving}
            />
            <label htmlFor="needs_attention">Needs attention</label>
          </div>
        </div>
      </div>
    </>
  );

  return (
    <form
      className={`form-grid card${isCreate ? " project-form-create" : ""}`}
      onSubmit={handleSubmit}
      noValidate
      aria-busy={saving}
    >
      {error ? (
        <div className="error-banner" role="alert">
          {error}
        </div>
      ) : null}

      <div className="form-row">
        <label htmlFor="name">
          {nameLabel} <span className="required-mark">*</span>
        </label>
        <input
          id="name"
          name="name"
          type="text"
          required
          maxLength={200}
          value={values.name}
          onChange={(e) => update("name", e.target.value)}
          aria-invalid={Boolean(fieldErrors.name)}
          disabled={saving}
          autoFocus={isCreate}
        />
        {fieldErrors.name ? (
          <p id="name-error" className="field-error" role="alert">
            {fieldErrors.name}
          </p>
        ) : null}
      </div>

      <div className="form-row">
        <label htmlFor="objective">{objectiveLabel}</label>
        <textarea
          id="objective"
          name="objective"
          value={values.objective}
          onChange={(e) => update("objective", e.target.value)}
          disabled={saving}
        />
      </div>

      <div className="form-row">
        <label htmlFor="current_state">{currentStateLabel}</label>
        <textarea
          id="current_state"
          name="current_state"
          value={values.current_state}
          onChange={(e) => update("current_state", e.target.value)}
          disabled={saving}
          placeholder={isCreate ? "Optional" : undefined}
        />
      </div>

      <div className="form-row">
        <label htmlFor="next_action">{nextActionLabel}</label>
        <textarea
          id="next_action"
          name="next_action"
          value={values.next_action}
          onChange={(e) => update("next_action", e.target.value)}
          disabled={saving}
          placeholder={isCreate ? "Optional" : undefined}
        />
      </div>

      {isCreate ? (
        <div className="form-row">
          <label htmlFor="lifecycle_state">Status</label>
          <select
            id="lifecycle_state"
            name="lifecycle_state"
            value={values.lifecycle_state}
            onChange={(e) =>
              update("lifecycle_state", e.target.value as LifecycleState)
            }
            disabled={saving}
          >
            {lifecycleOptions.map((s) => (
              <option key={s} value={s}>
                {LIFECYCLE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
      ) : null}

      {isCreate ? (
        <details className="form-more-options">
          <summary>More options</summary>
          <div className="form-more-options-body">{moreOptionsFields}</div>
        </details>
      ) : (
        moreOptionsFields
      )}


      {!hideMediaFields && !isCreate && projectId && iconProject ? (
        <div className="form-row project-icon-field">
          <span className="field-label" id={iconFieldId}>
            Project icon
          </span>
          <div className="project-icon-editor" aria-labelledby={iconFieldId}>
            <ProjectIcon project={iconProject} size="md" />
            <div className="project-icon-editor-actions">
              <input
                ref={iconInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                id={`${iconFieldId}-file`}
                disabled={saving || iconBusy}
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  setIconBusy(true);
                  setError(null);
                  try {
                    const blob = await prepareImageForUpload(file);
                    const next = await uploadProjectIcon(projectId, blob);
                    setIconProject(next);
                    onProjectMediaChange?.(next);
                  } catch (err) {
                    setError(
                      err instanceof Error ? err.message : "Icon upload failed",
                    );
                  } finally {
                    setIconBusy(false);
                    if (iconInputRef.current) iconInputRef.current.value = "";
                  }
                }}
              />
              <label
                htmlFor={`${iconFieldId}-file`}
                className="btn btn-sm"
              >
                {iconBusy ? "Working…" : iconProject.icon_object_key ? "Change" : "Upload"}
              </label>
              {iconProject.icon_object_key ? (
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={saving || iconBusy}
                  onClick={async () => {
                    setIconBusy(true);
                    setError(null);
                    try {
                      const next = await deleteProjectIcon(projectId);
                      setIconProject(next);
                      onProjectMediaChange?.(next);
                    } catch (err) {
                      setError(
                        err instanceof Error
                          ? err.message
                          : "Icon remove failed",
                      );
                    } finally {
                      setIconBusy(false);
                    }
                  }}
                >
                  Remove
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {!hideMediaFields && !isCreate && projectId && iconProject ? (
        <div className="form-row project-cover-field">
          <span className="field-label">Project cover</span>
          <div className="project-cover-editor">
            {iconProject.cover_object_key ? (
              <div
                className="project-cover-preview"
                style={{
                  backgroundImage: `url("${projectCoverUrl(projectId, iconProject.updated_at)}")`,
                }}
                aria-hidden="true"
              />
            ) : (
              <p className="muted" style={{ margin: 0, fontSize: "0.85rem" }}>
                Optional landscape cover for cards and detail.
              </p>
            )}
            <div className="project-icon-editor-actions">
              <input
                ref={coverInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="sr-only"
                id={`${iconFieldId}-cover`}
                disabled={saving || coverBusy}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const url = URL.createObjectURL(file);
                  setCoverCropUrl(url);
                  if (coverInputRef.current) coverInputRef.current.value = "";
                }}
              />
              <button
                type="button"
                className="btn btn-sm"
                disabled={saving || coverBusy}
                onClick={() => coverInputRef.current?.click()}
              >
                {coverBusy
                  ? "Working…"
                  : iconProject.cover_object_key
                    ? "Upload Photo"
                    : "Upload Photo"}
              </button>
              <button
                type="button"
                className="btn btn-sm"
                disabled={saving || coverBusy}
                onClick={() => setCoverFinderOpen(true)}
              >
                Search Photos
              </button>
              {iconProject.cover_object_key ? (
                <button
                  type="button"
                  className="btn btn-sm"
                  disabled={saving || coverBusy}
                  onClick={async () => {
                    setCoverBusy(true);
                    setError(null);
                    try {
                      const next = await deleteProjectCover(projectId);
                      setIconProject(next);
                      onProjectMediaChange?.(next);
                    } catch (err) {
                      setError(
                        err instanceof Error
                          ? err.message
                          : "Cover remove failed",
                      );
                    } finally {
                      setCoverBusy(false);
                    }
                  }}
                >
                  Remove
                </button>
              ) : null}
            </div>
          </div>
        </div>
      ) : null}

      {coverFinderOpen && projectId && iconProject ? (
        <CoverFinderModal
          open
          initialQuery={iconProject.name || values.name || ""}
          onClose={() => setCoverFinderOpen(false)}
          onUsePhoto={(objectUrl) => {
            setCoverCropUrl(objectUrl);
          }}
        />
      ) : null}

      {!hideMediaFields && coverCropUrl ? (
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
            if (!blob || !projectId) return;
            setCoverBusy(true);
            setError(null);
            try {
              const next = await uploadProjectCover(projectId, blob);
              setIconProject(next);
              onProjectMediaChange?.(next);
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

      <div className="form-actions">
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? "Saving…" : submitLabel}
        </button>
        {onPauseIntent ? (
          <button
            type="button"
            className="btn"
            onClick={onPauseIntent}
            disabled={saving}
          >
            Pause project…
          </button>
        ) : null}
        {onCancel ? (
          <button
            type="button"
            className="btn"
            onClick={onCancel}
            disabled={saving}
          >
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
