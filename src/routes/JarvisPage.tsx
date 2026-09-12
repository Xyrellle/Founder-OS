import {
  useCallback,
  useEffect,
  useId,
  useMemo,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
} from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAiAssist } from "../components/AiAssistProvider";
import JarvisOrb from "../components/JarvisOrb";
import SafeMarkdown from "../components/SafeMarkdown";
import {
  createNote,
  createTask,
  fetchDashboard,
  fetchProjects,
} from "../lib/api";
import {
  boundAssistHistory,
  isAiAssistMode,
  parseTaskSuggestions,
  streamAssist,
  type AiAssistMode,
  type AssistHistoryTurn,
  type ProjectAssistTaskSuggestion,
} from "../lib/ai";
import { formatJarvisContextLine, type JarvisPageContext } from "../lib/jarvis";
import {
  JARVIS_QUICK_NAV,
  jarvisQuickAsks,
  parseJarvisActions,
  type JarvisNavAction,
} from "../lib/jarvisTools";
import type { DashboardPayload } from "../lib/dashboard";
import type { ProjectDTO } from "../lib/validation";

type ChatMsg = {
  id: string;
  role: "user" | "assistant";
  content: string;
  mode?: AiAssistMode;
  streaming?: boolean;
  taskSuggestions?: ProjectAssistTaskSuggestion[];
  selected?: Record<number, boolean>;
  navActions?: JarvisNavAction[];
  fallbackLabel?: string;
  adding?: boolean;
  savingDraft?: boolean;
  actionMsg?: string | null;
  writeDismissed?: boolean;
};

const SESSION_KEY = "founder-os-jarvis-chat-v1";

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function messagesToHistory(messages: ChatMsg[]): AssistHistoryTurn[] {
  return boundAssistHistory(
    messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .filter((m) => m.content.trim().length > 0 && !m.streaming)
      .map((m) => ({ role: m.role, content: m.content })),
  );
}

function loadSession(): ChatMsg[] {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((m) => m && typeof m === "object")
      .map((m) => {
        const rec = m as ChatMsg;
        return {
          ...rec,
          streaming: false,
          adding: false,
          savingDraft: false,
        };
      })
      .slice(-40);
  } catch {
    return [];
  }
}

function saveSession(messages: ChatMsg[]): void {
  try {
    const slim = messages
      .filter((m) => !m.streaming)
      .map(({ id, role, content, mode, fallbackLabel, taskSuggestions, navActions, actionMsg }) => ({
        id,
        role,
        content,
        mode,
        fallbackLabel,
        taskSuggestions,
        navActions,
        actionMsg,
      }));
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(slim.slice(-40)));
  } catch {
    /* ignore */
  }
}

export default function JarvisPage() {
  const navigate = useNavigate();
  const { aiPref, workingContext, pageContext } = useAiAssist();
  const titleId = useId();
  const askId = useId();
  const scrollRef = useRef<HTMLDivElement | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const streamAccRef = useRef("");
  const stickToBottomRef = useRef(true);

  const [messages, setMessages] = useState<ChatMsg[]>(() =>
    typeof window === "undefined" ? [] : loadSession(),
  );
  const [ask, setAsk] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dash, setDash] = useState<DashboardPayload | null>(null);
  const [projects, setProjects] = useState<ProjectDTO[]>([]);

  const ctx: JarvisPageContext = workingContext.area === "jarvis" ? pageContext : workingContext;

  useEffect(() => {
    saveSession(messages);
  }, [messages]);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const [d, p] = await Promise.all([
          fetchDashboard({ activityLimit: 4 }),
          fetchProjects(),
        ]);
        if (cancelled) return;
        setDash(d);
        setProjects(p);
      } catch {
        if (!cancelled) {
          setDash(null);
          setProjects([]);
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!stickToBottomRef.current) return;
    const el = scrollRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy]);

  const activeProjects = useMemo(
    () =>
      projects
        .filter((p) => p.lifecycle_state === "ACTIVE")
        .sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))
        .slice(0, 6),
    [projects],
  );

  const nextItems = useMemo(() => {
    const fromDash = dash?.nextActions ?? [];
    return fromDash.slice(0, 5);
  }, [dash]);

  const openTaskSamples = useMemo(() => {
    const tasks = dash?.recentOpenTasks ?? [];
    return tasks.slice(0, 6);
  }, [dash]);

  const recentProject = useMemo(() => {
    if (projects.length === 0) return null;
    return [...projects].sort((a, b) =>
      a.updated_at < b.updated_at ? 1 : -1,
    )[0] ?? null;
  }, [projects]);

  const stopGenerating = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
  }, []);

  const run = useCallback(
    async (mode: AiAssistMode, message?: string, label?: string) => {
      if (busy) return;
      if (aiPref !== "on") {
        setError("AI Assist is off in Settings.");
        return;
      }

      const displayLabel =
        label ??
        (mode === "ask" ? message?.trim() || "Ask" : mode);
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

      const scope = ctx.projectId ? "project" : "global";
      const projectId = ctx.projectId ?? undefined;

      try {
        const response = await streamAssist(
          {
            scope,
            projectId,
            mode,
            message: mode === "ask" ? userContent : message,
            stream: true,
            history: historyForRequest,
            pageContext: {
              route: ctx.route,
              area: ctx.area,
              projectId: ctx.projectId,
              projectName: ctx.projectName,
              section: ctx.section,
            },
            surface: "jarvis",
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

        const text = response.text || streamAccRef.current;
        const suggestions =
          response.taskSuggestions ??
          (mode === "tasks" ? parseTaskSuggestions(text) : []);
        const selected: Record<number, boolean> = {};
        suggestions.forEach((_, i) => {
          selected[i] = true;
        });
        const navActions = parseJarvisActions(text);

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: text,
                  mode,
                  streaming: false,
                  taskSuggestions: suggestions.length ? suggestions : undefined,
                  selected: suggestions.length ? selected : undefined,
                  navActions: navActions.length ? navActions : undefined,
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
                  ? { ...m, content: partial, streaming: false, mode }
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
              : "JARVIS could not complete that request.",
          );
        }
        streamAccRef.current = "";
      } finally {
        if (abortRef.current === ac) abortRef.current = null;
        setBusy(false);
      }
    },
    [aiPref, busy, ctx, messages],
  );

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

  async function approveTasks(item: ChatMsg) {
    if (!ctx.projectId) {
      setError("Select a project context before approving tasks.");
      return;
    }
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
        await createTask(ctx.projectId, { title });
      }
      setMessages((prev) =>
        prev.map((h) =>
          h.id === item.id
            ? {
                ...h,
                adding: false,
                writeDismissed: true,
                actionMsg: `Approved · added ${titles.length} task${titles.length === 1 ? "" : "s"}.`,
                taskSuggestions: undefined,
              }
            : h,
        ),
      );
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

  async function approveNote(item: ChatMsg) {
    if (!ctx.projectId) {
      setError("Select a project context before saving a note.");
      return;
    }
    const body = item.content.trim();
    if (!body) return;
    setMessages((prev) =>
      prev.map((h) =>
        h.id === item.id ? { ...h, savingDraft: true, actionMsg: null } : h,
      ),
    );
    try {
      await createNote(ctx.projectId, {
        title: "JARVIS draft update",
        body,
        kind: "NOTE",
      });
      setMessages((prev) =>
        prev.map((h) =>
          h.id === item.id
            ? {
                ...h,
                savingDraft: false,
                writeDismissed: true,
                actionMsg: "Approved · saved as note.",
              }
            : h,
        ),
      );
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

  function cancelWrite(item: ChatMsg) {
    setMessages((prev) =>
      prev.map((h) =>
        h.id === item.id
          ? {
              ...h,
              writeDismissed: true,
              taskSuggestions: undefined,
              selected: undefined,
              actionMsg: "Cancelled.",
            }
          : h,
      ),
    );
  }

  const quickAsks = jarvisQuickAsks(ctx);

  if (aiPref !== "on") {
    return (
      <div className="jarvis-page">
        <header className="jarvis-hero card glass-panel accent-neon-surface">
          <div className="jarvis-hero-identity">
            <JarvisOrb className="jarvis-orb-lg" />
            <div>
              <h1 id={titleId}>JARVIS</h1>
              <p className="muted">AI Assist is off in Settings.</p>
            </div>
          </div>
          <Link className="btn btn-sm" to="/settings">
            Open Settings
          </Link>
        </header>
      </div>
    );
  }

  return (
    <div className="jarvis-page">
      <header className="jarvis-hero card glass-panel accent-neon-surface">
        <div className="jarvis-hero-identity">
          <div className="jarvis-orb-stage" aria-hidden="true">
            <JarvisOrb className="jarvis-orb-lg" />
            <svg className="jarvis-orb-ring" viewBox="0 0 64 64" aria-hidden="true">
              <circle cx="32" cy="32" r="28" fill="none" stroke="currentColor" strokeWidth="1" strokeDasharray="4 6" />
            </svg>
          </div>
          <div>
            <h1 id={titleId} className="jarvis-title">
              JARVIS
            </h1>
            <p className="jarvis-status">
              <span className="jarvis-status-dot" aria-hidden="true" />
              Online · Founder OS assistant
            </p>
            <p className="jarvis-context-line" title={formatJarvisContextLine(ctx)}>
              Context · {ctx.area}
              {ctx.section ? ` / ${ctx.section}` : ""}
              {ctx.projectName ? ` · ${ctx.projectName}` : ""}
            </p>
          </div>
        </div>
        <p className="muted jarvis-hero-copy">
          Concise command console. Reads &amp; nav are safe; writes need Approve.
        </p>
      </header>

      <div className="jarvis-layout">
        <section className="jarvis-console card glass-panel accent-neon-surface" aria-labelledby={titleId}>
          <div className="jarvis-quick" role="toolbar" aria-label="Quick commands">
            {quickAsks.map((q) => (
              <button
                key={q.label}
                type="button"
                className="btn btn-sm jarvis-chip"
                disabled={busy}
                onClick={() => {
                  if (!isAiAssistMode(q.mode)) return;
                  void run(q.mode, q.message, q.label);
                }}
              >
                {q.label}
              </button>
            ))}
            {JARVIS_QUICK_NAV.map((n) => (
              <button
                key={n.path}
                type="button"
                className="btn btn-sm jarvis-chip jarvis-chip-nav"
                onClick={() => navigate(n.path)}
              >
                {n.label}
              </button>
            ))}
          </div>

          {error ? (
            <div className="error-banner" role="alert">
              {error}
            </div>
          ) : null}

          <div
            className="jarvis-thread"
            ref={scrollRef}
            onScroll={() => {
              const el = scrollRef.current;
              if (!el) return;
              stickToBottomRef.current =
                el.scrollHeight - el.scrollTop - el.clientHeight < 80;
            }}
            aria-live="polite"
          >
            {messages.length === 0 && !busy ? (
              <p className="muted jarvis-empty">
                Ask anything, run a quick command, or open a workspace. Chat is
                ephemeral for this session.
              </p>
            ) : null}

            {messages.map((item) =>
              item.role === "user" ? (
                <div key={item.id} className="jarvis-bubble jarvis-bubble-user">
                  <span className="jarvis-bubble-role">You</span>
                  <div className="jarvis-bubble-body">{item.content}</div>
                </div>
              ) : (
                <div
                  key={item.id}
                  className={`jarvis-bubble jarvis-bubble-ai${item.streaming ? " is-streaming" : ""}`}
                >
                  <span className="jarvis-bubble-role">
                    <JarvisOrb /> JARVIS
                    {item.streaming && !item.content ? " · Thinking…" : ""}
                  </span>
                  <div className="jarvis-bubble-body">
                    {item.content ? (
                      <SafeMarkdown text={item.content} />
                    ) : item.streaming ? (
                      <span className="muted">…</span>
                    ) : null}
                    {item.fallbackLabel ? (
                      <span className="muted jarvis-fallback">
                        {item.fallbackLabel}
                      </span>
                    ) : null}
                  </div>

                  {item.navActions && item.navActions.length > 0 && !item.streaming ? (
                    <div className="jarvis-nav-actions">
                      {item.navActions.map((a) => (
                        <button
                          key={a.path}
                          type="button"
                          className="btn btn-sm"
                          onClick={() => navigate(a.path)}
                        >
                          {a.label}
                        </button>
                      ))}
                    </div>
                  ) : null}

                  {!item.writeDismissed &&
                  item.mode === "tasks" &&
                  (item.taskSuggestions?.length ?? 0) > 0 &&
                  ctx.projectId &&
                  !item.streaming ? (
                    <div className="jarvis-write-gate">
                      <ul className="jarvis-task-list">
                        {(item.taskSuggestions ?? []).map((t, i) => (
                          <li key={`${item.id}-t-${i}`}>
                            <label>
                              <input
                                type="checkbox"
                                checked={Boolean(item.selected?.[i])}
                                disabled={item.adding || busy}
                                onChange={() => toggleSelected(item.id, i)}
                              />
                              <span>{t.title}</span>
                            </label>
                          </li>
                        ))}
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
                          onClick={() => void approveTasks(item)}
                        >
                          {item.adding ? "Adding…" : "Approve"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          disabled={item.adding || busy}
                          onClick={() => cancelWrite(item)}
                        >
                          Cancel
                        </button>
                      </div>
                    </div>
                  ) : null}

                  {!item.writeDismissed &&
                  item.mode === "update" &&
                  ctx.projectId &&
                  !item.streaming ? (
                    <div className="ai-assist-write-actions jarvis-write-gate">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        disabled={item.savingDraft || busy}
                        onClick={() => void approveNote(item)}
                      >
                        {item.savingDraft ? "Saving…" : "Approve"}
                      </button>
                      <button
                        type="button"
                        className="btn btn-sm"
                        disabled={item.savingDraft || busy}
                        onClick={() => cancelWrite(item)}
                      >
                        Cancel
                      </button>
                    </div>
                  ) : null}

                  {item.actionMsg ? (
                    <p className="muted jarvis-action-msg">{item.actionMsg}</p>
                  ) : null}
                </div>
              ),
            )}
          </div>

          <form className="jarvis-composer" onSubmit={(e) => void onAsk(e)}>
            <label htmlFor={askId} className="sr-only">
              Message JARVIS
            </label>
            <textarea
              id={askId}
              className="jarvis-ask-input"
              rows={2}
              placeholder="Message JARVIS…"
              value={ask}
              disabled={busy}
              onChange={(e) => setAsk(e.target.value)}
              onKeyDown={onComposerKeyDown}
              maxLength={2000}
            />
            <div className="jarvis-ask-actions">
              {busy ? (
                <button type="button" className="btn btn-sm" onClick={stopGenerating}>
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
        </section>

        <aside className="jarvis-side" aria-label="JARVIS context">
          <div className="jarvis-widget card glass-panel">
            <h2 className="jarvis-widget-title">Current context</h2>
            <dl className="jarvis-kv">
              <div>
                <dt>Area</dt>
                <dd>{ctx.area}</dd>
              </div>
              <div>
                <dt>Route</dt>
                <dd className="mono">{ctx.route}</dd>
              </div>
              {ctx.section ? (
                <div>
                  <dt>Section</dt>
                  <dd>{ctx.section}</dd>
                </div>
              ) : null}
              {ctx.projectName ? (
                <div>
                  <dt>Project</dt>
                  <dd>
                    {ctx.projectId ? (
                      <Link to={`/projects/${encodeURIComponent(ctx.projectId)}`}>
                        {ctx.projectName}
                      </Link>
                    ) : (
                      ctx.projectName
                    )}
                  </dd>
                </div>
              ) : (
                <div>
                  <dt>Project</dt>
                  <dd className="muted">None selected</dd>
                </div>
              )}
            </dl>
          </div>

          <div className="jarvis-widget card glass-panel">
            <h2 className="jarvis-widget-title">Next action</h2>
            {nextItems.length === 0 ? (
              <p className="muted">No next actions on active projects.</p>
            ) : (
              <ul className="jarvis-list">
                {nextItems.map((item) => (
                  <li key={item.projectId}>
                    <Link to={`/projects/${encodeURIComponent(item.projectId)}`}>
                      <strong>{item.projectName}</strong>
                    </Link>
                    <span className="muted"> — {item.next_action}</span>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="jarvis-widget card glass-panel">
            <h2 className="jarvis-widget-title">Active projects</h2>
            {activeProjects.length === 0 ? (
              <p className="muted">No active projects.</p>
            ) : (
              <ul className="jarvis-list">
                {activeProjects.map((p) => (
                  <li key={p.id}>
                    <Link to={`/projects/${encodeURIComponent(p.id)}`}>{p.name}</Link>
                    {p.next_action?.trim() ? (
                      <span className="muted"> — {p.next_action.trim()}</span>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="jarvis-widget card glass-panel">
            <h2 className="jarvis-widget-title">Open tasks</h2>
            {openTaskSamples.length === 0 ? (
              <p className="muted">No open tasks in dashboard slice.</p>
            ) : (
              <ul className="jarvis-list">
                {openTaskSamples.map((t) => (
                  <li key={t.id}>
                    <span>{t.title}</span>
                    {t.project_id ? (
                      <Link
                        className="muted"
                        to={`/projects/${encodeURIComponent(t.project_id)}?tab=Tasks`}
                      >
                        {" "}
                        · open
                      </Link>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="jarvis-widget card glass-panel">
            <h2 className="jarvis-widget-title">Recent project</h2>
            {recentProject ? (
              <p>
                <Link to={`/projects/${encodeURIComponent(recentProject.id)}`}>
                  {recentProject.name}
                </Link>
                <span className="muted">
                  {" "}
                  · {recentProject.lifecycle_state.toLowerCase()}
                </span>
              </p>
            ) : (
              <p className="muted">No projects yet.</p>
            )}
          </div>
        </aside>
      </div>
    </div>
  );
}
