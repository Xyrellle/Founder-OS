import { useState, type FormEvent } from "react";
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
  /** Lifecycle values hidden from the select (e.g. PAUSED/CLOSED — use dedicated flows). */
  excludeLifecycle?: LifecycleState[];
  onPauseIntent?: () => void;
  /** When true, lifecycle select is disabled (e.g. CLOSED projects). */
  lifecycleLocked?: boolean;
  /** Create mode: guided labels + create defaults. */
  mode?: "create" | "edit";
};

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
}: ProjectFormProps) {
  const [values, setValues] = useState<ProjectFormValues>(() =>
    toValues(initial, mode),
  );
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<
    Partial<Record<keyof ProjectFormValues, string>>
  >({});
  const [saving, setSaving] = useState(false);
  const lifecycleOptions = LIFECYCLE_STATES.filter(
    (s) => !excludeLifecycle.includes(s) || s === values.lifecycle_state,
  );
  const isCreate = mode === "create";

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

  const nameLabel = isCreate ? "What are you working on?" : "Name";
  const objectiveLabel = isCreate
    ? "What are you trying to achieve?"
    : "Objective";
  const currentStateLabel = isCreate
    ? "Where is this project right now?"
    : "Current state";
  const nextActionLabel = isCreate
    ? "What should you do next?"
    : "Next action";

  const advancedFields = (
    <>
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
          aria-describedby={
            fieldErrors.short_description
              ? "short_description-error"
              : isCreate
                ? "short_description-help"
                : undefined
          }
          disabled={saving}
        />
        {isCreate && !fieldErrors.short_description ? (
          <p id="short_description-help" className="field-help muted">
            One-line context shown in the project library.
          </p>
        ) : null}
        {fieldErrors.short_description ? (
          <p id="short_description-error" className="field-error" role="alert">
            {fieldErrors.short_description}
          </p>
        ) : null}
      </div>

      <div className="form-row two-col">
        <div className="form-row">
          <label htmlFor="lifecycle_state">Lifecycle</label>
          <select
            id="lifecycle_state"
            name="lifecycle_state"
            value={values.lifecycle_state}
            onChange={(e) =>
              update("lifecycle_state", e.target.value as LifecycleState)
            }
            disabled={saving || lifecycleLocked}
            aria-describedby={isCreate ? "lifecycle-help" : undefined}
          >
            {lifecycleOptions.map((s) => (
              <option key={s} value={s}>
                {LIFECYCLE_LABELS[s]}
              </option>
            ))}
          </select>
          {isCreate ? (
            <p id="lifecycle-help" className="field-help muted">
              Defaults to Planning. Pause and Close use dedicated actions later.
            </p>
          ) : null}
        </div>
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
          <label htmlFor="category">Category (optional)</label>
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
          aria-describedby={
            fieldErrors.name
              ? "name-error"
              : isCreate
                ? "name-help"
                : undefined
          }
          disabled={saving}
          autoFocus={isCreate}
        />
        {isCreate && !fieldErrors.name ? (
          <p id="name-help" className="field-help muted">
            Short, recognizable title for the inventory and command center.
          </p>
        ) : null}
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
          aria-describedby={isCreate ? "objective-help" : undefined}
          disabled={saving}
        />
        {isCreate ? (
          <p id="objective-help" className="field-help muted">
            What success looks like for this project.
          </p>
        ) : null}
      </div>

      <div className="form-row">
        <label htmlFor="current_state">{currentStateLabel}</label>
        <textarea
          id="current_state"
          name="current_state"
          value={values.current_state}
          onChange={(e) => update("current_state", e.target.value)}
          aria-describedby={isCreate ? "current_state-help" : undefined}
          disabled={saving}
        />
        {isCreate ? (
          <p id="current_state-help" className="field-help muted">
            Where things stand right now (optional at create).
          </p>
        ) : null}
      </div>

      <div className="form-row">
        <label htmlFor="next_action">{nextActionLabel}</label>
        <textarea
          id="next_action"
          name="next_action"
          value={values.next_action}
          onChange={(e) => update("next_action", e.target.value)}
          aria-describedby={isCreate ? "next_action-help" : undefined}
          disabled={saving}
        />
        {isCreate ? (
          <p id="next_action-help" className="field-help muted">
            The single next step you would take if you opened this today.
          </p>
        ) : null}
      </div>

      {isCreate ? (
        <details className="form-more-options">
          <summary>More options</summary>
          <div className="form-more-options-body">{advancedFields}</div>
        </details>
      ) : (
        <>
          {advancedFields}
        </>
      )}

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
