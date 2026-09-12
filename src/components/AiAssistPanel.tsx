import {
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import {
  AI_ASSIST_HISTORY_LIMIT,
  assistChatContextKey,
  boundAssistHistory,
  persistAssistChat,
  readStoredAssistChat,
  type AiAssistMode,
  type AssistHistoryTurn,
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
  /** assist = classic drawer; jarvis = JARVIS v0.1 foundation chrome */
  branding?: "assist" | "jarvis";
  pageContext?: {
    route: string;
    area: string;
    projectId: string | null;
    projectName: string | null;
    section?: string | null;
  } | null;
};

type ChatMsg = {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode?: AiAssistMode;
  taskSuggestions?: ProjectAssistTaskSuggestion[];
  selected?: Record<number, boolean>;
  adding?: boolean;
  savingDraft?: boolean;
  actionMsg?: string | null;
  fallbackLabel?: string;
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

function newId(prefix: string): string {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

function messagesToHistory(messages: ChatMsg[]): AssistHistoryTurn[] {
  const turns: AssistHistoryTurn[] = [];
  for (const m of messages) {
    if (m.streaming) continue;
    const content = m.content.trim();
    if (!content) continue;
    turns.push({ role: m.role, content });
  }
  return boundAssistHistory(turns);
}

function restoreMessages(contextKey: string): ChatMsg[] {
  const stored = readStoredAssistChat(contextKey);
  if (!stored) return [];
  return stored.messages
    .filter((m) => m.role === "user" || m.role === "assistant")
    .slice(-AI_ASSIST_HISTORY_LIMIT)
    .map((m) => ({
      id: m.id || newId("restored"),
      role: m.role,
      content: m.content,
      mode: m.mode,
      fallbackLabel: m.fallbackLabel,
      taskSuggestions: m.taskSuggestions,
      selected:
        m.taskSuggestions && m.taskSuggestions.length > 0
          ? Object.fromEntries(m.taskSuggestions.map((_, i) => [i, true]))
          : undefined,
    }));
}

export default function AiAssistPanel({
  open,
  onClose,
  routeProjectId = null,
  initialProjectId = null,
  onTasksAdded,
  onNoteSaved,
  branding = "assist",
  pageContext = null,
}: AiAssistPanelProps) {
  const titleId = useId();
  const askId = useId();
  const pickerId = useId();
  const dialogRef = useModalA11y(open, onClose);
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<string | null>(
    null,
  );
  const [pickerOpen, setPickerOpen] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const streamAccRef = useRef("");
  const streamMsgIdRef = useRef<string | null>(null);
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const stickToBottomRef = useRef(true);
  const contextKeyRef = useRef<string>(assistChatContextKey(null));
  const hydratedRef = useRef(false);

  const selectedProject =
    projects.find((p) => p.id === selectedProjectId) ?? null;
  const scope = selectedProjectId ? "project" : "global";
  const contextKey = assistChatContextKey(selectedProjectId);

  // Open / preferred context
  useEffect(() => {
    if (!open) {
      abortRef.current?.abort();
      abortRef.current = null;
      setBusy(false);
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

  // Context switch → reset / restore thread (avoid mixing projects)
  useEffect(() => {
    if (!open) return;
    const key = assistChatContextKey(selectedProjectId);
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      contextKeyRef.current = key;
      setMessages(restoreMessages(key));
      return;
    }
    if (contextKeyRef.current === key) return;
    contextKeyRef.current = key;
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
    streamAccRef.current = "";
    streamMsgIdRef.current = null;
    setAsk("");
    setError(null);
    setMessages(restoreMessages(key));
    stickToBottomRef.current = true;
  }, [open, selectedProjectId]);

  // Persist ephemeral thread while panel open
  useEffect(() => {
    if (!open || busy) return;
    persistAssistChat({
      contextKey,
      messages: messages
        .filter((m) => !m.streaming && m.content.trim())
        .map((m) => ({
          id: m.id,
          role: m.role,
          content: m.content,
          mode: m.mode,
          fallbackLabel: m.fallbackLabel,
          taskSuggestions: m.taskSuggestions,
        })),
    });
  }, [open, busy, contextKey, messages]);

  function onScrollThread() {
    const el = scrollRef.current;
    if (!el) return;
    const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
    stickToBottomRef.current = dist < 80;
  }

  useLayoutEffect(() => {
    if (!open) return;
    const el = scrollRef.current;
    if (!el || !stickToBottomRef.current) return;
    el.scrollTop = el.scrollHeight;
  }, [open, messages, busy]);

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

    const userContent =
      mode === "ask" ? message?.trim() || displayLabel : displayLabel;

    const historyForRequest = messagesToHistory(messages);
    const userMsg: ChatMsg = {
      id: newId("u"),
      role: "user",
      content: userContent,
      mode,
    };
    const assistantId = newId("a");
    streamMsgIdRef.current = assistantId;
    streamAccRef.current = "";

    setBusy(true);
    setError(null);
    stickToBottomRef.current = true;
    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: assistantId,
        role: "assistant",
        content: "",
        mode,
        streaming: true,
      },
    ]);

    const ac = new AbortController();
    abortRef.current = ac;

    try {
      const response = await streamAssist(
        {
          scope,
          projectId: selectedProjectId ?? undefined,
          mode,
          message: mode === "ask" ? userContent : message,
          stream: true,
          history: historyForRequest,
          pageContext: pageContext
            ? {
                route: pageContext.route,
                area: pageContext.area,
                projectId: pageContext.projectId,
                projectName: pageContext.projectName,
                section: pageContext.section ?? null,
              }
            : null,
          surface: branding === "jarvis" ? "jarvis" : "assist",
        },
        {
          signal: ac.signal,
          onToken: (chunk) => {
            streamAccRef.current += chunk;
            const acc = streamAccRef.current;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? { ...m, content: acc, streaming: true }
                  : m,
              ),
            );
          },
        },
      );

      const selected: Record<number, boolean> = {};
      (response.taskSuggestions ?? []).forEach((_, i) => {
        selected[i] = true;
      });

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: response.text,
                mode,
                streaming: false,
                taskSuggestions: response.taskSuggestions,
                selected,
                fallbackLabel: response.fallbackLabel,
              }
            : m,
        ),
      );
      if (mode === "ask") setAsk("");
    } catch (err) {
      if (ac.signal.aborted) {
        const partial = streamAccRef.current.trim();
        if (partial) {
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: partial,
                    streaming: false,
                    mode,
                  }
                : m,
            ),
          );
        } else {
          setMessages((prev) => prev.filter((m) => m.id !== assistantId));
        }
      } else {
        setMessages((prev) =>
          prev.filter((m) => m.id !== assistantId && m.id !== userMsg.id),
        );
        setError(
          err instanceof Error
            ? err.message
            : "AI Assist could not complete that request.",
        );
      }
      streamAccRef.current = "";
    } finally {
      if (abortRef.current === ac) abortRef.current = null;
      streamMsgIdRef.current = null;
      setBusy(false);
    }
  }

  async function onAsk(e: FormEvent) {
    e.preventDefault();
    const message = ask.trim();
    if (!message || busy) return;
    await run("ask", message);
  }

  function onComposerKeyDown(e: KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (busy || !ask.trim()) return;
      void run("ask", ask.trim());
    }
  }

  function toggleSelected(itemId: string, index: number) {
    setMessages((prev) =>
      prev.map((h) =>
        h.id !== itemId
          ? h
          : {
              ...h,
              selected: { ...h.selected, [index]: !h.selected?.[index] },
            },
      ),
    );
  }

  async function addSelected(item: ChatMsg) {
    if (!selectedProjectId) return;
    const suggestions = item.taskSuggestions ?? [];
    const titles = suggestions
      .filter((_, i) => item.selected?.[i])
      .map((t) => t.title.trim())
      .filter(Boolean);
    if (titles.length === 0) return;

    setMessages((prev) =>
      prev.map((h) =>
        h.id === item.id ? { ...h, adding: true, actionMsg: null } : h,
      ),
    );
    try {
      for (const title of titles) {
        await createTask(selectedProjectId, { title });
      }
      setMessages((prev) =>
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
      setMessages((prev) =>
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

  async function saveDraft(item: ChatMsg) {
    if (!selectedProjectId) return;
    const body = item.content.trim();
    if (!body) return;
    setMessages((prev) =>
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
      setMessages((prev) =>
        prev.map((h) =>
          h.id === item.id
            ? { ...h, savingDraft: false, actionMsg: "Saved as note." }
            : h,
        ),
      );
      onNoteSaved?.();
      window.dispatchEvent(new Event("founder-os-ai-note-saved"));
    } catch (err) {
      setMessages((prev) =>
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

  const contextLabel = selectedProject ? selectedProject.name : "All projects";

  return (
    <div
      className="modal-backdrop ai-assist-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        className={`modal card ai-assist-panel glass-panel${branding === "jarvis" ? " is-jarvis" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ai-assist-header">
          <div>
            <h2 id={titleId} className="ai-assist-title">
              {branding === "jarvis" ? (
                <>
                  <span className="jarvis-orb" aria-hidden="true" /> JARVIS
                </>
              ) : (
                <>
                  <span className="ai-assist-spark" aria-hidden="true">
                    ✦
                  </span>{" "}
                  AI Assist
                </>
              )}
            </h2>
            <p className="muted ai-assist-sub ai-assist-context-line">
              <span className="ai-assist-context-label">
                {branding === "jarvis" ? "Page" : "Context"}
              </span>{" "}
              <strong>{contextLabel}</strong>
            </p>
            {branding === "jarvis" && pageContext ? (
              <p className="jarvis-context-chip" title={`${pageContext.area} · ${pageContext.route}`}>
                {pageContext.area}
                {pageContext.projectName ? ` · ${pageContext.projectName}` : ""}
              </p>
            ) : null}
          </div>
          <div className="ai-assist-header-actions">
            <button
              type="button"
              className="btn btn-sm"
              onClick={() => setPickerOpen((v) => !v)}
              aria-expanded={pickerOpen}
              aria-controls={pickerId}
            >
              {selectedProject ? "Change project" : "Select project"}
            </button>
            <button type="button" className="btn btn-sm" onClick={onClose}>
              Close
            </button>
          </div>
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
              }}
            >
              <option value="">All projects (global)</option>
              {projects.map((p) => (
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
                  "message" in q &&
                  typeof (q as { message?: unknown }).message === "string"
                    ? (q as { message: string }).message
                    : undefined;
                void run(q.mode, message, q.label);
              }}
            >
              {q.label}
            </button>
          ))}
        </div>

        {error ? (
          <div className="error-banner" role="alert">
            {error}
          </div>
        ) : null}

        <div
          className="ai-assist-thread"
          ref={scrollRef}
          onScroll={onScrollThread}
          aria-live="polite"
        >
          {messages.length === 0 && !busy ? (
            <p className="muted ai-assist-empty">
              Say hi, ask anything, or tap a quick action. Thread stays while
              this panel is open.
            </p>
          ) : null}

          {messages.map((item) =>
            item.role === "user" ? (
              <div key={item.id} className="ai-assist-bubble ai-assist-bubble-user">
                <span className="ai-assist-bubble-role">You</span>
                <div className="ai-assist-bubble-body">{item.content}</div>
              </div>
            ) : (
              <div
                key={item.id}
                className={`ai-assist-bubble ai-assist-bubble-ai${item.streaming ? " ai-assist-bubble-streaming" : ""}`}
              >
                <span className="ai-assist-bubble-role">
                  <span className="ai-assist-spark" aria-hidden="true">
                    ✦
                  </span>{" "}
                  AI
                  {item.streaming && !item.content ? " · Thinking…" : ""}
                </span>
                <div className="ai-assist-bubble-body">
                  {item.content ? (
                    <SafeMarkdown text={item.content} />
                  ) : item.streaming ? (
                    <span className="muted">…</span>
                  ) : null}
                  {item.fallbackLabel ? (
                    <span className="ai-assist-fallback-label muted">
                      {item.fallbackLabel}
                    </span>
                  ) : null}
                </div>
                {item.mode === "tasks" &&
                (item.taskSuggestions?.length ?? 0) > 0 &&
                selectedProjectId &&
                !item.streaming ? (
                  <div className="ai-assist-tasks">
                    <ul className="ai-assist-task-list">
                      {(item.taskSuggestions as ProjectAssistTaskSuggestion[]).map(
                        (t, i) => (
                          <li key={`${item.id}-t-${i}`}>
                            <label className="ai-assist-task-row">
                              <input
                                type="checkbox"
                                checked={Boolean(item.selected?.[i])}
                                disabled={item.adding || busy}
                                onChange={() => toggleSelected(item.id, i)}
                              />
                              <span>{t.title}</span>
                            </label>
                          </li>
                        ),
                      )}
                    </ul>
                    <div className="ai-assist-write-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={
                          item.adding ||
                          busy ||
                          !(item.taskSuggestions ?? []).some(
                            (_, i) => item.selected?.[i],
                          )
                        }
                        onClick={() => void addSelected(item)}
                      >
                        {item.adding ? "Adding…" : "Approve"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={item.adding || busy}
                        onClick={() =>
                          setMessages((prev) =>
                            prev.map((h) =>
                              h.id === item.id
                                ? {
                                    ...h,
                                    taskSuggestions: undefined,
                                    selected: undefined,
                                    actionMsg: "Cancelled.",
                                  }
                                : h,
                            ),
                          )
                        }
                      >
                        Cancel
                      </button>
                    </div>
                  </div>
                ) : null}
                {item.mode === "update" &&
                selectedProjectId &&
                !item.streaming ? (
                  <div className="ai-assist-draft-actions ai-assist-write-actions">
                    <button
                      type="button"
                      className="btn btn-primary btn-sm"
                      disabled={item.savingDraft || busy}
                      onClick={() => void saveDraft(item)}
                    >
                      {item.savingDraft ? "Saving…" : "Approve"}
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      disabled={item.savingDraft || busy}
                      onClick={() =>
                        setMessages((prev) =>
                          prev.map((h) =>
                            h.id === item.id
                              ? { ...h, mode: "ask", actionMsg: "Cancelled." }
                              : h,
                          ),
                        )
                      }
                    >
                      Cancel
                    </button>
                  </div>
                ) : null}
                {item.actionMsg ? (
                  <p className="muted ai-assist-action-msg">{item.actionMsg}</p>
                ) : null}
              </div>
            ),
          )}
        </div>

        <form className="ai-assist-composer" onSubmit={(e) => void onAsk(e)}>
          <label htmlFor={askId} className="sr-only">
            Message AI Assist
          </label>
          <textarea
            id={askId}
            className="ai-assist-ask-input"
            rows={2}
            placeholder={
              selectedProject ? "Ask anything…" : "Message AI Assist…"
            }
            value={ask}
            disabled={busy}
            onChange={(e) => setAsk(e.target.value)}
            onKeyDown={onComposerKeyDown}
            maxLength={2000}
          />
          <div className="ai-assist-ask-actions">
            {busy ? (
              <button
                type="button"
                className="btn btn-sm"
                onClick={stopGenerating}
              >
                Stop
              </button>
            ) : (
              <button
                type="submit"
                className="btn btn-primary btn-sm"
                disabled={!ask.trim()}
              >
                Send
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}

