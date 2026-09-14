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
import { useAppearance } from "../components/AppearanceProvider";
import JarvisOrb from "../components/JarvisOrb";
import SafeMarkdown from "../components/SafeMarkdown";
import { useTheme } from "../components/ThemeProvider";
import {
  createGlobalNote,
  createPrompt,
  createTask,
  duplicatePrompt,
  fetchDashboard,
  fetchPrompt,
  fetchProjects,
  pauseProject,
  recordPromptUse,
  resumeProject,
  updatePrompt,
  updateProject,
  updateTask,
} from "../lib/api";
import { ACCENT_PRESETS } from "../lib/appearance";
import {
  boundAssistHistory,
  isAiAssistMode,
  parseTaskSuggestions,
  streamAssist,
  type AiAssistMode,
  type AssistHistoryTurn,
  type ProjectAssistTaskSuggestion,
} from "../lib/ai";
import {
  JARVIS_APPEARANCE_QUICK_COMMANDS,
  friendlyAssistError,
  jarvisActionLabel,
  jarvisActionPreview,
  jarvisActionRisk,
  looksLikeFalseMutationClaim,
  mutationPayloadHasContextLeak,
  parseJarvisActionPipeline,
  stripJarvisActionJson,
  type JarvisAction,
  type JarvisActionResult,
} from "../lib/jarvisActions";
import { formatJarvisContextLine, type JarvisPageContext } from "../lib/jarvis";
import { JARVIS_QUICK_NAV, jarvisQuickAsks } from "../lib/jarvisTools";
import type { DashboardPayload } from "../lib/dashboard";
import type { ProjectDTO } from "../lib/validation";

type ChatMsg = {
  id: string;
  role: "user" | "assistant";
  content: string;
  /** Raw model text including action JSON (kept for history parsing). */
  rawContent?: string;
  mode?: AiAssistMode;
  streaming?: boolean;
  taskSuggestions?: ProjectAssistTaskSuggestion[];
  selected?: Record<number, boolean>;
  actions?: JarvisAction[];
  actionResults?: JarvisActionResult[];
  fallbackLabel?: string;
  adding?: boolean;
  savingDraft?: boolean;
  actionMsg?: string | null;
  writeDismissed?: boolean;
  canRetry?: boolean;
  retryPayload?: { mode: AiAssistMode; message?: string; label?: string };
};

const SESSION_KEY = "founder-os-jarvis-chat-v1";

function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

function messagesToHistory(messages: ChatMsg[]): AssistHistoryTurn[] {
  return boundAssistHistory(
    messages
      .filter((m) => m.role === "user" || m.role === "assistant")
      .filter((m) => {
        const body = (m.rawContent ?? m.content).trim();
        return body.length > 0 && !m.streaming;
      })
      .map((m) => ({
        role: m.role,
        content: m.rawContent ?? m.content,
      })),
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
          canRetry: false,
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
      .map(
        ({
          id,
          role,
          content,
          rawContent,
          mode,
          fallbackLabel,
          taskSuggestions,
          actions,
          actionResults,
          actionMsg,
        }) => ({
          id,
          role,
          content,
          rawContent,
          mode,
          fallbackLabel,
          taskSuggestions,
          actions,
          actionResults,
          actionMsg,
        }),
      );
    sessionStorage.setItem(SESSION_KEY, JSON.stringify(slim.slice(-40)));
  } catch {
    /* ignore */
  }
}

export default function JarvisPage() {
  const navigate = useNavigate();
  const { aiPref, workingContext, pageContext } = useAiAssist();
  const appearance = useAppearance();
  const { setThemePreset } = useTheme();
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
  const [retryHint, setRetryHint] = useState<{
    mode: AiAssistMode;
    message?: string;
    label?: string;
  } | null>(null);
  const [dash, setDash] = useState<DashboardPayload | null>(null);
  const [projects, setProjects] = useState<ProjectDTO[]>([]);

  const ctx: JarvisPageContext =
    workingContext.area === "jarvis" ? pageContext : workingContext;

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
    return (
      [...projects].sort((a, b) => (a.updated_at < b.updated_at ? 1 : -1))[0] ??
      null
    );
  }, [projects]);

  const stopGenerating = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setBusy(false);
  }, []);

  const executeAction = useCallback(
    async (action: JarvisAction): Promise<JarvisActionResult> => {
      try {
        switch (action.type) {
          case "navigate": {
            navigate(action.path);
            return {
              action,
              ok: true,
              message: `Opened ${action.label}`,
              path: action.path,
            };
          }
          case "setTheme": {
            setThemePreset(action.preset);
            return {
              action,
              ok: true,
              message: `Theme set to ${action.preset}`,
            };
          }
          case "setAccent": {
            if (action.mode === "default") {
              appearance.resetAccent();
            } else if (action.mode === "auto") {
              appearance.setAccentMode("auto");
            } else if (action.preset) {
              const hex = ACCENT_PRESETS[action.preset]?.hex ?? action.hex;
              if (hex) appearance.setAccentColor(hex);
              else appearance.setAccentMode("custom");
            } else if (action.hex) {
              appearance.setAccentColor(action.hex);
            } else if (action.mode === "custom") {
              appearance.setAccentMode("custom");
            } else {
              return {
                action,
                ok: false,
                message: "Accent action missing mode/preset/hex",
              };
            }
            return {
              action,
              ok: true,
              message: `Accent updated (${jarvisActionLabel(action)})`,
            };
          }
          case "setNeonEdge": {
            appearance.setNeonEdge(action.value);
            return {
              action,
              ok: true,
              message: `Neon edge ${action.value}`,
            };
          }
          case "createNote": {
            const preview = jarvisActionPreview(action);
            if (mutationPayloadHasContextLeak(preview)) {
              return {
                action,
                ok: false,
                message: "Blocked: mutation payload looked like PAGE CONTEXT leak",
                preview,
              };
            }
            const note = await createGlobalNote({
              title: action.title ?? "",
              body: action.body,
              kind: action.kind ?? "NOTE",
            });
            window.dispatchEvent(new Event("founder-os-ai-note-saved"));
            if (action.openAfter !== false) {
              navigate(`/notes?note=${encodeURIComponent(note.id)}`);
            }
            return {
              action,
              ok: true,
              message: `Created note${action.title ? ` “${action.title}”` : ""}`,
              noteId: note.id,
            };
          }
          case "openNote": {
            navigate(`/notes?note=${encodeURIComponent(action.noteId)}`);
            return {
              action,
              ok: true,
              message: "Opened note",
              noteId: action.noteId,
              path: `/notes?note=${action.noteId}`,
            };
          }
          case "createTask": {
            const projectId = action.projectId ?? ctx.projectId;
            if (!projectId) {
              return {
                action,
                ok: false,
                message: "Need a project context to create a task",
              };
            }
            const preview = jarvisActionPreview(action);
            if (mutationPayloadHasContextLeak(preview)) {
              return {
                action,
                ok: false,
                message: "Blocked: mutation payload looked like PAGE CONTEXT leak",
                preview,
              };
            }
            await createTask(projectId, { title: action.title });
            window.dispatchEvent(new Event("founder-os-ai-tasks-added"));
            return {
              action,
              ok: true,
              message: `Created task “${action.title}”`,
              projectId,
              preview,
            };
          }
          case "updateTask": {
            const preview = jarvisActionPreview(action);
            if (mutationPayloadHasContextLeak(preview)) {
              return {
                action,
                ok: false,
                message: "Blocked: mutation payload looked like PAGE CONTEXT leak",
                preview,
              };
            }
            const status =
              action.status === "done"
                ? "DONE"
                : action.status === "open"
                  ? "OPEN"
                  : undefined;
            await updateTask(action.projectId, action.taskId, {
              title: action.title,
              status: status as "OPEN" | "DONE" | undefined,
            });
            window.dispatchEvent(new Event("founder-os-ai-tasks-added"));
            return {
              action,
              ok: true,
              message: "Updated task",
              projectId: action.projectId,
              preview,
            };
          }
          case "searchPrompts": {
            const q = encodeURIComponent(action.query);
            const path = action.openLab
              ? `/prompt-lab?q=${q}`
              : `/search?type=prompt&q=${q}`;
            navigate(path);
            return {
              action,
              ok: true,
              message: `Searching prompts for “${action.query}”`,
              path,
            };
          }
          case "openPrompt": {
            const path = `/prompt-lab?prompt=${encodeURIComponent(action.promptId)}`;
            navigate(path);
            return {
              action,
              ok: true,
              message: action.label?.trim() || "Opened prompt",
              promptId: action.promptId,
              path,
            };
          }
          case "copyPrompt": {
            const prompt = await fetchPrompt(action.promptId);
            const text = prompt.body;
            try {
              await navigator.clipboard.writeText(text);
            } catch {
              return {
                action,
                ok: false,
                message: "Clipboard unavailable",
                promptId: action.promptId,
              };
            }
            try {
              await recordPromptUse(action.promptId, "copy");
            } catch {
              /* counters are best-effort */
            }
            return {
              action,
              ok: true,
              message: `Copied “${prompt.title || "prompt"}”`,
              promptId: action.promptId,
            };
          }
          case "createPrompt": {
            const preview = jarvisActionPreview(action);
            if (mutationPayloadHasContextLeak(preview)) {
              return {
                action,
                ok: false,
                message: "Blocked: mutation payload looked like PAGE CONTEXT leak",
                preview,
              };
            }
            const created = await createPrompt({
              title: action.title ?? "",
              body: action.body,
              target_ai: (action.target_ai as "Generic") || "Generic",
              category: (action.category as "Other") || "Other",
              tags: action.tags ?? [],
              notes: action.notes ?? "",
              project_id: action.projectId ?? null,
            });
            if (action.openAfter !== false) {
              navigate(`/prompt-lab?prompt=${encodeURIComponent(created.id)}`);
            }
            return {
              action,
              ok: true,
              message: `Created prompt${action.title ? ` “${action.title}”` : ""}`,
              promptId: created.id,
              preview,
            };
          }
          case "updatePrompt": {
            const preview = jarvisActionPreview(action);
            if (mutationPayloadHasContextLeak(preview)) {
              return {
                action,
                ok: false,
                message: "Blocked: mutation payload looked like PAGE CONTEXT leak",
                preview,
              };
            }
            const patch: Record<string, unknown> = {};
            if (action.title !== undefined) patch.title = action.title;
            if (action.body !== undefined) patch.body = action.body;
            if (action.target_ai !== undefined) patch.target_ai = action.target_ai;
            if (action.category !== undefined) patch.category = action.category;
            if (action.tags !== undefined) patch.tags = action.tags;
            if (action.notes !== undefined) patch.notes = action.notes;
            if (action.pinned !== undefined) patch.pinned = action.pinned;
            if (action.archived !== undefined) patch.archived = action.archived;
            if (action.projectId !== undefined) patch.project_id = action.projectId;
            await updatePrompt(action.promptId, patch as Parameters<typeof updatePrompt>[1]);
            return {
              action,
              ok: true,
              message: "Updated prompt",
              promptId: action.promptId,
              preview,
            };
          }
          case "duplicatePrompt": {
            const dup = await duplicatePrompt(action.promptId);
            if (action.openAfter) {
              navigate(`/prompt-lab?prompt=${encodeURIComponent(dup.id)}`);
            }
            return {
              action,
              ok: true,
              message: `Duplicated “${dup.title || "prompt"}”`,
              promptId: dup.id,
              preview: jarvisActionPreview(action),
            };
          }
          case "pinPrompt": {
            await updatePrompt(action.promptId, { pinned: action.pinned });
            return {
              action,
              ok: true,
              message: action.pinned ? "Pinned prompt" : "Unpinned prompt",
              promptId: action.promptId,
              preview: jarvisActionPreview(action),
            };
          }
          case "archivePrompt": {
            await updatePrompt(action.promptId, { archived: action.archived });
            return {
              action,
              ok: true,
              message: action.archived ? "Archived prompt" : "Unarchived prompt",
              promptId: action.promptId,
              preview: jarvisActionPreview(action),
            };
          }
          case "openProject": {
            const path = `/projects/${encodeURIComponent(action.projectId)}`;
            navigate(path);
            return {
              action,
              ok: true,
              message: action.label?.trim() || "Opened project",
              projectId: action.projectId,
              path,
            };
          }
          case "searchNotes": {
            const path = `/search?type=note&q=${encodeURIComponent(action.query)}`;
            navigate(path);
            return {
              action,
              ok: true,
              message: `Searching notes for “${action.query}”`,
              path,
            };
          }
          case "pauseProject": {
            const preview = jarvisActionPreview(action);
            await pauseProject(action.projectId, {
              summary: "Paused via JARVIS",
            });
            return {
              action,
              ok: true,
              message: "Paused project",
              projectId: action.projectId,
              preview,
            };
          }
          case "resumeProject": {
            const preview = jarvisActionPreview(action);
            await resumeProject(action.projectId, { lifecycle_state: "ACTIVE" });
            return {
              action,
              ok: true,
              message: "Resumed project",
              projectId: action.projectId,
              preview,
            };
          }
          case "pinProject": {
            await updateProject(action.projectId, { pinned: action.pinned });
            return {
              action,
              ok: true,
              message: action.pinned ? "Pinned project" : "Unpinned project",
              projectId: action.projectId,
              preview: jarvisActionPreview(action),
            };
          }
          default:
            return { action, ok: false, message: "Unknown action" };
        }
      } catch (err) {
        return {
          action,
          ok: false,
          message:
            err instanceof Error ? err.message : "Action failed",
        };
      }
    },
    [appearance, ctx.projectId, navigate, setThemePreset],
  );

  const runActions = useCallback(
    async (
      actions: JarvisAction[],
      opts?: { forceApprovalOnly?: boolean },
    ): Promise<JarvisActionResult[]> => {
      const results: JarvisActionResult[] = [];
      for (const action of actions) {
        const risk = jarvisActionRisk(action);
        if (opts?.forceApprovalOnly || risk === "approval") {
          // Leave for explicit Approve card — mark pending as not-ok yet
          results.push({
            action,
            ok: false,
            message: "Needs approval",
            preview: jarvisActionPreview(action),
          });
          continue;
        }
        results.push(await executeAction(action));
      }
      return results;
    },
    [executeAction],
  );

  const run = useCallback(
    async (mode: AiAssistMode, message?: string, label?: string) => {
      if (busy) return;
      if (aiPref !== "on") {
        setError("AI Assist is off in Settings.");
        return;
      }

      const displayLabel =
        label ?? (mode === "ask" ? message?.trim() || "Ask" : mode);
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
      setRetryHint(null);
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
                    ? {
                        ...m,
                        content: stripJarvisActionJson(acc),
                        rawContent: acc,
                        streaming: true,
                      }
                    : m,
                ),
              );
            },
          },
        );

        const text = response.text || streamAccRef.current;
        const display = stripJarvisActionJson(text);
        const suggestions =
          response.taskSuggestions ??
          (mode === "tasks" ? parseTaskSuggestions(text) : []);
        const selected: Record<number, boolean> = {};
        suggestions.forEach((_, i) => {
          selected[i] = true;
        });
        const actions = parseJarvisActionPipeline(text);

        // Auto-run low-risk actions; never claim success from prose alone.
        const actionResults = actions.length
          ? await runActions(actions)
          : [];

        let contentOut = display;
        if (
          looksLikeFalseMutationClaim(display) &&
          !actionResults.some((r) => r.ok)
        ) {
          contentOut = `${display}\n\n_Note: no tool confirmed that change — AI text is not proof._`;
        }

        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: contentOut,
                  rawContent: text,
                  mode,
                  streaming: false,
                  taskSuggestions: suggestions.length
                    ? suggestions
                    : undefined,
                  selected: suggestions.length ? selected : undefined,
                  actions: actions.length ? actions : undefined,
                  actionResults: actionResults.length
                    ? actionResults
                    : undefined,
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
                      content: stripJarvisActionJson(partial),
                      rawContent: partial,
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
          const friendly = friendlyAssistError(err);
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    content: friendly,
                    streaming: false,
                    mode,
                    canRetry: true,
                    retryPayload: { mode, message, label },
                  }
                : m,
            ),
          );
          setError(friendly);
          setRetryHint({ mode, message, label });
        }
        streamAccRef.current = "";
      } finally {
        if (abortRef.current === ac) abortRef.current = null;
        setBusy(false);
      }
    },
    [aiPref, busy, ctx, messages, runActions],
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

  async function approvePendingAction(item: ChatMsg, action: JarvisAction) {
    const result = await executeAction(action);
    setMessages((prev) =>
      prev.map((h) => {
        if (h.id !== item.id) return h;
        const prevResults = h.actionResults ?? [];
        const nextResults = [
          ...prevResults.filter(
            (r) => jarvisActionLabel(r.action) !== jarvisActionLabel(action),
          ),
          result,
        ];
        return {
          ...h,
          actionResults: nextResults,
          actionMsg: result.ok
            ? result.message
            : result.message || "Action failed",
        };
      }),
    );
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

  async function runQuickCommand(action: JarvisAction, label: string) {
    const userMsg: ChatMsg = {
      id: newId("u"),
      role: "user",
      content: label,
    };
    const assistantId = newId("a");
    setMessages((prev) => [
      ...prev,
      userMsg,
      {
        id: assistantId,
        role: "assistant",
        content: "Running…",
        streaming: false,
        actions: [action],
      },
    ]);
    const result = await executeAction(action);
    setMessages((prev) =>
      prev.map((m) =>
        m.id === assistantId
          ? {
              ...m,
              content: result.ok
                ? result.message
                : `Could not run: ${result.message}`,
              actionResults: [result],
            }
          : m,
      ),
    );
  }

  const quickasks = jarvisQuickAsks(ctx);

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
            <svg
              className="jarvis-orb-ring"
              viewBox="0 0 64 64"
              aria-hidden="true"
            >
              <circle
                cx="32"
                cy="32"
                r="28"
                fill="none"
                stroke="currentColor"
                strokeWidth="1"
                strokeDasharray="4 6"
              />
            </svg>
          </div>
          <div>
            <h1 id={titleId} className="jarvis-title">
              JARVIS
            </h1>
            <p className="jarvis-status">
              <span className="jarvis-status-dot" aria-hidden="true" />
              Online · Action Engine
            </p>
            <p
              className="jarvis-context-line"
              title={formatJarvisContextLine(ctx)}
            >
              Context · {ctx.area}
              {ctx.section ? ` / ${ctx.section}` : ""}
              {ctx.projectName ? ` · ${ctx.projectName}` : ""}
            </p>
          </div>
        </div>
        <p className="muted jarvis-hero-copy">
          Concise command console. Tools report ok:true before success claims.
        </p>
      </header>

      <div className="jarvis-layout">
        <section
          className="jarvis-console card glass-panel accent-neon-surface"
          aria-labelledby={titleId}
        >
          <div className="jarvis-quick" role="toolbar" aria-label="Quick commands">
            {quickasks.map((q) => (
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
            {JARVIS_APPEARANCE_QUICK_COMMANDS.map((c) => (
              <button
                key={c.id}
                type="button"
                className="btn btn-sm jarvis-chip jarvis-chip-nav"
                disabled={busy}
                onClick={() => void runQuickCommand(c.action, c.label)}
              >
                {c.label}
              </button>
            ))}
          </div>

          {error ? (
            <div className="error-banner" role="alert">
              {error}
              {retryHint ? (
                <>
                  {" "}
                  <button
                    type="button"
                    className="btn btn-sm"
                    disabled={busy}
                    onClick={() => {
                      const r = retryHint;
                      setRetryHint(null);
                      setError(null);
                      void run(r.mode, r.message, r.label);
                    }}
                  >
                    Retry
                  </button>
                </>
              ) : null}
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

                  {item.actions && item.actions.length > 0 && !item.streaming ? (
                    <div className="jarvis-action-cards" aria-label="Actions">
                      {item.actions.map((a, idx) => {
                        const result = item.actionResults?.find(
                          (r) =>
                            r.action.type === a.type &&
                            jarvisActionLabel(r.action) ===
                              jarvisActionLabel(a),
                        );
                        const pending =
                          !result ||
                          (!result.ok && result.message === "Needs approval");
                        return (
                          <div
                            key={`${a.type}-${idx}`}
                            className={`jarvis-action-card${result?.ok ? " is-ok" : pending ? " is-pending" : " is-fail"}`}
                          >
                            <div className="jarvis-action-card-label">
                              {jarvisActionLabel(a)}
                            </div>
                            <div className="jarvis-action-card-status muted">
                              {result?.ok
                                ? `✓ ${result.message}`
                                : pending
                                  ? "Needs approval"
                                  : `✗ ${result?.message ?? "Failed"}`}
                            </div>
                            {pending ? (
                              <pre className="jarvis-action-preview muted" style={{ fontSize: "0.72rem", whiteSpace: "pre-wrap", margin: "0.35rem 0" }}>
                                {JSON.stringify(jarvisActionPreview(a), null, 2)}
                              </pre>
                            ) : null}
                            {pending ? (
                              <div className="ai-assist-write-actions">
                                <button
                                  type="button"
                                  className="btn btn-primary btn-sm"
                                  disabled={busy}
                                  onClick={() =>
                                    void approvePendingAction(item, a)
                                  }
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  className="btn btn-sm"
                                  disabled={busy}
                                  onClick={() => cancelWrite(item)}
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : null}
                            {result?.ok &&
                            a.type === "createNote" &&
                            result.noteId ? (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() =>
                                  navigate(
                                    `/notes?note=${encodeURIComponent(result.noteId!)}`,
                                  )
                                }
                              >
                                Open note
                              </button>
                            ) : null}
                            {result?.ok &&
                            result.promptId &&
                            (a.type === "createPrompt" ||
                              a.type === "duplicatePrompt" ||
                              a.type === "openPrompt") ? (
                              <button
                                type="button"
                                className="btn btn-sm"
                                onClick={() =>
                                  navigate(
                                    `/prompt-lab?prompt=${encodeURIComponent(result.promptId!)}`,
                                  )
                                }
                              >
                                Open prompt
                              </button>
                            ) : null}
                          </div>
                        );
                      })}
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

                  {item.canRetry && item.retryPayload && !busy ? (
                    <div className="ai-assist-write-actions">
                      <button
                        type="button"
                        className="btn btn-primary btn-sm"
                        onClick={() => {
                          const r = item.retryPayload!;
                          void run(r.mode, r.message, r.label);
                        }}
                      >
                        Retry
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
                      <Link
                        to={`/projects/${encodeURIComponent(ctx.projectId)}`}
                      >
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
                    <Link to={`/projects/${encodeURIComponent(p.id)}`}>
                      {p.name}
                    </Link>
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
                <Link
                  to={`/projects/${encodeURIComponent(recentProject.id)}`}
                >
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
