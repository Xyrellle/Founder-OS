import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
} from "react";
import {
  AI_ASSIST_HISTORY_LIMIT,
  type AiAssistMode,
  type AssistHistoryTurn,
  type ProjectAssistResponse,
  type ProjectAssistTaskSuggestion,
  streamAssist,
} from "../lib/ai";
import { createNote, createTask, fetchProjects } from "../lib/api";
import { useModalA11y } from "../lib/modalA11y";
import SafeMarkdown from "./SafeMarkdown";
import type { ProjectDTO } from "../lib/validation";

type AiAssistPanelProps = {
  open: boolean;
  onClose: () => void;
  /** Project id inferred from /projects/:id when present. */
  routeProjectId?: string | null;
  /** Preferred context when opening (route or explicit openAssist). */
  initialProjectId?: string | null;
  onTasksAdded?: () => void;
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
  streaming?: boolean;
};

const PROJECT_QUICK: { mode: AiAssistMode; label: string }[] = [
  { mode: "summary", label: "Summarize" },
  { mode: "next", label: "What next" },
  { mode: "tasks", label: "Turn notes into tasks" },
  { mode: "update", label: "Draft update" },
];

const GLOBAL_QUICK: {
  mode: AiAssistMode;
  label: string;
  message?: string;
}[] = [
  { mode: "next", label: "What should I work on next?" },
  { mode: "summary", label: "Summarize my projects" },
  {
    mode: "ask",
    label: "Which need attention?",
    message: "Which projects need attention right now, and why?",
  },
  {
    mode: "ask",
    label: "Show paused projects",
    message:
      "List paused projects and the clearest next step to resume each one.",
  },
];

function historyToTurns(items: HistoryItem[]): AssistHistoryTurn[] {
  const turns: AssistHistoryTurn[] = [];
  for (const item of [...items].reverse()) {
    turns.push({ role: "user", content: item.label.slice(0, 400) });
    turns.push({
      role: "assistant",
      content: item.response.text.slice(0, 800),
    });
  }
  return turns.slice(-AI_ASSIST_HISTORY_LIMIT);
}

export default function AiAssistPanel({
  open,
  onClose,
  routeProjectId = null,
  initialProjectId = null,
  onTasksAdded,
  onNoteSaved,
}: AiAssistPanelProps) {
  const titleId = useId();
  const askId = useId();
  const pickerId = useId();
  const dialogRef = useModalA11y(open, onClose);
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null,
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const [streamText, setStreamText] = useState("");
  const [streamLabel, setStreamLabel] = useState("");
  const abortRef = useRef<AbortController | null>(null);
  const streamAccRef = useRef("");

  const selectedProject =
    projects.find((p) => p.id === selectedProjectId) ?? null;
  const scope = selectedProjectId ? "project" : "global";

  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      setBusy(false);
      setStreamText("");
      setError(null);
      setPickerOpen(false);
      return;
    }
    setError(null);
    const preferred = initialProjectId ?? routeProjectId ?? null;
    setSelectedProjectId(preferred);
    let cancelled = false;
    fetchProjects({ includeArchive: false })
      .then((list) => {
        if (cancelled) return;
        setProjects(list);
        if (preferred && !list.some((p) => p.id === preferred)) {
          setSelectedProjectId(null);
        }
      })
      .catch(() => {
        if (!cancelled) setProjects([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open, initialProjectId, routeProjectId]);

  function stopGenerating() {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
  }

  async function run(mode: AiAssistMode, message?: string, label?: string) {
    if (busy) return;
    if ((mode === "tasks" || mode === "update") && !selectedProjectId) {
      setError("Select a project first for that action.");
      return;
    }

    setBusy(true);
    setError(null);
    setStreamText("");
    streamAccRef.current = "";
    const displayLabel =
      label ??
      (mode === "ask"
        ? message?.trim() || "Ask"
        : scope === "global"
          ? (GLOBAL_QUICK.find((q) => q.mode === mode && q.message === message)
              ?.label ??
            GLOBAL_QUICK.find((q) => q.mode === mode)?.label ??
            mode)
          : (PROJECT_QUICK.find((q) => q.mode === mode)?.label ?? mode));
    setStreamLabel(displayLabel);

    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const response = await streamAssist(
        {
          scope,
          projectId: selectedProjectId ?? undefined,
          mode,
          message,
          stream: true,
          history: historyToTurns(history),
        },
        {
          signal: ac.signal,
          onToken: (chunk) => {
            streamAccRef.current += chunk;
            setStreamText(streamAccRef.current);
          },
        },
      );

      const selected: Record<number, boolean> = {};
      (response.taskSuggestions ?? []).forEach((_, i) => {
        selected[i] = true;
      });

      setHistory((prev) =>
        [
          {
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
            mode,
            label: displayLabel,
            response,
            selected,
          },
          ...prev,
        ].slice(0, AI_ASSIST_HISTORY_LIMIT),
      );
      setStreamText("");
      if (mode === "ask") setAsk("");
    } catch (err) {
      if (ac.signal.aborted) {
        const partial = streamAccRef.current.trim();
        if (partial) {
          setHistory((prev) =>
            [
              {
                id: `${Date.now()}-stop`,
                mode,
                label: `${displayLabel} (stopped)`,
                response: {
                  mode,
                  text: partial,
                  scope: scope as "project" | "global",
                },
                selected: {},
              },
              ...prev,
            ].slice(0, AI_ASSIST_HISTORY_LIMIT),
          );
        }
        setStreamText("");
        streamAccRef.current = "";
      } else {
        setError(
          err instanceof Error
            ? err.message
            : "AI Assist could not complete that request.",
        );
        setStreamText("");
        streamAccRef.current = "";
      }
    } finally {
      if (abortRef.current === ac) abortRef.current = null;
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
    if (!selectedProjectId) return;
    const suggestions = item.response.taskSuggestions ?? [];
    const titles = suggestions
      .filter((_, i) => item.selected[i])
      .map((t) => t.title.trim())
      .filter(Boolean);
    if (titles.length === 0) return;

    setHistory((prev) =>
      prev.map((h) =>
        h.id === item.id ? { ...h, adding: true, actionMsg: null } : h,
      ),
    );
    try {
      for (const title of titles) {
        await createTask(selectedProjectId, { title });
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
      window.dispatchEvent(new Event("founder-os-ai-tasks-added"));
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
    if (!selectedProjectId) return;
    const body = item.response.text.trim();
    if (!body) return;
    setHistory((prev) =>
      prev.map((h) =>
        h.id === item.id ? { ...h, savingDraft: true, actionMsg: null } : h,
      ),
    );
    try {
      await createNote(selectedProjectId, {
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
      window.dispatchEvent(new Event("founder-os-ai-note-saved"));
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

  const subtext = selectedProject
    ? `Helping with ${selectedProject.name}`
    : "Ask about your Founder OS projects.";

  const pickerProjects = projects;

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
            <p className="muted ai-assist-sub">{subtext}</p>
          </div>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        <div className="ai-assist-context">
          {selectedProject ? (
            <p className="ai-assist-context-line">
              <span className="muted">Context:</span>{" "}
              <strong>{selectedProject.name}</strong>
            </p>
          ) : (
            <p className="ai-assist-context-line muted">
              Global context — lightweight project index
            </p>
          )}
          <button
            type="button"
            className="btn btn-sm"
            onClick={() => setPickerOpen((v) => !v)}
            aria-expanded={pickerOpen}
            aria-controls={pickerId}
          >
            {selectedProject ? "Change project" : "Select project"}
          </button>
        </div>

        {pickerOpen ? (
          <div id={pickerId} className="ai-assist-picker">
            <label className="sr-only" htmlFor={`${pickerId}-select`}>
              Choose project context
            </label>
            <select
              id={`${pickerId}-select`}
              className="ai-assist-picker-select"
              value={selectedProjectId ?? ""}
              onChange={(e) => {
                const v = e.target.value;
                setSelectedProjectId(v ? v : null);
                setPickerOpen(false);
                setHistory([]);
              }}
            >
              <option value="">All projects (global)</option>
              {pickerProjects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                  {p.lifecycle_state === "PAUSED" ? " · Paused" : ""}
                  {p.needs_attention ? " · Attention" : ""}
                </option>
              ))}
            </select>
          </div>
        ) : null}

        <div className="ai-assist-quick" role="toolbar" aria-label="Quick actions">
          {(selectedProjectId ? PROJECT_QUICK : GLOBAL_QUICK).map((q) => (
            <button
              key={q.label}
              type="button"
              className="btn btn-sm ai-assist-chip"
              disabled={busy}
              onClick={() => {
                const message =
                  "message" in q && typeof (q as { message?: unknown }).message === "string"
                    ? (q as { message: string }).message
                    : undefined;
                void run(q.mode, message, q.label);
              }}
            >
              {q.label}
            </button>
          ))}
        </div>

        <form className="ai-assist-ask" onSubmit={(e) => void onAsk(e)}>
          <label htmlFor={askId} className="sr-only">
            {selectedProject
              ? "Ask about this project"
              : "Ask about your projects"}
          </label>
          <textarea
            id={askId}
            className="ai-assist-ask-input"
            rows={2}
            placeholder={
              selectedProject
                ? "Ask anything about this project…"
                : "Ask about your Founder OS projects…"
            }
            value={ask}
            disabled={busy}
            onChange={(e) => setAsk(e.target.value)}
            maxLength={2000}
          />
          <div className="ai-assist-ask-actions">
            <button
              type="submit"
              className="btn btn-primary btn-sm"
              disabled={busy || !ask.trim()}
            >
              Ask
            </button>
            {busy ? (
              <button
                type="button"
                className="btn btn-sm"
                onClick={stopGenerating}
              >
                Stop
              </button>
            ) : null}
          </div>
        </form>

        {error ? (
          <div className="error-banner" role="alert">
            {error}
          </div>
        ) : null}

        {busy ? (
          <div className="ai-assist-live" aria-live="polite">
            <p className="muted ai-assist-busy">
              <span className="ai-assist-spark" aria-hidden="true">
                ✦
              </span>{" "}
              Thinking…
            </p>
            {streamText ? (
              <article className="ai-assist-card ai-assist-card-streaming">
                <header className="ai-assist-card-head">
                  <strong>{streamLabel || "Response"}</strong>
                </header>
                <div className="ai-assist-card-body">
                  <SafeMarkdown text={streamText} />
                </div>
              </article>
            ) : null}
          </div>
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
              </header>
              <div className="ai-assist-card-body">
                <SafeMarkdown text={item.response.text} />
                {item.response.fallbackLabel ? (
                  <span className="ai-assist-fallback-label muted">
                    {item.response.fallbackLabel}
                  </span>
                ) : null}
              </div>
              {item.mode === "tasks" &&
              (item.response.taskSuggestions?.length ?? 0) > 0 &&
              selectedProjectId ? (
                <div className="ai-assist-tasks">
                  <ul className="ai-assist-task-list">
                    {(
                      item.response
                        .taskSuggestions as ProjectAssistTaskSuggestion[]
                    ).map((t, i) => (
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
                    ))}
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
              {item.mode === "update" && selectedProjectId ? (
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
