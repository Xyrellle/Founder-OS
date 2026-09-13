import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FormEvent,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import FounderSelect from "../components/FounderSelect";
import {
  createPrompt,
  deletePrompt,
  duplicatePrompt,
  fetchPrompts,
  updatePrompt,
} from "../lib/api";
import { streamAssist } from "../lib/ai";
import { downloadTextFile } from "../lib/downloadTextFile";
import {
  buildBlankPromptExchangeJson,
  parsePromptExchangeJson,
  promptCopyForAi,
  serializePromptExchangeJson,
  serializePromptMarkdown,
  slugPromptFilename,
  type PromptExchangePayload,
} from "../lib/promptExchange";
import {
  PROMPT_CATEGORIES,
  PROMPT_ENHANCE_MODE_LABELS,
  PROMPT_ENHANCE_MODES,
  PROMPT_TARGET_AIS,
  buildPromptEnhanceMessage,
  type PromptCategory,
  type PromptEnhanceMode,
  type PromptTargetAi,
} from "../lib/prompts";
import { FIELD_LIMITS, type PromptDTO } from "../lib/validation";

type LabTab = "library" | "enhancer";
type EditorMode = "view" | "edit" | "create";

type Draft = {
  title: string;
  body: string;
  target_ai: PromptTargetAi;
  category: PromptCategory;
  tagsText: string;
  notes: string;
  pinned: boolean;
  archived: boolean;
};

function tagsToText(tags: string[]): string {
  return tags.join(", ");
}

function textToTags(text: string): string[] {
  return text
    .split(",")
    .map((t) => t.trim())
    .filter(Boolean);
}

function draftFromPrompt(p: PromptDTO): Draft {
  return {
    title: p.title,
    body: p.body,
    target_ai: p.target_ai,
    category: p.category,
    tagsText: tagsToText(p.tags),
    notes: p.notes,
    pinned: p.pinned,
    archived: p.archived,
  };
}

function emptyDraft(): Draft {
  return {
    title: "",
    body: "",
    target_ai: "Generic",
    category: "Other",
    tagsText: "",
    notes: "",
    pinned: false,
    archived: false,
  };
}

function draftsEqual(a: Draft, b: Draft): boolean {
  return (
    a.title === b.title &&
    a.body === b.body &&
    a.target_ai === b.target_ai &&
    a.category === b.category &&
    a.tagsText === b.tagsText &&
    a.notes === b.notes &&
    a.pinned === b.pinned &&
    a.archived === b.archived
  );
}

export default function PromptLabPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tab: LabTab =
    searchParams.get("tab") === "enhancer" ? "enhancer" : "library";

  const [prompts, setPrompts] = useState<PromptDTO[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [filterTarget, setFilterTarget] = useState<string>("");
  const [filterCategory, setFilterCategory] = useState<string>("");
  const [filterTag, setFilterTag] = useState("");
  const [filterPinned, setFilterPinned] = useState(false);
  const [showArchived, setShowArchived] = useState(false);

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [editorMode, setEditorMode] = useState<EditorMode>("view");
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [baseline, setBaseline] = useState<Draft>(emptyDraft());
  const [busy, setBusy] = useState(false);

  // Enhancer
  const [enhanceMode, setEnhanceMode] =
    useState<PromptEnhanceMode>("clarity");
  const [enhanceTarget, setEnhanceTarget] =
    useState<PromptTargetAi>("Generic");
  const [original, setOriginal] = useState("");
  const [optionalContext, setOptionalContext] = useState("");
  const [enhanced, setEnhanced] = useState("");
  const [enhancing, setEnhancing] = useState(false);
  const abortRef = useRef<AbortController | null>(null);

  // Import
  const [importOpen, setImportOpen] = useState(false);
  const [importRaw, setImportRaw] = useState("");
  const [importPreview, setImportPreview] =
    useState<PromptExchangePayload | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);

  const dirty = !draftsEqual(draft, baseline);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  }, []);

  const reload = useCallback(async () => {
    const list = await fetchPrompts({
      archivedOnly: showArchived || undefined,
      pinned: filterPinned || undefined,
      targetAi: filterTarget || null,
      category: filterCategory || null,
      tag: filterTag.trim() || null,
      q: q.trim() || null,
    });
    setPrompts(list);
  }, [showArchived, filterPinned, filterTarget, filterCategory, filterTag, q]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    reload()
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load prompts");
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  useEffect(() => {
    if (!dirty) return;
    function onBeforeUnload(e: BeforeUnloadEvent) {
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const selected = useMemo(
    () => prompts.find((p) => p.id === selectedId) ?? null,
    [prompts, selectedId],
  );

  function setTab(next: LabTab) {
    const sp = new URLSearchParams(searchParams);
    if (next === "enhancer") sp.set("tab", "enhancer");
    else sp.delete("tab");
    setSearchParams(sp, { replace: true });
  }

  function openCreate() {
    if (dirty && !window.confirm("Discard unsaved changes?")) return;
    setSelectedId(null);
    const d = emptyDraft();
    setDraft(d);
    setBaseline(d);
    setEditorMode("create");
    setTab("library");
  }

  function openView(p: PromptDTO) {
    if (dirty && !window.confirm("Discard unsaved changes?")) return;
    setSelectedId(p.id);
    const d = draftFromPrompt(p);
    setDraft(d);
    setBaseline(d);
    setEditorMode("view");
  }

  function startEdit() {
    setEditorMode("edit");
  }

  async function saveDraft() {
    setBusy(true);
    setError(null);
    try {
      const tags = textToTags(draft.tagsText);
      if (editorMode === "create") {
        const created = await createPrompt({
          title: draft.title,
          body: draft.body,
          target_ai: draft.target_ai,
          category: draft.category,
          tags,
          notes: draft.notes,
          pinned: draft.pinned,
          archived: draft.archived,
        });
        await reload();
        setSelectedId(created.id);
        const d = draftFromPrompt(created);
        setDraft(d);
        setBaseline(d);
        setEditorMode("view");
        showToast("Prompt saved");
      } else if (selectedId) {
        const updated = await updatePrompt(selectedId, {
          title: draft.title,
          body: draft.body,
          target_ai: draft.target_ai,
          category: draft.category,
          tags,
          notes: draft.notes,
          pinned: draft.pinned,
          archived: draft.archived,
        });
        await reload();
        const d = draftFromPrompt(updated);
        setDraft(d);
        setBaseline(d);
        setEditorMode("view");
        showToast("Prompt updated");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  async function copyBody(text: string) {
    try {
      await navigator.clipboard.writeText(text);
      showToast("Copied");
    } catch {
      setError("Clipboard unavailable");
    }
  }

  async function onDuplicate(id: string) {
    setBusy(true);
    try {
      const copy = await duplicatePrompt(id);
      await reload();
      openView(copy);
      showToast("Duplicated");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Duplicate failed");
    } finally {
      setBusy(false);
    }
  }

  async function onTogglePin(p: PromptDTO) {
    setBusy(true);
    try {
      const updated = await updatePrompt(p.id, { pinned: !p.pinned });
      await reload();
      if (selectedId === p.id) {
        const d = draftFromPrompt(updated);
        setDraft(d);
        setBaseline(d);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Pin failed");
    } finally {
      setBusy(false);
    }
  }

  async function onArchive(p: PromptDTO, archived: boolean) {
    setBusy(true);
    try {
      await updatePrompt(p.id, { archived });
      await reload();
      if (selectedId === p.id) {
        setSelectedId(null);
        setDraft(emptyDraft());
        setBaseline(emptyDraft());
        setEditorMode("view");
      }
      showToast(archived ? "Archived" : "Unarchived");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Archive failed");
    } finally {
      setBusy(false);
    }
  }

  async function onSoftDelete(p: PromptDTO) {
    if (!window.confirm("Move this prompt to Trash?")) return;
    setBusy(true);
    try {
      await deletePrompt(p.id);
      await reload();
      if (selectedId === p.id) {
        setSelectedId(null);
        setDraft(emptyDraft());
        setBaseline(emptyDraft());
        setEditorMode("view");
      }
      showToast("Moved to Trash");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  async function runEnhance() {
    const body = original.trim();
    if (!body) {
      setError("Enter a prompt to enhance");
      return;
    }
    if (body.length > FIELD_LIMITS.promptBody) {
      setError(`Prompt exceeds ${FIELD_LIMITS.promptBody} characters`);
      return;
    }
    abortRef.current?.abort();
    const ac = new AbortController();
    abortRef.current = ac;
    setEnhancing(true);
    setEnhanced("");
    setError(null);
    try {
      const message = buildPromptEnhanceMessage({
        mode: enhanceMode,
        targetAi: enhanceTarget,
        original: body,
        optionalContext,
      });
      const result = await streamAssist(
        {
          scope: "global",
          mode: "prompt_enhance",
          message,
          stream: true,
          pageContext: {
            route: "/prompt-lab",
            area: "prompt-lab",
            section: "enhancer",
            projectId: null,
            projectName: null,
          },
          surface: "assist",
        },
        {
          signal: ac.signal,
          onToken: (chunk) => setEnhanced((prev) => prev + chunk),
        },
      );
      if (result.text && !enhanced) {
        setEnhanced(result.text);
      } else if (result.text) {
        setEnhanced(result.text);
      }
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Enhance failed");
    } finally {
      setEnhancing(false);
    }
  }

  function stopEnhance() {
    abortRef.current?.abort();
    setEnhancing(false);
  }

  function applyEnhancedToEditor(replace: boolean) {
    if (!enhanced.trim()) return;
    if (replace) {
      setOriginal(enhanced);
      showToast("Replaced in editor");
    } else {
      setDraft((d) => ({ ...d, body: enhanced }));
      if (editorMode === "view") setEditorMode(selectedId ? "edit" : "create");
      setTab("library");
      showToast("Applied to Lab editor");
    }
  }

  async function saveEnhanced(asNew: boolean) {
    if (!enhanced.trim()) return;
    setBusy(true);
    setError(null);
    try {
      if (asNew || !selectedId) {
        const created = await createPrompt({
          title: draft.title || "Enhanced prompt",
          body: enhanced,
          target_ai: enhanceTarget,
          category: draft.category || "Other",
          tags: textToTags(draft.tagsText),
          notes: draft.notes,
          pinned: false,
          archived: false,
        });
        await reload();
        setTab("library");
        openView(created);
        showToast("Saved as new");
      } else {
        if (
          !window.confirm(
            "Replace the body of the selected prompt with the enhanced text?",
          )
        ) {
          return;
        }
        const updated = await updatePrompt(selectedId, { body: enhanced });
        await reload();
        setTab("library");
        openView(updated);
        showToast("Replaced existing");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setBusy(false);
    }
  }

  function previewImport() {
    setImportError(null);
    setImportWarnings([]);
    const parsed = parsePromptExchangeJson(importRaw);
    if (!parsed.ok) {
      setImportPreview(null);
      setImportError(parsed.error);
      return;
    }
    setImportPreview(parsed.payload);
    setImportWarnings(parsed.warnings);
  }

  async function applyImport() {
    if (!importPreview) return;
    setBusy(true);
    setError(null);
    try {
      if (importPreview.promptId) {
        const existing = prompts.find((p) => p.id === importPreview.promptId);
        if (existing) {
          if (
            !window.confirm(
              "Replace existing prompt fields with imported values? (explicit Replace Existing)",
            )
          ) {
            setBusy(false);
            return;
          }
          const updated = await updatePrompt(importPreview.promptId, {
            title: importPreview.title,
            body: importPreview.body,
            target_ai: importPreview.target_ai,
            category: importPreview.category,
            tags: importPreview.tags,
            notes: importPreview.notes,
            pinned: importPreview.pinned,
            archived: importPreview.archived,
          });
          await reload();
          openView(updated);
          showToast("Import replaced existing");
        } else {
          const created = await createPrompt({
            title: importPreview.title,
            body: importPreview.body,
            target_ai: importPreview.target_ai,
            category: importPreview.category,
            tags: importPreview.tags,
            notes: importPreview.notes,
            pinned: Boolean(importPreview.pinned),
            archived: Boolean(importPreview.archived),
          });
          await reload();
          openView(created);
          showToast("Imported as new (ID unknown)");
        }
      } else {
        const created = await createPrompt({
          title: importPreview.title,
          body: importPreview.body,
          target_ai: importPreview.target_ai,
          category: importPreview.category,
          tags: importPreview.tags,
          notes: importPreview.notes,
          pinned: Boolean(importPreview.pinned),
          archived: Boolean(importPreview.archived),
        });
        await reload();
        openView(created);
        showToast("Imported as new");
      }
      setImportOpen(false);
      setImportRaw("");
      setImportPreview(null);
    } catch (err) {
      setImportError(err instanceof Error ? err.message : "Import failed");
    } finally {
      setBusy(false);
    }
  }

  function exportSelected(kind: "json" | "md" | "copy") {
    if (!selected) return;
    if (kind === "json") {
      downloadTextFile(
        slugPromptFilename(selected.title),
        serializePromptExchangeJson(selected),
        "application/json",
      );
      showToast("JSON downloaded");
    } else if (kind === "md") {
      downloadTextFile(
        `${slugPromptFilename(selected.title).replace(/\.json$/, "")}.md`,
        serializePromptMarkdown(selected),
        "text/markdown",
      );
      showToast("Markdown downloaded");
    } else {
      void copyBody(promptCopyForAi(selected));
    }
  }

  const targetOptions = useMemo(
    () => [
      { value: "", label: "All target AI" },
      ...PROMPT_TARGET_AIS.map((v) => ({ value: v, label: v })),
    ],
    [],
  );
  const categoryOptions = useMemo(
    () => [
      { value: "", label: "All categories" },
      ...PROMPT_CATEGORIES.map((v) => ({ value: v, label: v })),
    ],
    [],
  );

  return (
    <div className="prompt-lab-page">
      <header className="page-header prompt-lab-header">
        <div>
          <h1>Prompt Lab</h1>
          <p className="muted">
            Save, enhance, and exchange prompts — separate from projects.
          </p>
        </div>
        <div className="prompt-lab-tabs" role="tablist" aria-label="Prompt Lab">
          <button
            type="button"
            role="tab"
            aria-selected={tab === "library"}
            className={`btn btn-sm${tab === "library" ? " btn-primary" : ""}`}
            onClick={() => setTab("library")}
          >
            Library
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === "enhancer"}
            className={`btn btn-sm${tab === "enhancer" ? " btn-primary" : ""}`}
            onClick={() => setTab("enhancer")}
          >
            Enhancer
          </button>
        </div>
      </header>

      {error ? (
        <div className="error-banner" role="alert">
          {error}
        </div>
      ) : null}

      {tab === "library" ? (
        <div className="prompt-lab-library">
          <div className="prompt-lab-toolbar glass-panel accent-neon-surface">
            <input
              className="input"
              type="search"
              placeholder="Search prompts…"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search prompts"
            />
            <FounderSelect
              aria-label="Target AI"
              value={filterTarget}
              options={targetOptions}
              onChange={setFilterTarget}
            />
            <FounderSelect
              aria-label="Category"
              value={filterCategory}
              options={categoryOptions}
              onChange={setFilterCategory}
            />
            <input
              className="input"
              type="text"
              placeholder="Tag filter"
              value={filterTag}
              onChange={(e) => setFilterTag(e.target.value)}
              aria-label="Filter by tag"
            />
            <label className="prompt-lab-check">
              <input
                type="checkbox"
                checked={filterPinned}
                onChange={(e) => setFilterPinned(e.target.checked)}
              />
              Pinned
            </label>
            <label className="prompt-lab-check">
              <input
                type="checkbox"
                checked={showArchived}
                onChange={(e) => setShowArchived(e.target.checked)}
              />
              Archived
            </label>
            <div className="prompt-lab-toolbar-actions">
              <button type="button" className="btn btn-sm btn-primary" onClick={openCreate}>
                New
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setTab("enhancer");
                }}
              >
                Enhance
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  setImportOpen(true);
                  setImportRaw("");
                  setImportPreview(null);
                  setImportError(null);
                }}
              >
                Import
              </button>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => {
                  downloadTextFile(
                    "founder-os-prompt-template.json",
                    JSON.stringify(buildBlankPromptExchangeJson(), null, 2),
                    "application/json",
                  );
                  showToast("Blank template downloaded");
                }}
              >
                Blank template
              </button>
            </div>
          </div>

          <div className="prompt-lab-split">
            <section className="prompt-lab-list glass-panel accent-neon-surface" aria-label="Prompt list">
              {loading ? (
                <p className="muted">Loading…</p>
              ) : prompts.length === 0 ? (
                <div className="prompt-lab-empty">
                  <p>No prompts yet.</p>
                  <div className="prompt-lab-empty-actions">
                    <button type="button" className="btn btn-sm btn-primary" onClick={openCreate}>
                      New
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setTab("enhancer")}
                    >
                      Enhance
                    </button>
                    <button
                      type="button"
                      className="btn btn-sm"
                      onClick={() => setImportOpen(true)}
                    >
                      Import
                    </button>
                  </div>
                </div>
              ) : (
                <ul className="prompt-lab-cards">
                  {prompts.map((p) => (
                    <li key={p.id}>
                      <button
                        type="button"
                        className={`prompt-lab-card${selectedId === p.id ? " is-selected" : ""}`}
                        onClick={() => openView(p)}
                      >
                        <div className="prompt-lab-card-top">
                          <strong>{p.title.trim() || "Untitled prompt"}</strong>
                          {p.pinned ? <span className="badge">Pinned</span> : null}
                        </div>
                        <p className="muted prompt-lab-card-preview">
                          {p.body.slice(0, 120)}
                          {p.body.length > 120 ? "…" : ""}
                        </p>
                        <div className="prompt-lab-card-meta muted">
                          <span>{p.target_ai}</span>
                          <span>·</span>
                          <span>{p.category}</span>
                          {p.tags.length ? (
                            <>
                              <span>·</span>
                              <span>{p.tags.slice(0, 3).join(", ")}</span>
                            </>
                          ) : null}
                        </div>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="prompt-lab-editor glass-panel accent-neon-surface" aria-label="Prompt editor">
              {editorMode === "view" && !selected ? (
                <p className="muted">Select a prompt or create a new one.</p>
              ) : null}

              {(editorMode === "create" ||
                editorMode === "edit" ||
                selected) && (
                <form
                  className="prompt-lab-form"
                  onSubmit={(e: FormEvent) => {
                    e.preventDefault();
                    void saveDraft();
                  }}
                >
                  <div className="prompt-lab-form-actions">
                    {editorMode === "view" ? (
                      <>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={startEdit}
                          disabled={!selected}
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => void copyBody(draft.body)}
                        >
                          Copy
                        </button>
                        {selected ? (
                          <>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => void onDuplicate(selected.id)}
                              disabled={busy}
                            >
                              Duplicate
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => void onTogglePin(selected)}
                              disabled={busy}
                            >
                              {selected.pinned ? "Unpin" : "Pin"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() =>
                                void onArchive(selected, !selected.archived)
                              }
                              disabled={busy}
                            >
                              {selected.archived ? "Unarchive" : "Archive"}
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => exportSelected("copy")}
                            >
                              Copy for AI
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => exportSelected("json")}
                            >
                              Export JSON
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => exportSelected("md")}
                            >
                              Export MD
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm"
                              onClick={() => {
                                setOriginal(selected.body);
                                setEnhanceTarget(selected.target_ai);
                                setTab("enhancer");
                              }}
                            >
                              Enhance
                            </button>
                            <button
                              type="button"
                              className="btn btn-sm btn-danger"
                              onClick={() => void onSoftDelete(selected)}
                              disabled={busy}
                            >
                              Trash
                            </button>
                          </>
                        ) : null}
                      </>
                    ) : (
                      <>
                        <button
                          type="submit"
                          className="btn btn-sm btn-primary"
                          disabled={busy || !draft.body.trim()}
                        >
                          {busy ? "Saving…" : "Save"}
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm"
                          onClick={() => {
                            if (dirty && !window.confirm("Discard unsaved changes?"))
                              return;
                            if (selected) {
                              const d = draftFromPrompt(selected);
                              setDraft(d);
                              setBaseline(d);
                              setEditorMode("view");
                            } else {
                              setDraft(emptyDraft());
                              setBaseline(emptyDraft());
                              setEditorMode("view");
                            }
                          }}
                        >
                          Cancel
                        </button>
                      </>
                    )}
                  </div>

                  <label className="field">
                    <span>Title</span>
                    <input
                      className="input"
                      value={draft.title}
                      maxLength={FIELD_LIMITS.promptTitle}
                      disabled={editorMode === "view"}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, title: e.target.value }))
                      }
                    />
                  </label>

                  <label className="field">
                    <span>Body</span>
                    <textarea
                      className="input prompt-lab-body"
                      value={draft.body}
                      maxLength={FIELD_LIMITS.promptBody}
                      required
                      disabled={editorMode === "view"}
                      rows={12}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, body: e.target.value }))
                      }
                    />
                  </label>

                  <div className="prompt-lab-form-row">
                    <div className="field">
                      <FounderSelect
                        aria-label="Target AI"
                        value={draft.target_ai}
                        options={PROMPT_TARGET_AIS.map((v) => ({
                          value: v,
                          label: v,
                        }))}
                        onChange={(v) =>
                          setDraft((d) => ({
                            ...d,
                            target_ai: v as PromptTargetAi,
                          }))
                        }
                        disabled={editorMode === "view"}
                      />
                    </div>
                    <div className="field">
                      <FounderSelect
                        aria-label="Category"
                        value={draft.category}
                        options={PROMPT_CATEGORIES.map((v) => ({
                          value: v,
                          label: v,
                        }))}
                        onChange={(v) =>
                          setDraft((d) => ({
                            ...d,
                            category: v as PromptCategory,
                          }))
                        }
                        disabled={editorMode === "view"}
                      />
                    </div>
                  </div>

                  <label className="field">
                    <span>Tags (comma-separated)</span>
                    <input
                      className="input"
                      value={draft.tagsText}
                      disabled={editorMode === "view"}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, tagsText: e.target.value }))
                      }
                    />
                  </label>

                  <label className="field">
                    <span>Notes</span>
                    <textarea
                      className="input"
                      value={draft.notes}
                      maxLength={FIELD_LIMITS.promptNotes}
                      disabled={editorMode === "view"}
                      rows={3}
                      onChange={(e) =>
                        setDraft((d) => ({ ...d, notes: e.target.value }))
                      }
                    />
                  </label>

                  <div className="prompt-lab-form-row">
                    <label className="prompt-lab-check">
                      <input
                        type="checkbox"
                        checked={draft.pinned}
                        disabled={editorMode === "view"}
                        onChange={(e) =>
                          setDraft((d) => ({ ...d, pinned: e.target.checked }))
                        }
                      />
                      Pinned
                    </label>
                    <label className="prompt-lab-check">
                      <input
                        type="checkbox"
                        checked={draft.archived}
                        disabled={editorMode === "view"}
                        onChange={(e) =>
                          setDraft((d) => ({
                            ...d,
                            archived: e.target.checked,
                          }))
                        }
                      />
                      Archived
                    </label>
                  </div>

                  {selected ? (
                    <p className="muted" style={{ fontSize: "0.75rem" }}>
                      Updated {new Date(selected.updated_at).toLocaleString()} ·{" "}
                      <Link to="/trash">Trash</Link> for soft-deleted items
                    </p>
                  ) : null}
                </form>
              )}
            </section>
          </div>
        </div>
      ) : (
        <div className="prompt-lab-enhancer glass-panel accent-neon-surface">
          <div className="prompt-lab-enhance-controls">
            <FounderSelect
              aria-label="Enhance mode"
              value={enhanceMode}
              options={PROMPT_ENHANCE_MODES.map((m) => ({
                value: m,
                label: PROMPT_ENHANCE_MODE_LABELS[m],
              }))}
              onChange={(v) => setEnhanceMode(v as PromptEnhanceMode)}
            />
            <FounderSelect
              aria-label="Target AI"
              value={enhanceTarget}
              options={PROMPT_TARGET_AIS.map((v) => ({ value: v, label: v }))}
              onChange={(v) => setEnhanceTarget(v as PromptTargetAi)}
            />
            <div className="prompt-lab-enhance-actions">
              {!enhancing ? (
                <button
                  type="button"
                  className="btn btn-sm btn-primary"
                  onClick={() => void runEnhance()}
                >
                  Enhance
                </button>
              ) : (
                <button type="button" className="btn btn-sm" onClick={stopEnhance}>
                  Stop
                </button>
              )}
              <button
                type="button"
                className="btn btn-sm"
                disabled={!enhanced.trim() || enhancing}
                onClick={() => void runEnhance()}
              >
                Regenerate
              </button>
            </div>
          </div>

          <label className="field">
            <span>Optional context (not project inventory)</span>
            <textarea
              className="input"
              rows={2}
              value={optionalContext}
              maxLength={FIELD_LIMITS.promptNotes}
              onChange={(e) => setOptionalContext(e.target.value)}
              placeholder="Assumptions or constraints you want marked…"
            />
          </label>

          <div className="prompt-lab-enhance-compare">
            <label className="field">
              <span>Original</span>
              <textarea
                className="input prompt-lab-body"
                rows={14}
                value={original}
                maxLength={FIELD_LIMITS.promptBody}
                onChange={(e) => setOriginal(e.target.value)}
                placeholder="Paste or write a prompt to enhance…"
              />
            </label>
            <label className="field">
              <span>Enhanced {enhancing ? "· Thinking…" : ""}</span>
              <textarea
                className="input prompt-lab-body"
                rows={14}
                value={enhanced}
                readOnly
                placeholder="Enhanced prompt appears here"
              />
            </label>
          </div>

          <div className="prompt-lab-enhance-footer">
            <button
              type="button"
              className="btn btn-sm"
              disabled={!enhanced.trim()}
              onClick={() => void copyBody(enhanced)}
            >
              Copy Enhanced
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!enhanced.trim()}
              onClick={() => applyEnhancedToEditor(true)}
            >
              Replace in editor
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!enhanced.trim() || busy}
              onClick={() => void saveEnhanced(true)}
            >
              Save as New
            </button>
            <button
              type="button"
              className="btn btn-sm"
              disabled={!enhanced.trim() || !selectedId || busy}
              onClick={() => void saveEnhanced(false)}
            >
              Replace Existing
            </button>
          </div>
        </div>
      )}

      {importOpen ? (
        <div className="modal-backdrop" role="presentation">
          <div
            className="modal-panel glass-panel accent-neon-surface prompt-lab-import"
            role="dialog"
            aria-modal="true"
            aria-label="Import prompt"
          >
            <header className="modal-header">
              <h2>Import prompt</h2>
              <button
                type="button"
                className="btn btn-sm"
                onClick={() => setImportOpen(false)}
              >
                Close
              </button>
            </header>
            <p className="muted">
              Schema <code>founder-os-prompt/1</code> — separate from project
              exchange.
            </p>
            <textarea
              className="input prompt-lab-body"
              rows={12}
              value={importRaw}
              onChange={(e) => setImportRaw(e.target.value)}
              placeholder='Paste founder-os-prompt/1 JSON…'
            />
            <div className="prompt-lab-import-actions">
              <button type="button" className="btn btn-sm" onClick={previewImport}>
                Preview
              </button>
              <button
                type="button"
                className="btn btn-sm btn-primary"
                disabled={!importPreview || busy}
                onClick={() => void applyImport()}
              >
                {importPreview?.promptId ? "Apply (may replace)" : "Save as New"}
              </button>
            </div>
            {importError ? (
              <div className="error-banner" role="alert">
                {importError}
              </div>
            ) : null}
            {importWarnings.length ? (
              <ul className="muted">
                {importWarnings.map((w) => (
                  <li key={w}>{w}</li>
                ))}
              </ul>
            ) : null}
            {importPreview ? (
              <div className="prompt-lab-import-preview">
                <p>
                  <strong>{importPreview.title || "Untitled"}</strong> ·{" "}
                  {importPreview.target_ai} · {importPreview.category}
                </p>
                <p className="muted">
                  ID: {importPreview.promptId ?? "(new — assign on save)"}
                </p>
                <pre className="prompt-lab-preview-body">{importPreview.body}</pre>
              </div>
            ) : null}
          </div>
        </div>
      ) : null}

      {toast ? (
        <div className="exchange-toast" role="status">
          {toast}
        </div>
      ) : null}
    </div>
  );
}
