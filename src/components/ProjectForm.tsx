import { useState, type FormEvent } from "react";
import {
  LIFECYCLE_LABELS,
  LIFECYCLE_STATES,
  PRIORITIES,
  PRIORITY_LABELS,
  type LifecycleState,
  type Priority,
} from "../lib/constants";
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
  /** Lifecycle values hidden from the select (e.g. PAUSED — use pause API). */
  excludeLifecycle?: LifecycleState[];
  onPauseIntent?: () => void;
};

function toValues(
  initial?: Partial<ProjectFormValues> | ProjectDTO,
): ProjectFormValues {
  return {
    name: initial?.name ?? "",
    objective: initial?.objective ?? "",
    short_description: initial?.short_description ?? "",
    lifecycle_state: initial?.lifecycle_state ?? "WAITING",
    priority: initial?.priority ?? "NORMAL",
    current_state: initial?.current_state ?? "",
    blocker: initial?.blocker ?? "",
    needs_attention: initial?.needs_attention ?? false,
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
}: ProjectFormProps) {
  const [values, setValues] = useState<ProjectFormValues>(() =>
    toValues(initial),
  );
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const lifecycleOptions = LIFECYCLE_STATES.filter(
    (s) => !excludeLifecycle.includes(s) || s === values.lifecycle_state,
  );

  function update<K extends keyof ProjectFormValues>(
    key: K,
    value: ProjectFormValues[K],
  ) {
    setValues((v) => ({ ...v, [key]: value }));
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    setSaving(true);
    try {
      await onSubmit(values);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form className="form-grid card" onSubmit={handleSubmit}>
      {error ? <div className="error-banner">{error}</div> : null}

      <div className="form-row">
        <label htmlFor="name">Name</label>
        <input
          id="name"
          type="text"
          required
          value={values.name}
          onChange={(e) => update("name", e.target.value)}
        />
      </div>

      <div className="form-row">
        <label htmlFor="short_description">Short description</label>
        <input
          id="short_description"
          type="text"
          value={values.short_description}
          onChange={(e) => update("short_description", e.target.value)}
        />
      </div>

      <div className="form-row">
        <label htmlFor="objective">Objective</label>
        <textarea
          id="objective"
          value={values.objective}
          onChange={(e) => update("objective", e.target.value)}
        />
      </div>

      <div className="form-row two-col">
        <div className="form-row">
          <label htmlFor="lifecycle_state">Lifecycle</label>
          <select
            id="lifecycle_state"
            value={values.lifecycle_state}
            onChange={(e) =>
              update("lifecycle_state", e.target.value as LifecycleState)
            }
          >
            {lifecycleOptions.map((s) => (
              <option key={s} value={s}>
                {LIFECYCLE_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        <div className="form-row">
          <label htmlFor="priority">Priority</label>
          <select
            id="priority"
            value={values.priority}
            onChange={(e) => update("priority", e.target.value as Priority)}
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
        <label htmlFor="current_state">Current state</label>
        <textarea
          id="current_state"
          value={values.current_state}
          onChange={(e) => update("current_state", e.target.value)}
        />
      </div>

      <div className="form-row">
        <label htmlFor="next_action">Next action</label>
        <textarea
          id="next_action"
          value={values.next_action}
          onChange={(e) => update("next_action", e.target.value)}
        />
      </div>

      <div className="form-row">
        <label htmlFor="blocker">Blocker</label>
        <textarea
          id="blocker"
          value={values.blocker}
          onChange={(e) => update("blocker", e.target.value)}
        />
      </div>

      <div className="form-row two-col">
        <div className="form-row">
          <label htmlFor="category">Category (optional)</label>
          <input
            id="category"
            type="text"
            value={values.category}
            onChange={(e) => update("category", e.target.value)}
          />
        </div>
        <div className="form-row" style={{ justifyContent: "end" }}>
          <div className="checkbox-row" style={{ marginTop: "1.4rem" }}>
            <input
              id="needs_attention"
              type="checkbox"
              checked={values.needs_attention}
              onChange={(e) => update("needs_attention", e.target.checked)}
            />
            <label htmlFor="needs_attention">Needs attention</label>
          </div>
        </div>
      </div>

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
          <button type="button" className="btn" onClick={onCancel} disabled={saving}>
            Cancel
          </button>
        ) : null}
      </div>
    </form>
  );
}
