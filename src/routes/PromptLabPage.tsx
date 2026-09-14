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
import PromptDiffView from "../components/prompt-lab/PromptDiffView";
import PromptQualityHints from "../components/prompt-lab/PromptQualityHints";
import PromptTagInput from "../components/prompt-lab/PromptTagInput";
import {
  bulkPromptsAction,
  createGlobalNote,
  createPrompt,
  createPromptCollection,
  deletePrompt,
  deletePromptCollection,
  duplicatePrompt,
  fetchPromptCollections,
  fetchPromptTags,
  fetchPromptVersions,
  fetchPrompts,
  fetchProjects,
  recordPromptUse,
  restorePromptVersion,
  updatePrompt,
  updatePromptCollection,
} from "../lib/api";
import { streamAssist } from "../lib/ai";
import { downloadTextFile } from "../lib/downloadTextFile";
import { diffLines, isSelectiveMergeLowRisk } from "../lib/promptDiff";
import {
  detectImportDuplicates,
  parsePromptExchangeJson,
  promptCopyForAi,
  serializePromptBundle,
  serializePromptExchangeJson,
  serializePromptMarkdown,
  slugPromptFilename,
  type PromptExchangeItem,
} from "../lib/promptExchange";
import { analyzePromptQuality } from "../lib/promptQuality";
import {
  detectPromptVariables,
  resolvePromptVariables,
} from "../lib/promptVariables";
import {
  listVariantTargets,
  resolveVariantBody,
  type PromptVariantsMap,
  VARIANT_TARGETS,
} from "../lib/promptVariants";
import {
  PROMPT_CATEGORIES,
  PROMPT_ENHANCE_MODE_LABELS,
  PROMPT_ENHANCE_MODES,
  PROMPT_TARGET_AIS,
  buildPromptEnhanceV2Message,
  buildPromptGenerateMessage,
  normalizePromptTags,
  type PromptCategory,
  type PromptEnhanceMode,
  type PromptTargetAi,
} from "../lib/prompts";
import {
  FIELD_LIMITS,
  type ProjectDTO,
  type PromptCollectionDTO,
  type PromptDTO,
  type PromptVersionDTO,
} from "../lib/validation";

type LabTab = "library" | "enhancer" | "generator";
type EditorMode = "view" | "edit" | "create";
type SortMode = "updated" | "recent" | "most_used" | "title";

type Draft = {
  title: string;
  body: string;
  target_ai: PromptTargetAi;
  category: PromptCategory;
  tags: string[];
  notes: string;
  pinned: boolean;
  archived: boolean;
  collection_id: string | null;
  project_id: string | null;
  variants: PromptVariantsMap;
};

function draftFromPrompt(p: PromptDTO): Draft {
  return {
    title: p.title,
    body: p.body,
    target_ai: p.target_ai,
    category: p.category,
    tags: [...p.tags],
    notes: p.notes,
    pinned: p.pinned,
    archived: p.archived,
    collection_id: p.collection_id,
    project_id: p.project_id ?? null,
    variants: { ...(p.variants as PromptVariantsMap) },
  };
}

function emptyDraft(collectionId: string | null = null): Draft {
  return {
    title: "",
    body: "",
    target_ai: "Generic",
    category: "Other",
    tags: [],
    notes: "",
    pinned: false,
    archived: false,
    collection_id: collectionId,
    project_id: null,
    variants: {},
  };
}

function draftsEqual(a: Draft, b: Draft): boolean {
  return JSON.stringify(a) === JSON.stringify(b);
}

export default function PromptLabPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const tabParam = searchParams.get("tab");
  const tab: LabTab =
    tabParam === "enhancer" ? "enhancer" : tabParam === "generator" ? "generator" : "library";

  const [prompts, setPrompts] = useState<PromptDTO[]>([]);
  const [collections, setCollections] = useState<PromptCollectionDTO[]>([]);
  const [allTags, setAllTags] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [q, setQ] = useState("");
  const [filterTarget, setFilterTarget] = useState("");
  const [filterCategory, setFilterCategory] = useState("");
  const [filterTags, setFilterTags] = useState<string[]>([]);
  const [filterPinned, setFilterPinned] = useState(false);
  const [showArchived, setShowArchived] = useState(false);
  const [filterCollection, setFilterCollection] = useState("");
  const [filterProject, setFilterProject] = useState("");
  const [projects, setProjects] = useState<ProjectDTO[]>([]);
  const [sort, setSort] = useState<SortMode>("updated");

  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
  const [editorMode, setEditorMode] = useState<EditorMode>("view");
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [baseline, setBaseline] = useState<Draft>(emptyDraft());
  const [busy, setBusy] = useState(false);
  const [activeVariant, setActiveVariant] = useState<PromptTargetAi>("Generic");

  const [versions, setVersions] = useState<PromptVersionDTO[]>([]);
  const [compareVersionId, setCompareVersionId] = useState<string | null>(null);

  const [useOpen, setUseOpen] = useState(false);
  const [useValues, setUseValues] = useState<Record<string, string>>({});

  const [enhanceModes, setEnhanceModes] = useState<PromptEnhanceMode[]>(["clarity"]);
  const [enhanceTarget, setEnhanceTarget] = useState<PromptTargetAi>("Generic");
  const [original, setOriginal] = useState("");
  const [optionalContext, setOptionalContext] = useState("");
  const [enhanced, setEnhanced] = useState("");
  const [enhancing, setEnhancing] = useState(false);
  const [preserveExact, setPreserveExact] = useState(false);
  const [addSuggestions, setAddSuggestions] = useState(false);
  const [explainChanges, setExplainChanges] = useState(false);
  const [showDiff, setShowDiff] = useState(true);
  const abortRef = useRef<AbortController | null>(null);

  const [genGoal, setGenGoal] = useState("");
  const [genTarget, setGenTarget] = useState<PromptTargetAi>("Generic");
  const [genCategory, setGenCategory] = useState<PromptCategory>("Other");
  const [genContext, setGenContext] = useState("");
  const [generated, setGenerated] = useState("");
  const [generating, setGenerating] = useState(false);

  const [importOpen, setImportOpen] = useState(false);
  const [importRaw, setImportRaw] = useState("");
  const [importItems, setImportItems] = useState<PromptExchangeItem[] | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [importWarnings, setImportWarnings] = useState<string[]>([]);
  const [importDecisions, setImportDecisions] = useState<Record<number, "new" | "replace">>({});
  const [newCollectionName, setNewCollectionName] = useState("");

  const dirty = !draftsEqual(draft, baseline);
  const showToast = useCallback((msg: string) => {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2200);
  }, []);

  const reload = useCallback(async () => {
    const [list, cols, tags, projs] = await Promise.all([
      fetchPrompts({
        archivedOnly: showArchived || undefined,
        pinned: filterPinned || undefined,
        targetAi: filterTarget || null,
        category: filterCategory || null,
        tags: filterTags.length ? filterTags : null,
        collectionId: filterCollection && filterCollection !== "__none__" ? filterCollection : null,
        uncategorized: filterCollection === "__none__" || undefined,
        projectId: filterProject || null,
        q: q.trim() || null,
        sort,
      }),
      fetchPromptCollections(),
      fetchPromptTags(),
      fetchProjects().catch(() => [] as ProjectDTO[]),
    ]);
    setPrompts(list);
    setCollections(cols);
    setAllTags(tags);
    setProjects(projs);
  }, [showArchived, filterPinned, filterTarget, filterCategory, filterTags, filterCollection, q, sort, filterProject]);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    reload()
      .catch((err: unknown) => {
        if (!cancelled) setError(err instanceof Error ? err.message : "Failed to load prompts");
      })
      .finally(() => { if (!cancelled) setLoading(false); });
    return () => { cancelled = true; };
  }, [reload]);

  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => { e.preventDefault(); e.returnValue = ""; };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [dirty]);

  const selected = useMemo(() => prompts.find((p) => p.id === selectedId) ?? null, [prompts, selectedId]);

  useEffect(() => {
    if (!selectedId) { setVersions([]); return; }
    fetchPromptVersions(selectedId).then(setVersions).catch(() => setVersions([]));
  }, [selectedId, selected?.updated_at]);

  const detectedVars = useMemo(() => detectPromptVariables(draft.body), [draft.body]);
  const qualityWarnings = useMemo(
    () => analyzePromptQuality({
      title: draft.title, body: draft.body, tags: draft.tags, targetAi: draft.target_ai,
      hasUnresolvedVars: detectedVars.names.length > 0, missingVarNames: detectedVars.names,
    }),
    [draft, detectedVars.names],
  );
  const enhanceDiff = useMemo(() => diffLines(original, enhanced), [original, enhanced]);
  const compareVersion = useMemo(() => versions.find((v) => v.id === compareVersionId) ?? null, [versions, compareVersionId]);
  const versionDiff = useMemo(() => compareVersion ? diffLines(compareVersion.body, draft.body) : [], [compareVersion, draft.body]);

  function setTab(next: LabTab) {
    const sp = new URLSearchParams(searchParams);
    if (next === "library") sp.delete("tab"); else sp.set("tab", next);
    setSearchParams(sp, { replace: true });
  }

  // Deep-links: ?q= / ?prompt= / ?new=1 / ?fromNoteTitle=&fromNoteBody= (3A/3G/3H)
  useEffect(() => {
    const qParam = searchParams.get("q");
    if (qParam && qParam !== q) setQ(qParam);
    const projectParam = searchParams.get("projectId");
    if (projectParam && projectParam !== filterProject) setFilterProject(projectParam);

    const promptId = searchParams.get("prompt");
    if (promptId && prompts.length) {
      const found = prompts.find((p) => p.id === promptId);
      if (found && selectedId !== found.id) openView(found);
    }

    if (searchParams.get("new") === "1") {
      const title = searchParams.get("fromNoteTitle") ?? "";
      const body = searchParams.get("fromNoteBody") ?? "";
      if (dirty && !window.confirm("Discard unsaved changes?")) return;
      setSelectedId(null);
      const d = emptyDraft(
        filterCollection && filterCollection !== "__none__" ? filterCollection : null,
      );
      if (title.trim()) d.title = title.trim().slice(0, FIELD_LIMITS.promptTitle);
      if (body.trim()) d.body = body.trim().slice(0, FIELD_LIMITS.promptBody);
      if (title.trim() || body.trim()) {
        d.notes = "Saved from Note (original note left intact)";
      }
      setDraft(d);
      setBaseline(emptyDraft(d.collection_id));
      setEditorMode("create");
      setActiveVariant("Generic");
      setTab("library");
      const sp = new URLSearchParams(searchParams);
      sp.delete("new");
      sp.delete("fromNoteTitle");
      sp.delete("fromNoteBody");
      setSearchParams(sp, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams, prompts]);

  function openCreate() {
    if (dirty && !window.confirm("Discard unsaved changes?")) return;
    setSelectedId(null);
    const col = filterCollection && filterCollection !== "__none__" ? filterCollection : null;
    const d = emptyDraft(col);
    setDraft(d); setBaseline(d); setEditorMode("create"); setActiveVariant("Generic"); setTab("library");
  }

  function openView(p: PromptDTO) {
    if (dirty && !window.confirm("Discard unsaved changes?")) return;
    setSelectedId(p.id);
    const d = draftFromPrompt(p);
    setDraft(d); setBaseline(d); setEditorMode("view"); setActiveVariant("Generic"); setCompareVersionId(null);
  }

  async function saveDraft(opts?: { source?: string }) {
    setBusy(true); setError(null);
    try {
      const payload = {
        title: draft.title, body: draft.body, target_ai: draft.target_ai, category: draft.category,
        tags: normalizePromptTags(draft.tags), notes: draft.notes, pinned: draft.pinned,
        archived: draft.archived, collection_id: draft.collection_id,
        project_id: draft.project_id,
        variants: draft.variants as Record<string, string>,
      };
      if (editorMode === "create") {
        const created = await createPrompt(payload);
        await reload(); setSelectedId(created.id);
        const d = draftFromPrompt(created); setDraft(d); setBaseline(d); setEditorMode("view");
        showToast("Prompt saved");
      } else if (selectedId) {
        const updated = await updatePrompt(selectedId, {
          ...payload, snapshot: true, source: opts?.source ?? "manual",
        });
        await reload();
        const d = draftFromPrompt(updated); setDraft(d); setBaseline(d); setEditorMode("view");
        showToast("Saved (versioned)");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally { setBusy(false); }
  }

  async function copyBody(text: string, promptId?: string | null) {
    try {
      await navigator.clipboard.writeText(text);
      if (promptId) { try { await recordPromptUse(promptId, "copy"); await reload(); } catch { /* */ } }
      showToast("Copied");
    } catch { setError("Clipboard unavailable"); }
  }

  async function savePromptAsNote() {
    if (!draft.body.trim() && !draft.title.trim()) {
      setError("Nothing to save as note");
      return;
    }
    if (!window.confirm("Create a Note from this prompt? The prompt stays unchanged.")) return;
    setBusy(true);
    setError(null);
    try {
      const note = await createGlobalNote({
        title: draft.title.trim() || "Prompt reference",
        body: draft.body,
        kind: "NOTE",
      });
      showToast("Note created (prompt intact)");
      window.open(`/notes?note=${encodeURIComponent(note.id)}`, "_self");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create note");
    } finally {
      setBusy(false);
    }
  }

  async function onDuplicate(id: string) {
    setBusy(true);
    try { const copy = await duplicatePrompt(id); await reload(); openView(copy); showToast("Duplicated"); }
    catch (err) { setError(err instanceof Error ? err.message : "Duplicate failed"); }
    finally { setBusy(false); }
  }

  async function onTogglePin(p: PromptDTO) {
    setBusy(true);
    try {
      const updated = await updatePrompt(p.id, { pinned: !p.pinned, snapshot: false });
      await reload();
      if (selectedId === p.id) { const d = draftFromPrompt(updated); setDraft(d); setBaseline(d); }
    } catch (err) { setError(err instanceof Error ? err.message : "Pin failed"); }
    finally { setBusy(false); }
  }

  async function onArchive(p: PromptDTO, archived: boolean) {
    setBusy(true);
    try {
      await updatePrompt(p.id, { archived, snapshot: false }); await reload();
      if (selectedId === p.id) {
        setSelectedId(null); setDraft(emptyDraft()); setBaseline(emptyDraft()); setEditorMode("view");
      }
      showToast(archived ? "Archived" : "Unarchived");
    } catch (err) { setError(err instanceof Error ? err.message : "Archive failed"); }
    finally { setBusy(false); }
  }

  async function onSoftDelete(p: PromptDTO) {
    if (!window.confirm("Move this prompt to Trash?")) return;
    setBusy(true);
    try {
      await deletePrompt(p.id); await reload();
      if (selectedId === p.id) {
        setSelectedId(null); setDraft(emptyDraft()); setBaseline(emptyDraft()); setEditorMode("view");
      }
      showToast("Moved to Trash");
    } catch (err) { setError(err instanceof Error ? err.message : "Delete failed"); }
    finally { setBusy(false); }
  }

  async function runBulk(
    action: "archive" | "unarchive" | "trash" | "tag_add" | "move_collection",
    extra?: { tags?: string[]; collection_id?: string | null },
  ) {
    const ids = [...selectedIds];
    if (!ids.length) return;
    if (action === "trash" && !window.confirm(`Move ${ids.length} prompts to Trash?`)) return;
    setBusy(true);
    try {
      const result = await bulkPromptsAction({ ids, action, tags: extra?.tags, collection_id: extra?.collection_id });
      setSelectedIds(new Set()); await reload(); showToast(`Bulk: ${result.affected} updated`);
    } catch (err) { setError(err instanceof Error ? err.message : "Bulk failed"); }
    finally { setBusy(false); }
  }

  function toggleEnhanceMode(mode: PromptEnhanceMode) {
    setEnhanceModes((prev) => {
      if (prev.includes(mode)) { const next = prev.filter((m) => m !== mode); return next.length ? next : prev; }
      return [...prev, mode];
    });
  }

  async function runEnhance() {
    const body = original.trim();
    if (!body) { setError("Enter a prompt to enhance"); return; }
    if (body.length > FIELD_LIMITS.promptBody) { setError(`Prompt exceeds ${FIELD_LIMITS.promptBody} characters`); return; }
    abortRef.current?.abort();
    const ac = new AbortController(); abortRef.current = ac;
    setEnhancing(true); setEnhanced(""); setError(null);
    try {
      const message = buildPromptEnhanceV2Message({
        modes: enhanceModes, targetAi: enhanceTarget, original: body, optionalContext,
        preserveExactWording: preserveExact, addSuggestions, explainChanges,
      });
      const result = await streamAssist(
        { scope: "global", mode: "prompt_enhance", message, stream: true,
          pageContext: { route: "/prompt-lab", area: "prompt-lab", section: "enhancer", projectId: null, projectName: null },
          surface: "assist" },
        { signal: ac.signal, onToken: (chunk) => setEnhanced((prev) => prev + chunk) },
      );
      if (result.text) setEnhanced(result.text);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Enhance failed");
    } finally { setEnhancing(false); }
  }

  async function runGenerate() {
    const goal = genGoal.trim();
    if (!goal) { setError("Enter a goal to generate a prompt"); return; }
    abortRef.current?.abort();
    const ac = new AbortController(); abortRef.current = ac;
    setGenerating(true); setGenerated(""); setError(null);
    try {
      const message = buildPromptGenerateMessage({ goal, targetAi: genTarget, category: genCategory, optionalContext: genContext });
      const result = await streamAssist(
        { scope: "global", mode: "prompt_generate", message, stream: true,
          pageContext: { route: "/prompt-lab", area: "prompt-lab", section: "generator", projectId: null, projectName: null },
          surface: "assist" },
        { signal: ac.signal, onToken: (chunk) => setGenerated((prev) => prev + chunk) },
      );
      if (result.text) setGenerated(result.text);
    } catch (err) {
      if ((err as { name?: string })?.name === "AbortError") return;
      setError(err instanceof Error ? err.message : "Generate failed");
    } finally { setGenerating(false); }
  }

  function stopAi() { abortRef.current?.abort(); setEnhancing(false); setGenerating(false); }

  function stripMetaSections(text: string): string {
    let body = text.trim();
    const idxs = [body.search(/\nEXPLAIN CHANGES\b/i), body.search(/\nOPTIONAL SUGGESTIONS\b/i)].filter((n) => n >= 0);
    if (idxs.length) body = body.slice(0, Math.min(...idxs)).trim();
    return body;
  }

  async function saveOutputToLab(body: string, titleHint: string, target: PromptTargetAi) {
    if (!body.trim()) return;
    setBusy(true);
    try {
      const created = await createPrompt({
        title: titleHint.slice(0, FIELD_LIMITS.promptTitle) || "Untitled prompt",
        body: stripMetaSections(body), target_ai: target, category: draft.category || genCategory || "Other",
        tags: [], notes: "", pinned: false, archived: false, collection_id: draft.collection_id, project_id: draft.project_id, variants: {},
      });
      await reload(); setTab("library"); openView(created); showToast("Saved to Prompt Lab");
    } catch (err) { setError(err instanceof Error ? err.message : "Save failed"); }
    finally { setBusy(false); }
  }

  async function saveEnhanced(asNew: boolean) {
    if (!enhanced.trim()) return;
    const bodyToSave = stripMetaSections(enhanced);
    setBusy(true); setError(null);
    try {
      if (asNew || !selectedId) {
        await saveOutputToLab(bodyToSave, draft.title || "Enhanced prompt", enhanceTarget);
      } else {
        if (!window.confirm("Replace the existing prompt body? A version snapshot will be kept.")) { setBusy(false); return; }
        const updated = await updatePrompt(selectedId, { body: bodyToSave, target_ai: enhanceTarget, snapshot: true, source: "enhance" });
        await reload(); setTab("library"); openView(updated); showToast("Replaced (version saved)");
      }
    } catch (err) { setError(err instanceof Error ? err.message : "Save failed"); }
    finally { setBusy(false); }
  }

  function previewImport() {
    setImportError(null); setImportWarnings([]); setImportItems(null);
    const parsed = parsePromptExchangeJson(importRaw);
    if (!parsed.ok) { setImportError(parsed.error); return; }
    setImportItems(parsed.items);
    const dups = detectImportDuplicates(parsed.items, prompts);
    const warnings = [...parsed.warnings];
    for (const d of dups) {
      warnings.push(d.reason === "same_id"
        ? `Item ${d.index + 1}: known ID ${d.existingId} — choose Replace or Save as New`
        : `Item ${d.index + 1}: same title+body as ${d.existingId}`);
    }
    setImportWarnings(warnings);
    const decisions: Record<number, "new" | "replace"> = {};
    parsed.items.forEach((it, i) => {
      decisions[i] = it.promptId && prompts.some((p) => p.id === it.promptId) ? "replace" : "new";
    });
    setImportDecisions(decisions);
  }

  async function applyImport() {
    if (!importItems?.length) return;
    setBusy(true); setImportError(null);
    try {
      let created = 0; let replaced = 0;
      for (let i = 0; i < importItems.length; i++) {
        const item = importItems[i]!;
        const decision = importDecisions[i] ?? "new";
        let collection_id: string | null = null;
        if (item.collection_name?.trim()) {
          const existing = collections.find((c) => c.name.toLowerCase() === item.collection_name!.trim().toLowerCase());
          if (existing) collection_id = existing.id;
          else {
            const col = await createPromptCollection({ name: item.collection_name.trim() });
            collection_id = col.id; setCollections((prev) => [...prev, col]);
          }
        }
        const payload = {
          title: item.title, body: item.body, target_ai: item.target_ai, category: item.category,
          tags: item.tags, notes: item.notes, pinned: item.pinned ?? false, archived: item.archived ?? false,
          collection_id, variants: (item.variants ?? {}) as Record<string, string>,
        };
        if (decision === "replace" && item.promptId && prompts.some((p) => p.id === item.promptId)) {
          await updatePrompt(item.promptId, { ...payload, snapshot: true, source: "import" }); replaced++;
        } else {
          await createPrompt(payload); created++;
        }
      }
      await reload(); setImportOpen(false); setImportRaw(""); setImportItems(null);
      showToast(`Import: ${created} new, ${replaced} replaced`);
    } catch (err) { setImportError(err instanceof Error ? err.message : "Import failed"); }
    finally { setBusy(false); }
  }

  async function createCollection() {
    const name = newCollectionName.trim(); if (!name) return;
    setBusy(true);
    try {
      const col = await createPromptCollection({ name });
      setNewCollectionName(""); await reload(); setFilterCollection(col.id); showToast("Collection created");
    } catch (err) { setError(err instanceof Error ? err.message : "Collection failed"); }
    finally { setBusy(false); }
  }

  async function renameCollection(col: PromptCollectionDTO) {
    const name = window.prompt("Rename collection", col.name);
    if (!name || !name.trim()) return;
    setBusy(true);
    try { await updatePromptCollection(col.id, { name: name.trim() }); await reload(); }
    catch (err) { setError(err instanceof Error ? err.message : "Rename failed"); }
    finally { setBusy(false); }
  }

  async function removeCollection(col: PromptCollectionDTO) {
    if (!window.confirm(`Delete collection "${col.name}"? Prompts become uncategorized.`)) return;
    setBusy(true);
    try {
      await deletePromptCollection(col.id);
      if (filterCollection === col.id) setFilterCollection("");
      await reload();
    } catch (err) { setError(err instanceof Error ? err.message : "Delete failed"); }
    finally { setBusy(false); }
  }

  function openUsePrompt() {
    const vars = detectPromptVariables(resolveVariantBody(draft.body, draft.variants, activeVariant));
    const init: Record<string, string> = {};
    for (const n of vars.names) init[n] = useValues[n] ?? "";
    setUseValues(init); setUseOpen(true);
  }

  async function copyResolved() {
    const body = resolveVariantBody(draft.body, draft.variants, activeVariant);
    const resolved = resolvePromptVariables(body, useValues);
    if (resolved.missing.length) { setError(`Missing variables: ${resolved.missing.join(", ")}`); return; }
    await copyBody(resolved.text, selectedId);
    if (selectedId) { try { await recordPromptUse(selectedId, "use"); await reload(); } catch { /* */ } }
    setUseOpen(false);
  }

  function exportSelectedBundle() {
    const ids = selectedIds.size ? [...selectedIds] : selectedId ? [selectedId] : [];
    const list = prompts.filter((p) => ids.includes(p.id));
    if (!list.length) { setError("Select prompts to export"); return; }
    const colMap: Record<string, string | null> = {};
    for (const p of list) colMap[p.id] = collections.find((c) => c.id === p.collection_id)?.name ?? null;
    const bundle = serializePromptBundle(list, { collectionNames: colMap });
    downloadTextFile("founder-os-prompts-bundle.json", JSON.stringify(bundle, null, 2), "application/json");
    showToast(`Exported ${list.length}`);
  }

  function editorBodyValue(): string {
    return activeVariant === "Generic" ? draft.body : (draft.variants[activeVariant] ?? "");
  }
  function setEditorBodyValue(text: string) {
    if (activeVariant === "Generic") setDraft((d) => ({ ...d, body: text }));
    else setDraft((d) => ({ ...d, variants: { ...d.variants, [activeVariant]: text } }));
  }
  const collectionName = (id: string | null) => id ? collections.find((c) => c.id === id)?.name ?? "—" : "None";

  return (
    <div className="prompt-lab-page">
      <header className="prompt-lab-header">
        <div>
          <h1>Prompt Lab</h1>
          <p className="muted">Library, Generator, and Enhancer — private to Founder OS (not Public Gate).</p>
        </div>
        <div className="prompt-lab-tabs" role="tablist" aria-label="Prompt Lab">
          <button type="button" role="tab" aria-selected={tab === "library"} className={`btn btn-sm${tab === "library" ? " btn-primary" : ""}`} onClick={() => setTab("library")}>Library</button>
          <button type="button" role="tab" aria-selected={tab === "generator"} className={`btn btn-sm${tab === "generator" ? " btn-primary" : ""}`} onClick={() => setTab("generator")}>Generator</button>
          <button type="button" role="tab" aria-selected={tab === "enhancer"} className={`btn btn-sm${tab === "enhancer" ? " btn-primary" : ""}`} onClick={() => setTab("enhancer")}>Enhancer</button>
        </div>
      </header>

      {toast ? <div className="prompt-lab-toast" role="status">{toast}</div> : null}
      {error ? (
        <div className="banner banner-error" role="alert">
          {error}{" "}
          <button type="button" className="btn btn-sm" onClick={() => setError(null)}>Dismiss</button>
        </div>
      ) : null}

      {tab === "library" ? (
        <div className="prompt-lab-split prompt-lab-split-v2">
          <aside className="prompt-lab-collections glass-panel">
            <h2 className="prompt-lab-aside-title">Collections</h2>
            <button type="button" className={`prompt-lab-col-item${!filterCollection ? " is-active" : ""}`} onClick={() => setFilterCollection("")}>All</button>
            <button type="button" className={`prompt-lab-col-item${filterCollection === "__none__" ? " is-active" : ""}`} onClick={() => setFilterCollection("__none__")}>Uncategorized</button>
            {collections.map((c) => (
              <div key={c.id} className="prompt-lab-col-row">
                <button type="button" className={`prompt-lab-col-item${filterCollection === c.id ? " is-active" : ""}`} onClick={() => setFilterCollection(c.id)}>{c.name}</button>
                <button type="button" className="btn btn-xs" title="Rename" onClick={() => void renameCollection(c)}>✎</button>
                <button type="button" className="btn btn-xs" title="Delete" onClick={() => void removeCollection(c)}>×</button>
              </div>
            ))}
            <div className="prompt-lab-col-new">
              <input className="input" placeholder="New collection" value={newCollectionName} maxLength={FIELD_LIMITS.promptCollectionName}
                onChange={(e) => setNewCollectionName(e.target.value)}
                onKeyDown={(e) => { if (e.key === "Enter") void createCollection(); }} />
              <button type="button" className="btn btn-sm" disabled={busy || !newCollectionName.trim()} onClick={() => void createCollection()}>Add</button>
            </div>
          </aside>

          <div className="prompt-lab-main">
            <div className="prompt-lab-toolbar">
              <input className="input" placeholder="Search…" value={q} onChange={(e) => setQ(e.target.value)} />
              <FounderSelect aria-label="Target AI filter" value={filterTarget}
                options={[{ value: "", label: "All AI" }, ...PROMPT_TARGET_AIS.map((v) => ({ value: v, label: v }))]}
                onChange={setFilterTarget} />
              <FounderSelect aria-label="Category filter" value={filterCategory}
                options={[{ value: "", label: "All categories" }, ...PROMPT_CATEGORIES.map((v) => ({ value: v, label: v }))]}
                onChange={setFilterCategory} />
              <FounderSelect aria-label="Sort" value={sort}
                options={[
                  { value: "updated", label: "Recently edited" },
                  { value: "recent", label: "Recently used" },
                  { value: "most_used", label: "Most used" },
                  { value: "title", label: "Title" },
                ]}
                onChange={(v) => setSort(v as SortMode)} />
              <label className="prompt-lab-check"><input type="checkbox" checked={filterPinned} onChange={(e) => setFilterPinned(e.target.checked)} />Pinned</label>
              <label className="prompt-lab-check"><input type="checkbox" checked={showArchived} onChange={(e) => setShowArchived(e.target.checked)} />Archived</label>
              <FounderSelect aria-label="Filter by project" value={filterProject}
                options={[{ value: "", label: "All projects" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]}
                onChange={(v) => setFilterProject(v)} />
              <div className="prompt-lab-toolbar-actions">
                <button type="button" className="btn btn-sm btn-primary" onClick={openCreate}>New</button>
                <button type="button" className="btn btn-sm" onClick={() => { setImportOpen(true); setImportRaw(""); setImportItems(null); setImportError(null); }}>Import</button>
                <button type="button" className="btn btn-sm" onClick={exportSelectedBundle}>Export</button>
              </div>
            </div>

            <div className="prompt-lab-tag-filter">
              <span className="muted">Tags:</span>
              {allTags.slice(0, 24).map((t) => {
                const on = filterTags.some((x) => x.toLowerCase() === t.toLowerCase());
                return (
                  <button key={t} type="button" className={`prompt-lab-tag-chip${on ? " is-on" : ""}`}
                    onClick={() => setFilterTags((prev) => on ? prev.filter((x) => x.toLowerCase() !== t.toLowerCase()) : [...prev, t])}>
                    {t}
                  </button>
                );
              })}
            </div>

            {selectedIds.size > 0 ? (
              <div className="prompt-lab-bulk">
                <span>{selectedIds.size} selected</span>
                <button type="button" className="btn btn-sm" onClick={() => void runBulk("archive")}>Archive</button>
                <button type="button" className="btn btn-sm" onClick={() => void runBulk("unarchive")}>Unarchive</button>
                <button type="button" className="btn btn-sm" onClick={() => void runBulk("trash")}>Trash</button>
                <button type="button" className="btn btn-sm" onClick={() => {
                  const tag = window.prompt("Add tag to selected");
                  if (tag?.trim()) void runBulk("tag_add", { tags: [tag.trim()] });
                }}>Tag</button>
                <button type="button" className="btn btn-sm" onClick={() => {
                  const id = window.prompt("Move to collection id (blank = none)", filterCollection && filterCollection !== "__none__" ? filterCollection : "");
                  void runBulk("move_collection", { collection_id: id?.trim() || null });
                }}>Move</button>
                <button type="button" className="btn btn-sm" onClick={() => setSelectedIds(new Set())}>Clear</button>
              </div>
            ) : null}

            <div className="prompt-lab-split">
              <section className="prompt-lab-list glass-panel">
                {loading ? <p className="muted">Loading…</p> : prompts.length === 0 ? (
                  <div className="prompt-lab-empty">
                    <p>No prompts yet.</p>
                    <div className="prompt-lab-empty-actions">
                      <button type="button" className="btn btn-sm btn-primary" onClick={openCreate}>New</button>
                      <button type="button" className="btn btn-sm" onClick={() => setTab("generator")}>Generate</button>
                      <button type="button" className="btn btn-sm" onClick={() => setImportOpen(true)}>Import</button>
                    </div>
                  </div>
                ) : (
                  <div className="prompt-lab-cards">
                    {prompts.map((p) => (
                      <div key={p.id} className={`prompt-lab-card${selectedId === p.id ? " is-selected" : ""}`}>
                        <label className="prompt-lab-check prompt-lab-card-check">
                          <input type="checkbox" checked={selectedIds.has(p.id)} onChange={(e) => {
                            setSelectedIds((prev) => { const next = new Set(prev); if (e.target.checked) next.add(p.id); else next.delete(p.id); return next; });
                          }} />
                        </label>
                        <button type="button" className="prompt-lab-card-main" onClick={() => openView(p)}>
                          <div className="prompt-lab-card-top">
                            <strong>{p.pinned ? "📌 " : ""}{p.title.trim() || "Untitled"}</strong>
                            <span className="muted">{p.target_ai}</span>
                          </div>
                          <p className="prompt-lab-card-preview">{p.body.slice(0, 120)}{p.body.length > 120 ? "…" : ""}</p>
                          <div className="prompt-lab-card-meta muted">
                            {p.category}{p.collection_id ? ` · ${collectionName(p.collection_id)}` : ""}
                            {p.project_id ? ` · ${projects.find((x) => x.id === p.project_id)?.name ?? "Project"}` : ""}
                            {p.tags.length ? ` · ${p.tags.join(", ")}` : ""}{p.use_count > 0 ? ` · used ${p.use_count}` : ""}
                          </div>
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="prompt-lab-editor glass-panel accent-neon-surface">
                {editorMode === "view" && !selected && !draft.body && !draft.title ? (
                  <p className="muted">Select a prompt or create a new one.</p>
                ) : (
                  <form className="prompt-lab-form" onSubmit={(e: FormEvent) => { e.preventDefault(); void saveDraft(); }}>
                    <div className="prompt-lab-form-actions">
                      {editorMode === "view" ? (
                        <>
                          <button type="button" className="btn btn-sm" onClick={() => setEditorMode("edit")}>Edit</button>
                          <button type="button" className="btn btn-sm" disabled={!draft.body.trim()} onClick={openUsePrompt}>Use Prompt</button>
                          <button type="button" className="btn btn-sm" onClick={() => void copyBody(
                            promptCopyForAi({
                              id: selected?.id ?? "", title: draft.title, body: draft.body, target_ai: draft.target_ai,
                              category: draft.category, tags: draft.tags, notes: draft.notes, pinned: draft.pinned,
                              archived: draft.archived, collection_id: draft.collection_id, project_id: draft.project_id, use_count: selected?.use_count ?? 0,
                              last_used_at: selected?.last_used_at ?? null, last_copied_at: selected?.last_copied_at ?? null,
                              variants: draft.variants as Record<string, string>,
                              created_at: selected?.created_at ?? "", updated_at: selected?.updated_at ?? "",
                              deleted_at: null, trash_expires_at: null,
                            }, activeVariant), selectedId)}>Copy</button>
                          {selectedId ? (
                            <>
                              <button type="button" className="btn btn-sm" onClick={() => void onDuplicate(selectedId)}>Duplicate</button>
                              <button type="button" className="btn btn-sm" onClick={() => selected && void onTogglePin(selected)}>{draft.pinned ? "Unpin" : "Pin"}</button>
                              <button type="button" className="btn btn-sm" onClick={() => selected && void onArchive(selected, !draft.archived)}>{draft.archived ? "Unarchive" : "Archive"}</button>
                              <button type="button" className="btn btn-sm" onClick={() => selected && void onSoftDelete(selected)}>Trash</button>
                              <button type="button" className="btn btn-sm" onClick={() => { if (!selected) return; downloadTextFile(slugPromptFilename(selected.title), serializePromptExchangeJson(selected), "application/json"); }}>Export JSON</button>
                              <button type="button" className="btn btn-sm" onClick={() => { if (!selected) return; downloadTextFile(slugPromptFilename(selected.title).replace(/\.json$/, ".md"), serializePromptMarkdown(selected), "text/markdown"); }}>Export MD</button>
                              <button type="button" className="btn btn-sm" onClick={() => { setOriginal(draft.body); setEnhanceTarget(draft.target_ai); setTab("enhancer"); }}>Enhance</button>
                              <button type="button" className="btn btn-sm" disabled={busy} onClick={() => void savePromptAsNote()}>Save as Note</button>
                            </>
                          ) : null}
                        </>
                      ) : (
                        <>
                          <button type="submit" className="btn btn-sm btn-primary" disabled={busy || !draft.body.trim()}>
                            {editorMode === "create" ? "Save" : "Save as new version"}
                          </button>
                          <button type="button" className="btn btn-sm" onClick={() => {
                            if (dirty && !window.confirm("Discard unsaved changes?")) return;
                            if (selected) { const d = draftFromPrompt(selected); setDraft(d); setBaseline(d); setEditorMode("view"); }
                            else { setDraft(emptyDraft()); setBaseline(emptyDraft()); setEditorMode("view"); }
                          }}>Cancel</button>
                        </>
                      )}
                    </div>

                    <label className="field"><span>Title</span>
                      <input className="input" value={draft.title} maxLength={FIELD_LIMITS.promptTitle} disabled={editorMode === "view"}
                        onChange={(e) => setDraft((d) => ({ ...d, title: e.target.value }))} />
                    </label>

                    <div className="prompt-lab-variant-tabs" role="tablist">
                      <button type="button" className={`btn btn-xs${activeVariant === "Generic" ? " btn-primary" : ""}`} onClick={() => setActiveVariant("Generic")}>Base / Generic</button>
                      {VARIANT_TARGETS.map((t) => (
                        <button key={t} type="button" className={`btn btn-xs${activeVariant === t ? " btn-primary" : ""}${draft.variants[t]?.trim() ? " has-variant" : ""}`} onClick={() => setActiveVariant(t)}>
                          {t}{draft.variants[t]?.trim() ? " •" : ""}
                        </button>
                      ))}
                    </div>

                    <label className="field">
                      <span>Body{activeVariant !== "Generic" ? ` (${activeVariant} variant — empty uses base)` : " (base template)"}</span>
                      <textarea className="input prompt-lab-body" value={editorBodyValue()} maxLength={FIELD_LIMITS.promptBody}
                        disabled={editorMode === "view"} rows={12} onChange={(e) => setEditorBodyValue(e.target.value)} />
                    </label>

                    {detectedVars.names.length > 0 ? (
                      <p className="muted" style={{ fontSize: "0.8rem" }}>
                        Variables: {detectedVars.names.map((n) => `{{${n}}}`).join(", ")} (template saved unresolved)
                      </p>
                    ) : null}
                    <PromptQualityHints warnings={qualityWarnings} />

                    <div className="prompt-lab-form-row">
                      <div className="field">
                        <FounderSelect aria-label="Target AI" value={draft.target_ai} options={PROMPT_TARGET_AIS.map((v) => ({ value: v, label: v }))}
                          onChange={(v) => setDraft((d) => ({ ...d, target_ai: v as PromptTargetAi }))} disabled={editorMode === "view"} />
                      </div>
                      <div className="field">
                        <FounderSelect aria-label="Category" value={draft.category} options={PROMPT_CATEGORIES.map((v) => ({ value: v, label: v }))}
                          onChange={(v) => setDraft((d) => ({ ...d, category: v as PromptCategory }))} disabled={editorMode === "view"} />
                      </div>
                      <div className="field">
                        <FounderSelect aria-label="Collection" value={draft.collection_id ?? ""}
                          options={[{ value: "", label: "No collection" }, ...collections.map((c) => ({ value: c.id, label: c.name }))]}
                          onChange={(v) => setDraft((d) => ({ ...d, collection_id: v || null }))} disabled={editorMode === "view"} />
                      </div>
                      <div className="field">
                        <FounderSelect aria-label="Linked project" value={draft.project_id ?? ""}
                          options={[{ value: "", label: "No project link" }, ...projects.map((p) => ({ value: p.id, label: p.name }))]}
                          onChange={(v) => setDraft((d) => ({ ...d, project_id: v || null }))} disabled={editorMode === "view"} />
                      </div>
                    </div>

                    <label className="field"><span>Tags</span>
                      <PromptTagInput value={draft.tags} suggestions={allTags} disabled={editorMode === "view"}
                        onChange={(tags) => setDraft((d) => ({ ...d, tags }))} />
                    </label>

                    <label className="field"><span>Notes</span>
                      <textarea className="input" value={draft.notes} maxLength={FIELD_LIMITS.promptNotes} disabled={editorMode === "view"} rows={3}
                        onChange={(e) => setDraft((d) => ({ ...d, notes: e.target.value }))} />
                    </label>

                    <div className="prompt-lab-form-row">
                      <label className="prompt-lab-check"><input type="checkbox" checked={draft.pinned} disabled={editorMode === "view"} onChange={(e) => setDraft((d) => ({ ...d, pinned: e.target.checked }))} />Pinned</label>
                      <label className="prompt-lab-check"><input type="checkbox" checked={draft.archived} disabled={editorMode === "view"} onChange={(e) => setDraft((d) => ({ ...d, archived: e.target.checked }))} />Archived</label>
                    </div>

                    {selectedId && versions.length > 0 ? (
                      <div className="prompt-lab-versions">
                        <h3>Version history</h3>
                        <ul>
                          {versions.slice(0, 12).map((v) => (
                            <li key={v.id}>
                              <button type="button" className="btn btn-xs" onClick={() => setCompareVersionId(compareVersionId === v.id ? null : v.id)}>
                                v{v.version_number} · {v.source} · {new Date(v.created_at).toLocaleString()}
                              </button>
                              <button type="button" className="btn btn-xs" onClick={() => {
                                if (!window.confirm(`Restore v${v.version_number}? Current is snapshotted first.`)) return;
                                void (async () => {
                                  setBusy(true);
                                  try {
                                    const p = await restorePromptVersion(selectedId, v.id);
                                    await reload(); openView(p); showToast("Restored version");
                                  } catch (err) { setError(err instanceof Error ? err.message : "Restore failed"); }
                                  finally { setBusy(false); }
                                })();
                              }}>Restore</button>
                            </li>
                          ))}
                        </ul>
                        {compareVersion ? (
                          <div>
                            <p className="muted">Compare v{compareVersion.version_number} → current</p>
                            <PromptDiffView lines={versionDiff} />
                          </div>
                        ) : null}
                      </div>
                    ) : null}

                    {selected ? (
                      <p className="muted" style={{ fontSize: "0.75rem" }}>
                        Updated {new Date(selected.updated_at).toLocaleString()}
                        {listVariantTargets(draft.variants).length ? ` · variants: ${listVariantTargets(draft.variants).join(", ")}` : ""}
                        {" · "}<Link to="/trash">Trash</Link>
                      </p>
                    ) : null}
                  </form>
                )}
              </section>
            </div>
          </div>
        </div>
      ) : null}

      {tab === "generator" ? (
        <div className="prompt-lab-enhancer glass-panel accent-neon-surface">
          <p className="muted">Generator creates a full prompt from a goal (distinct from Enhancer). Uses <code>POST /api/ai/assist</code> mode <code>prompt_generate</code>.</p>
          <div className="prompt-lab-enhance-controls">
            <FounderSelect aria-label="Target AI" value={genTarget} options={PROMPT_TARGET_AIS.map((v) => ({ value: v, label: v }))} onChange={(v) => setGenTarget(v as PromptTargetAi)} />
            <FounderSelect aria-label="Category" value={genCategory} options={PROMPT_CATEGORIES.map((v) => ({ value: v, label: v }))} onChange={(v) => setGenCategory(v as PromptCategory)} />
            <div className="prompt-lab-enhance-actions">
              {!generating ? (
                <button type="button" className="btn btn-sm btn-primary" onClick={() => void runGenerate()}>Generate</button>
              ) : (
                <button type="button" className="btn btn-sm" onClick={stopAi}>Stop</button>
              )}
            </div>
          </div>
          <label className="field"><span>Goal</span>
            <textarea className="input" rows={3} value={genGoal} maxLength={4000} onChange={(e) => setGenGoal(e.target.value)} placeholder="What should the prompt accomplish?" />
          </label>
          <label className="field"><span>Optional context</span>
            <textarea className="input" rows={2} value={genContext} maxLength={FIELD_LIMITS.promptNotes} onChange={(e) => setGenContext(e.target.value)} />
          </label>
          <label className="field"><span>Generated prompt</span>
            <textarea className="input prompt-lab-body" rows={14} value={generated} onChange={(e) => setGenerated(e.target.value)} />
          </label>
          <div className="prompt-lab-enhance-footer">
            <button type="button" className="btn btn-sm" disabled={!generated.trim()} onClick={() => void copyBody(generated)}>Copy</button>
            <button type="button" className="btn btn-sm" disabled={!generated.trim()} onClick={() => { setOriginal(generated); setEnhanceTarget(genTarget); setTab("enhancer"); }}>Enhance</button>
            <button type="button" className="btn btn-sm btn-primary" disabled={!generated.trim() || busy} onClick={() => void saveOutputToLab(generated, genGoal.slice(0, 80), genTarget)}>Save to Prompt Lab</button>
            <button type="button" className="btn btn-sm" disabled={!generated.trim()} onClick={() => {
              setDraft((d) => ({ ...d, body: generated, title: d.title || genGoal.slice(0, 80), target_ai: genTarget, category: genCategory }));
              setEditorMode("create"); setTab("library"); showToast("Loaded into editor");
            }}>Edit in Library</button>
          </div>
        </div>
      ) : null}

      {tab === "enhancer" ? (
        <div className="prompt-lab-enhancer glass-panel accent-neon-surface">
          <p className="muted">Enhancer V2 — multi-improvement, optional preserve-wording / suggestions / explain. Never invents facts or credentials.</p>
          <div className="prompt-lab-enhance-modes">
            {PROMPT_ENHANCE_MODES.map((m) => (
              <label key={m} className="prompt-lab-check">
                <input type="checkbox" checked={enhanceModes.includes(m)} onChange={() => toggleEnhanceMode(m)} />
                {PROMPT_ENHANCE_MODE_LABELS[m]}
              </label>
            ))}
          </div>
          <div className="prompt-lab-enhance-controls">
            <FounderSelect aria-label="Target AI" value={enhanceTarget} options={PROMPT_TARGET_AIS.map((v) => ({ value: v, label: v }))} onChange={(v) => setEnhanceTarget(v as PromptTargetAi)} />
            <label className="prompt-lab-check"><input type="checkbox" checked={preserveExact} onChange={(e) => setPreserveExact(e.target.checked)} />Preserve exact wording</label>
            <label className="prompt-lab-check"><input type="checkbox" checked={addSuggestions} onChange={(e) => setAddSuggestions(e.target.checked)} />Optional suggestions</label>
            <label className="prompt-lab-check"><input type="checkbox" checked={explainChanges} onChange={(e) => setExplainChanges(e.target.checked)} />Explain changes</label>
            <label className="prompt-lab-check"><input type="checkbox" checked={showDiff} onChange={(e) => setShowDiff(e.target.checked)} />Show diff</label>
            <div className="prompt-lab-enhance-actions">
              {!enhancing ? (
                <button type="button" className="btn btn-sm btn-primary" onClick={() => void runEnhance()}>Enhance</button>
              ) : (
                <button type="button" className="btn btn-sm" onClick={stopAi}>Stop</button>
              )}
              <button type="button" className="btn btn-sm" disabled={!enhanced.trim() || enhancing} onClick={() => void runEnhance()}>Regenerate</button>
            </div>
          </div>
          <label className="field"><span>Optional context (not project inventory)</span>
            <textarea className="input" rows={2} value={optionalContext} maxLength={FIELD_LIMITS.promptNotes} onChange={(e) => setOptionalContext(e.target.value)} />
          </label>
          <div className="prompt-lab-enhance-compare">
            <label className="field"><span>Original</span>
              <textarea className="input prompt-lab-body" rows={14} value={original} maxLength={FIELD_LIMITS.promptBody} onChange={(e) => setOriginal(e.target.value)} />
            </label>
            <label className="field"><span>Enhanced</span>
              <textarea className="input prompt-lab-body" rows={14} value={enhanced} onChange={(e) => setEnhanced(e.target.value)} />
            </label>
          </div>
          {showDiff && enhanced.trim() ? (
            <div className="prompt-lab-diff-wrap">
              <h3>Diff</h3>
              <PromptDiffView lines={enhanceDiff} />
              {!isSelectiveMergeLowRisk(enhanceDiff) ? (
                <p className="muted" style={{ fontSize: "0.8rem" }}>Selective merge skipped (changed hunks) — use Replace or Save as New.</p>
              ) : null}
            </div>
          ) : null}
          <div className="prompt-lab-enhance-footer">
            <button type="button" className="btn btn-sm" disabled={!enhanced.trim()} onClick={() => void copyBody(enhanced)}>Copy Enhanced</button>
            <button type="button" className="btn btn-sm" disabled={!enhanced.trim()} onClick={() => { setOriginal(enhanced); showToast("Replaced in editor"); }}>Replace in editor</button>
            <button type="button" className="btn btn-sm btn-primary" disabled={!enhanced.trim() || busy} onClick={() => void saveEnhanced(true)}>Save as New</button>
            <button type="button" className="btn btn-sm" disabled={!enhanced.trim() || busy || !selectedId} onClick={() => void saveEnhanced(false)}>Replace Existing</button>
            <button type="button" className="btn btn-sm" disabled={!enhanced.trim() || busy} onClick={() => void saveOutputToLab(enhanced, draft.title || "Enhanced prompt", enhanceTarget)}>Save to Prompt Lab</button>
          </div>
        </div>
      ) : null}

      {useOpen ? (
        <div className="modal-backdrop" role="presentation">
          <div className="modal prompt-lab-import" role="dialog" aria-label="Use prompt">
            <header>
              <h2>Use Prompt — fill variables</h2>
              <button type="button" className="btn btn-sm" onClick={() => setUseOpen(false)}>Close</button>
            </header>
            <p className="muted">Resolves {"{{variables}}"} for copy only — does not mutate the saved template.</p>
            {detectPromptVariables(resolveVariantBody(draft.body, draft.variants, activeVariant)).names.map((name) => (
              <label key={name} className="field">
                <span>{`{{${name}}}`}</span>
                <input className="input" value={useValues[name] ?? ""} onChange={(e) => setUseValues((prev) => ({ ...prev, [name]: e.target.value }))} />
              </label>
            ))}
            {detectPromptVariables(resolveVariantBody(draft.body, draft.variants, activeVariant)).names.length === 0 ? (
              <p className="muted">No variables in this body.</p>
            ) : null}
            <div className="prompt-lab-import-actions">
              <button type="button" className="btn btn-sm btn-primary" onClick={() => void copyResolved()}>Resolve &amp; Copy</button>
            </div>
          </div>
        </div>
      ) : null}

      {importOpen ? (
        <div className="modal-backdrop" role="presentation">
          <div className="modal prompt-lab-import" role="dialog" aria-label="Import prompts">
            <header>
              <h2>Import prompt(s)</h2>
              <button type="button" className="btn btn-sm" onClick={() => setImportOpen(false)}>Close</button>
            </header>
            <p className="muted">
              Schema <code>founder-os-prompt/1</code> — single or <code>bundle: true</code>. Preview required. Never silent overwrite; never trust imported IDs for create.
            </p>
            <textarea className="input prompt-lab-body" rows={10} value={importRaw} onChange={(e) => setImportRaw(e.target.value)}
              placeholder='{"schema":"founder-os-prompt/1", ...}' />
            <div className="prompt-lab-import-actions">
              <button type="button" className="btn btn-sm" onClick={previewImport}>Preview</button>
              <button type="button" className="btn btn-sm btn-primary" disabled={!importItems?.length || busy} onClick={() => void applyImport()}>Apply import</button>
            </div>
            {importError ? <p className="banner banner-error">{importError}</p> : null}
            {importWarnings.length ? (
              <ul className="prompt-lab-quality">{importWarnings.map((w, i) => <li key={i} className="is-warn">{w}</li>)}</ul>
            ) : null}
            {importItems ? (
              <div className="prompt-lab-import-preview">
                <p>{importItems.length} prompt(s) ready</p>
                {importItems.map((it, i) => (
                  <div key={i} className="prompt-lab-import-item">
                    <strong>{it.title || "Untitled"}</strong>
                    <pre className="prompt-lab-preview-body">{it.body.slice(0, 280)}</pre>
                    <FounderSelect aria-label={`Import decision ${i + 1}`} value={importDecisions[i] ?? "new"}
                      options={[
                        { value: "new", label: "Save as New" },
                        { value: "replace", label: it.promptId ? `Replace Existing (${it.promptId.slice(0, 8)}…)` : "Replace (needs known ID)" },
                      ]}
                      onChange={(v) => setImportDecisions((prev) => ({ ...prev, [i]: v as "new" | "replace" }))} />
                  </div>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      ) : null}
    </div>
  );
}
