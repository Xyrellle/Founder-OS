import { useEffect, useId, useState, type FormEvent } from "react";
import {
  type AiAssistMode,
  type ProjectAssistResponse,
  type ProjectAssistTaskSuggestion,
  requestProjectAssist,
} from "../lib/ai";
import { createNote, createTask } from "../lib/api";
import { useModalA11y } from "../lib/modalA11y";

type ProjectAiAssistProps = {
  projectId: string;
  open: boolean;
  onClose: () => void;
  /** Called after founder explicitly adds tasks so Tasks tab can refresh. */
  onTasksAdded?: () => void;
  /** Called after founder explicitly saves a draft note. */
  onNoteSaved?: () => void;
};

type HistoryItem = {
  id: string;
  mode: AiAssistMode;
  label: string;
  response: ProjectAssistResponse;
  selected: Record<number, boolean>;
  adding?: boolean;
  savingDraft?: boolean;
  actionMsg?: string | null;
};

const QUICK: { mode: AiAssistMode; label: string }[] = [
  { mode: "summary", label: "Summarize" },
  { mode: "next", label: "What next" },
  { mode: "tasks", label: "Turn notes into tasks" },
  { mode: "update", label: "Draft update" },
];

export default function ProjectAiAssist({
  projectId,
  open,
  onClose,
  onTasksAdded,
  onNoteSaved,
}: ProjectAiAssistProps) {
  const titleId = useId();
  const askId = useId();
  const dialogRef = useModalA11y(open, onClose);
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);

  useEffect(() => {
    if (!open) return;
    setError(null);
  }, [open, projectId]);

  async function run(mode: AiAssistMode, message?: string) {
    setBusy(true);
    setError(null);
    try {
      const response = await requestProjectAssist({
        projectId,
        mode,
        message,
      });
      const label =
        mode === "ask"
          ? message?.trim() || "Ask"
          : (QUICK.find((q) => q.mode === mode)?.label ?? mode);
      const selected: Record<number, boolean> = {};
      (response.taskSuggestions ?? []).forEach((_, i) => {
        selected[i] = true;
      });
      setHistory((prev) => [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
          mode,
          label,
          response,
          selected,
        },
        ...prev,
      ]);
      if (mode === "ask") setAsk("");
    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : "AI Assist could not complete that request.",
      );
    } finally {
      setBusy(false);
    }
  }

  async function onAsk(e: FormEvent) {
    e.preventDefault();
    const message = ask.trim();
    if (!message || busy) return;
    await run("ask", message);
  }

  function toggleSelected(itemId: string, index: number) {
    setHistory((prev) =>
      prev.map((h) =>
        h.id !== itemId
          ? h
          : {
              ...h,
              selected: { ...h.selected, [index]: !h.selected[index] },
            },
      ),
    );
  }

  async function addSelected(item: HistoryItem) {
    const suggestions = item.response.taskSuggestions ?? [];
    const titles = suggestions
      .filter((_, i) => item.selected[i])
      .map((t) => t.title.trim())
      .filter(Boolean);
    if (titles.length === 0) return;

    setHistory((prev) =>
      prev.map((h) => (h.id === item.id ? { ...h, adding: true, actionMsg: null } : h)),
    );
    try {
      for (const title of titles) {
        await createTask(projectId, { title });
      }
      setHistory((prev) =>
        prev.map((h) =>
          h.id === item.id
            ? {
                ...h,
                adding: false,
                actionMsg: `Added ${titles.length} task${titles.length === 1 ? "" : "s"}.`,
                selected: Object.fromEntries(
                  suggestions.map((_, i) => [i, false]),
                ),
              }
            : h,
        ),
      );
      onTasksAdded?.();
    } catch (err) {
      setHistory((prev) =>
        prev.map((h) =>
          h.id === item.id
            ? {
                ...h,
                adding: false,
                actionMsg:
                  err instanceof Error ? err.message : "Could not add tasks",
              }
            : h,
        ),
      );
    }
  }

  async function saveDraft(item: HistoryItem) {
    const body = item.response.text.trim();
    if (!body) return;
    setHistory((prev) =>
      prev.map((h) =>
        h.id === item.id ? { ...h, savingDraft: true, actionMsg: null } : h,
      ),
    );
    try {
      await createNote(projectId, {
        title: "AI draft update",
        body,
        kind: "NOTE",
      });
      setHistory((prev) =>
        prev.map((h) =>
          h.id === item.id
            ? { ...h, savingDraft: false, actionMsg: "Saved as note." }
            : h,
        ),
      );
      onNoteSaved?.();
    } catch (err) {
      setHistory((prev) =>
        prev.map((h) =>
          h.id === item.id
            ? {
                ...h,
                savingDraft: false,
                actionMsg:
                  err instanceof Error ? err.message : "Could not save note",
              }
            : h,
        ),
      );
    }
  }

  if (!open) return null;

  return (
    <div
      className="modal-backdrop ai-assist-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className="modal card ai-assist-panel glass-panel"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ai-assist-header">
          <div>
            <h2 id={titleId} className="ai-assist-title">
              <span className="ai-assist-spark" aria-hidden="true">
                ✦
              </span>{" "}
              AI Assist
            </h2>
            <p className="muted ai-assist-sub">
              Optional. Nothing is saved or changed until you approve.
            </p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="ai-assist-quick" role="toolbar" aria-label="Quick actions">
          {QUICK.map((q) => (
            <button
              key={q.mode}
              type="button"
              className="btn btn-sm ai-assist-chip"
              disabled={busy}
              onClick={() => void run(q.mode)}
            >
              {q.label}
            </button>
          ))}
        </div>

        <form className="ai-assist-ask" onSubmit={(e) => void onAsk(e)}>
          <label htmlFor={askId} className="sr-only">
            Ask about this project
          </label>
          <textarea
            id={askId}
            className="ai-assist-ask-input"
            rows={2}
            placeholder="Ask anything about this project…"
            value={ask}
            disabled={busy}
            onChange={(e) => setAsk(e.target.value)}
            maxLength={2000}
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={busy || !ask.trim()}
          >
            {busy ? "Working…" : "Ask"}
          </button>
        </form>

        {error ? (
          <div className="error-banner" role="alert">
            {error}
          </div>
        ) : null}

        {busy ? (
          <p className="muted ai-assist-busy" aria-live="polite">
            <span className="ai-assist-spark" aria-hidden="true">
              ✦
            </span>{" "}
            Thinking…
          </p>
        ) : null}

        <div className="ai-assist-history">
          {history.length === 0 && !busy ? (
            <p className="muted" style={{ margin: 0 }}>
              Pick a quick action or ask a question. History stays in this panel
              only.
            </p>
          ) : null}
          {history.map((item) => (
            <article key={item.id} className="ai-assist-card">
              <header className="ai-assist-card-head">
                <strong>{item.label}</strong>
                {item.response.unavailable ? (
                  <span className="badge">Unavailable</span>
                ) : null}
              </header>
              <div className="ai-assist-card-body">{item.response.text}</div>
              {item.mode === "tasks" &&
              (item.response.taskSuggestions?.length ?? 0) > 0 ? (
                <div className="ai-assist-tasks">
                  <ul className="ai-assist-task-list">
                    {(item.response.taskSuggestions as ProjectAssistTaskSuggestion[]).map(
                      (t, i) => (
                        <li key={`${item.id}-t-${i}`}>
                          <label className="ai-assist-task-row">
                            <input
                              type="checkbox"
                              checked={Boolean(item.selected[i])}
                              disabled={item.adding || busy}
                              onChange={() => toggleSelected(item.id, i)}
                            />
                            <span>{t.title}</span>
                          </label>
                        </li>
                      ),
                    )}
                  </ul>
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={
                      item.adding ||
                      busy ||
                      !(item.response.taskSuggestions ?? []).some(
                        (_, i) => item.selected[i],
                      )
                    }
                    onClick={() => void addSelected(item)}
                  >
                    {item.adding ? "Adding…" : "Add selected"}
                  </button>
                </div>
              ) : null}
              {item.mode === "update" && !item.response.unavailable ? (
                <div className="ai-assist-draft-actions">
                  <button
                    type="button"
                    className="btn btn-primary btn-sm"
                    disabled={item.savingDraft || busy}
                    onClick={() => void saveDraft(item)}
                  >
                    {item.savingDraft ? "Saving…" : "Save as note"}
                  </button>
                </div>
              ) : null}
              {item.actionMsg ? (
                <p className="muted ai-assist-action-msg">{item.actionMsg}</p>
              ) : null}
            </article>
          ))}
        </div>
      </div>
    </div>
  );
}
