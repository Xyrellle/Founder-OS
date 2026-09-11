import {
  AnimatePresence,
  LayoutGroup,
  motion,
  useReducedMotion,
} from "framer-motion";
import {
  Archive,
  Check,
  ChevronDown,
  ImagePlus,
  MoreHorizontal,
  Palette,
  Pin,
  Plus,
  Tag,
  Trash2,
  X,
} from "lucide-react";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type ChangeEvent,
} from "react";
import { Link, useSearchParams } from "react-router-dom";
import MediaCropModal from "../components/MediaCropModal";
import {
  createGlobalNote,
  createNoteLabel,
  deleteGlobalNote,
  deleteGlobalNoteCover,
  deleteNoteLabel,
  fetchGlobalNotes,
  fetchNoteLabels,
  updateGlobalNote,
  updateNoteLabel,
  uploadGlobalNoteCover,
} from "../lib/api";
import { globalNoteCoverUrl } from "../lib/mediaUpload";
import {
  NOTE_APPEARANCE_ORDER,
  NOTE_APPEARANCES,
  parseNoteAppearance,
  type NoteAppearanceId,
} from "../lib/noteAppearance";
import type { GlobalNoteDTO, NoteLabelDTO } from "../lib/validation";

function formatWhen(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, {
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return iso;
  }
}

type NotesView = "active" | "archived";

const CHIP_LIMIT = 3;

function NoteLabelChips({
  labels,
  limit = CHIP_LIMIT,
}: {
  labels: NoteLabelDTO[];
  limit?: number;
}) {
  if (!labels.length) return null;
  const shown = labels.slice(0, limit);
  const extra = labels.length - shown.length;
  return (
    <div className="keep-note-labels">
      {shown.map((l) => (
        <span key={l.id} className="keep-note-label-chip">
          {l.name}
        </span>
      ))}
      {extra > 0 ? (
        <span className="keep-note-label-chip keep-note-label-chip--more">
          +{extra}
        </span>
      ) : null}
    </div>
  );
}

export default function NotesPage() {
  const reduceMotion = useReducedMotion();
  const [searchParams, setSearchParams] = useSearchParams();
  const [notes, setNotes] = useState<GlobalNoteDTO[] | null>(null);
  const [labels, setLabels] = useState<NoteLabelDTO[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [view, setView] = useState<NotesView>("active");
  const [filter, setFilter] = useState<"all" | "NOTE" | "IDEA" | "pinned">(
    "all",
  );
  const [labelFilter, setLabelFilter] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [busy, setBusy] = useState(false);
  const [openNoteId, setOpenNoteId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftAppearance, setDraftAppearance] =
    useState<NoteAppearanceId>("default");
  const [draftLabelIds, setDraftLabelIds] = useState<string[]>([]);
  const [draftPinned, setDraftPinned] = useState(false);
  const [labelsPanelOpen, setLabelsPanelOpen] = useState(true);
  const [mobileLabelsOpen, setMobileLabelsOpen] = useState(false);
  const [appearanceMenuOpen, setAppearanceMenuOpen] = useState(false);
  const [labelsMenuOpen, setLabelsMenuOpen] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [newLabelName, setNewLabelName] = useState("");
  const [renamingLabelId, setRenamingLabelId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const [cropUrl, setCropUrl] = useState<string | null>(null);
  const [toast, setToast] = useState<{
    message: string;
    undoId?: string;
  } | null>(null);
  const undoTimerRef = useRef<number | null>(null);
  const coverInputRef = useRef<HTMLInputElement | null>(null);
  const pendingCropRef = useRef<string | null>(null);

  const clearToastTimer = useCallback(() => {
    if (undoTimerRef.current != null) {
      window.clearTimeout(undoTimerRef.current);
      undoTimerRef.current = null;
    }
  }, []);

  const showToast = useCallback(
    (message: string, undoId?: string) => {
      clearToastTimer();
      setToast({ message, undoId });
      undoTimerRef.current = window.setTimeout(() => {
        setToast(null);
        undoTimerRef.current = null;
      }, 5000);
    },
    [clearToastTimer],
  );

  useEffect(() => () => clearToastTimer(), [clearToastTimer]);

  const reload = useCallback(async () => {
    const [list, labelList] = await Promise.all([
      fetchGlobalNotes({
        includeArchived: view === "archived",
        archivedOnly: view === "archived",
        limit: 200,
        labelId: labelFilter,
      }),
      fetchNoteLabels(),
    ]);
    setNotes(list);
    setLabels(labelList);
  }, [view, labelFilter]);

  useEffect(() => {
    let cancelled = false;
    setNotes(null);
    reload().catch((err: unknown) => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : "Failed to load");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  const openNote = useMemo(
    () => notes?.find((n) => n.id === openNoteId) ?? null,
    [notes, openNoteId],
  );

  function hydrateEditor(n: GlobalNoteDTO) {
    setOpenNoteId(n.id);
    setDraftTitle(n.title);
    setDraftBody(n.body);
    setDraftAppearance(parseNoteAppearance(n.appearance));
    setDraftLabelIds(n.labels.map((l) => l.id));
    setDraftPinned(n.pinned);
    setAppearanceMenuOpen(false);
    setLabelsMenuOpen(false);
    setMoreMenuOpen(false);
  }

  async function startCompose() {
    setBusy(true);
    setError(null);
    try {
      const note = await createGlobalNote({
        title: "",
        body: "",
        kind: "NOTE",
      });
      await reload();
      hydrateEditor(note);
      if (searchParams.get("new") === "1") {
        const next = new URLSearchParams(searchParams);
        next.delete("new");
        setSearchParams(next, { replace: true });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Create failed");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (searchParams.get("new") === "1" && view === "active") {
      void startCompose();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchParams]);

  const visible = useMemo(() => {
    if (!notes) return [];
    const q = query.trim().toLowerCase();
    return notes.filter((n) => {
      if (view === "active" && n.archived) return false;
      if (view === "archived" && !n.archived) return false;
      if (view === "active") {
        if (filter === "pinned") return n.pinned && !n.archived;
        if (filter === "NOTE" || filter === "IDEA") {
          if (n.kind !== filter) return false;
        }
      }
      if (!q) return true;
      const labelHit = n.labels.some((l) =>
        l.name.toLowerCase().includes(q),
      );
      return (
        n.title.toLowerCase().includes(q) ||
        n.body.toLowerCase().includes(q) ||
        (n.tag ? n.tag.toLowerCase().includes(q) : false) ||
        labelHit
      );
    });
  }, [notes, filter, query, view]);

  async function persistOpen(
    patch: Parameters<typeof updateGlobalNote>[1],
  ): Promise<GlobalNoteDTO | null> {
    if (!openNoteId) return null;
    setBusy(true);
    setError(null);
    try {
      const note = await updateGlobalNote(openNoteId, patch);
      setNotes((prev) =>
        prev
          ? prev.map((n) => (n.id === note.id ? note : n))
          : prev,
      );
      return note;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
      return null;
    } finally {
      setBusy(false);
    }
  }

  async function closeEditor(save = true) {
    if (save && openNoteId) {
      await persistOpen({
        title: draftTitle,
        body: draftBody,
        appearance: draftAppearance,
        label_ids: draftLabelIds,
        pinned: draftPinned,
      });
    }
    setOpenNoteId(null);
    setAppearanceMenuOpen(false);
    setLabelsMenuOpen(false);
    setMoreMenuOpen(false);
  }

  async function togglePinOpen() {
    const next = !draftPinned;
    setDraftPinned(next);
    await persistOpen({ pinned: next });
  }

  async function archiveOpen() {
    if (!openNoteId) return;
    const id = openNoteId;
    await persistOpen({
      title: draftTitle,
      body: draftBody,
      appearance: draftAppearance,
      label_ids: draftLabelIds,
      pinned: draftPinned,
      archived: true,
    });
    setOpenNoteId(null);
    await reload();
    showToast("Note archived", id);
  }

  async function archiveNote(n: GlobalNoteDTO) {
    setBusy(true);
    try {
      await updateGlobalNote(n.id, { archived: true });
      await reload();
      showToast("Note archived", n.id);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Archive failed");
    } finally {
      setBusy(false);
    }
  }

  async function restoreNote(n: GlobalNoteDTO) {
    setBusy(true);
    try {
      await updateGlobalNote(n.id, { archived: false });
      await reload();
      showToast("Note restored");
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restore failed");
    } finally {
      setBusy(false);
    }
  }

  async function undoArchive(id: string) {
    setBusy(true);
    try {
      await updateGlobalNote(id, { archived: false });
      clearToastTimer();
      setToast(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Undo failed");
    } finally {
      setBusy(false);
    }
  }

  async function removeNote(n: GlobalNoteDTO) {
    if (!window.confirm("Delete this note permanently?")) return;
    setBusy(true);
    try {
      if (n.cover_object_key) {
        try {
          await deleteGlobalNoteCover(n.id);
        } catch {
          /* cover may already be gone */
        }
      }
      await deleteGlobalNote(n.id);
      if (openNoteId === n.id) setOpenNoteId(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  async function onCreateLabel() {
    const name = newLabelName.trim();
    if (!name) return;
    setBusy(true);
    try {
      const label = await createNoteLabel({ name });
      setNewLabelName("");
      setLabels((prev) =>
        [...prev, label].sort((a, b) =>
          a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
        ),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Label create failed");
    } finally {
      setBusy(false);
    }
  }

  async function onRenameLabel(id: string) {
    const name = renameValue.trim();
    if (!name) return;
    setBusy(true);
    try {
      const label = await updateNoteLabel(id, { name });
      setLabels((prev) =>
        prev
          .map((l) => (l.id === id ? label : l))
          .sort((a, b) =>
            a.name.localeCompare(b.name, undefined, { sensitivity: "base" }),
          ),
      );
      setRenamingLabelId(null);
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Rename failed");
    } finally {
      setBusy(false);
    }
  }

  async function onDeleteLabel(id: string) {
    if (
      !window.confirm(
        "Delete this label? Notes stay; only the label relationship is removed.",
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      await deleteNoteLabel(id);
      if (labelFilter === id) setLabelFilter(null);
      setDraftLabelIds((prev) => prev.filter((x) => x !== id));
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete label failed");
    } finally {
      setBusy(false);
    }
  }

  function toggleDraftLabel(id: string) {
    setDraftLabelIds((prev) => {
      const next = prev.includes(id)
        ? prev.filter((x) => x !== id)
        : [...prev, id];
      void persistOpen({ label_ids: next });
      return next;
    });
  }

  function onPickCover(e: ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file || !openNoteId) return;
    if (pendingCropRef.current) URL.revokeObjectURL(pendingCropRef.current);
    const url = URL.createObjectURL(file);
    pendingCropRef.current = url;
    setCropUrl(url);
  }

  async function onCropConfirm(blob?: Blob) {
    if (!openNoteId || !blob) return;
    if (pendingCropRef.current) {
      URL.revokeObjectURL(pendingCropRef.current);
      pendingCropRef.current = null;
    }
    setCropUrl(null);
    setBusy(true);
    try {
      const note = await uploadGlobalNoteCover(openNoteId, blob);
      setNotes((prev) =>
        prev ? prev.map((n) => (n.id === note.id ? note : n)) : prev,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cover upload failed");
    } finally {
      setBusy(false);
    }
  }

  async function onRemoveCover() {
    if (!openNoteId) return;
    setBusy(true);
    try {
      const note = await deleteGlobalNoteCover(openNoteId);
      setNotes((prev) =>
        prev ? prev.map((n) => (n.id === note.id ? note : n)) : prev,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Cover remove failed");
    } finally {
      setBusy(false);
    }
  }

  const labelsPanel = (
    <div className="notes-labels-panel accent-neon-surface glass-panel">
      <button
        type="button"
        className="notes-labels-toggle"
        aria-expanded={labelsPanelOpen}
        onClick={() => setLabelsPanelOpen((v) => !v)}
      >
        <span>Labels</span>
        <ChevronDown
          size={16}
          className={`notes-labels-chevron${labelsPanelOpen ? " is-open" : ""}`}
          aria-hidden="true"
        />
      </button>
      {labelsPanelOpen ? (
        <div className="notes-labels-body">
          <button
            type="button"
            className={`notes-label-item${!labelFilter ? " is-active" : ""}`}
            onClick={() => setLabelFilter(null)}
          >
            All notes
          </button>
          {labels.map((l) => (
            <div key={l.id} className="notes-label-row">
              {renamingLabelId === l.id ? (
                <form
                  className="notes-label-rename"
                  onSubmit={(e) => {
                    e.preventDefault();
                    void onRenameLabel(l.id);
                  }}
                >
                  <input
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    autoFocus
                    maxLength={40}
                    aria-label="Rename label"
                  />
                  <button type="submit" className="btn btn-ghost" disabled={busy}>
                    Save
                  </button>
                </form>
              ) : (
                <>
                  <button
                    type="button"
                    className={`notes-label-item${
                      labelFilter === l.id ? " is-active" : ""
                    }`}
                    onClick={() =>
                      setLabelFilter((cur) => (cur === l.id ? null : l.id))
                    }
                  >
                    <Tag size={14} aria-hidden="true" />
                    <span>{l.name}</span>
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost notes-label-edit"
                    aria-label={`Rename ${l.name}`}
                    onClick={() => {
                      setRenamingLabelId(l.id);
                      setRenameValue(l.name);
                    }}
                  >
                    ✎
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost notes-label-edit"
                    aria-label={`Delete ${l.name}`}
                    onClick={() => void onDeleteLabel(l.id)}
                  >
                    <Trash2 size={14} />
                  </button>
                </>
              )}
            </div>
          ))}
          <form
            className="notes-label-create"
            onSubmit={(e) => {
              e.preventDefault();
              void onCreateLabel();
            }}
          >
            <input
              value={newLabelName}
              onChange={(e) => setNewLabelName(e.target.value)}
              placeholder="New label"
              maxLength={40}
              aria-label="New label name"
            />
            <button type="submit" className="btn btn-ghost" disabled={busy}>
              Add
            </button>
          </form>
        </div>
      ) : null}
    </div>
  );

  return (
    <div className="notes-page-layout">
      <div className="notes-page-main">
        <div className="page-header">
          <div>
            <h1>Notes</h1>
            <p className="page-subtitle">
              Personal notes and ideas — Keep-style. Project Notes tabs stay on
              each project.
            </p>
          </div>
          <div className="page-header-actions">
            <button
              type="button"
              className="notes-mobile-labels-btn btn"
              aria-expanded={mobileLabelsOpen}
              onClick={() => setMobileLabelsOpen((v) => !v)}
            >
              <Tag size={16} aria-hidden="true" />
              Labels
            </button>
            {view === "active" ? (
              <button
                type="button"
                className="btn btn-primary notes-new-btn"
                aria-label="New note"
                title="New note"
                disabled={busy}
                onClick={() => void startCompose()}
              >
                <Plus size={18} strokeWidth={2.4} aria-hidden="true" />
                <span className="notes-new-btn-label">New note</span>
              </button>
            ) : null}
          </div>
        </div>

        {mobileLabelsOpen ? (
          <div className="notes-labels-mobile">{labelsPanel}</div>
        ) : null}

        <div
          className="notes-view-toggle"
          role="tablist"
          aria-label="Notes view"
        >
          <button
            type="button"
            role="tab"
            className={`notes-view-seg${view === "active" ? " is-active" : ""}`}
            aria-selected={view === "active"}
            onClick={() => {
              setView("active");
              setFilter("all");
              setQuery("");
              void closeEditor(false);
            }}
          >
            Notes
          </button>
          <button
            type="button"
            role="tab"
            className={`notes-view-seg${view === "archived" ? " is-active" : ""}`}
            aria-selected={view === "archived"}
            onClick={() => {
              setView("archived");
              setFilter("all");
              setQuery("");
              void closeEditor(false);
            }}
          >
            Archived
          </button>
        </div>

        <div className="notes-toolbar">
          <label className="notes-search">
            <span className="sr-only">
              Search {view === "archived" ? "archived" : "active"} notes
            </span>
            <input
              type="search"
              placeholder={
                view === "archived" ? "Search archived…" : "Search notes…"
              }
              value={query}
              onChange={(e) => setQuery(e.target.value)}
            />
          </label>
          {view === "active" ? (
            <div
              className="notes-filter-bar settings-appearance-sub"
              role="tablist"
            >
              {(
                [
                  ["all", "All"],
                  ["NOTE", "Notes"],
                  ["IDEA", "Ideas"],
                  ["pinned", "Pinned"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  className={`settings-chip${filter === id ? " is-active" : ""}`}
                  aria-selected={filter === id}
                  onClick={() => setFilter(id)}
                >
                  {label}
                </button>
              ))}
            </div>
          ) : null}
        </div>

        {error ? <div className="error-banner">{error}</div> : null}
        {notes === null && !error ? (
          <div className="loading">Loading notes…</div>
        ) : null}

        {notes ? (
          visible.length === 0 ? (
            <div className="empty-state empty-state-compact glass-panel accent-neon-surface">
              <p>
                {view === "archived"
                  ? query || labelFilter
                    ? "No archived notes match."
                    : "No archived notes."
                  : query || labelFilter
                    ? "No notes match."
                    : "No notes yet. Capture an idea or jot something down."}
              </p>
              {view === "active" && !query && !labelFilter ? (
                <p className="muted">
                  Project-specific notes still live under each project&apos;s
                  Notes tab. <Link to="/projects">Browse projects</Link>
                </p>
              ) : null}
            </div>
          ) : (
            <LayoutGroup>
              <div className="keep-notes-grid">
                {visible.map((n) => {
                  const appearance = parseNoteAppearance(n.appearance);
                  const tones = NOTE_APPEARANCES[appearance];
                  const cover = n.cover_object_key
                    ? globalNoteCoverUrl(n.id, n.updated_at)
                    : null;
                  return (
                    <motion.article
                      key={n.id}
                      layoutId={reduceMotion ? undefined : `note-${n.id}`}
                      className={`keep-note-card glass-panel accent-neon-surface${
                        n.pinned && view === "active" ? " is-pinned" : ""
                      }`}
                      data-note-appearance={appearance}
                      style={
                        {
                          "--note-soft": tones.soft,
                          "--note-border": tones.border,
                          "--note-surface": tones.surface,
                        } as CSSProperties
                      }
                      role="button"
                      tabIndex={0}
                      onClick={() => hydrateEditor(n)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          hydrateEditor(n);
                        }
                      }}
                    >
                      {cover ? (
                        <div className="keep-note-cover">
                          <img src={cover} alt="" draggable={false} />
                          <div className="keep-note-cover-fade" />
                        </div>
                      ) : null}
                      <div className="keep-note-top">
                        <span className="badge">{n.kind}</span>
                        {n.pinned && view === "active" ? (
                          <span className="keep-note-pin" aria-label="Pinned">
                            <Pin size={14} />
                          </span>
                        ) : null}
                      </div>
                      <h3 className="keep-note-title">
                        {n.title.trim() || "(untitled)"}
                      </h3>
                      <p className="keep-note-body">{n.body}</p>
                      <NoteLabelChips labels={n.labels} />
                      <div className="keep-note-meta muted">
                        {formatWhen(n.updated_at)}
                        {n.project_id ? (
                          <>
                            {" · "}
                            <Link
                              to={`/projects/${encodeURIComponent(n.project_id)}`}
                              onClick={(e) => e.stopPropagation()}
                            >
                              Linked project
                            </Link>
                          </>
                        ) : null}
                      </div>
                      {view === "archived" ? (
                        <div
                          className="keep-note-actions"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <button
                            type="button"
                            className="btn btn-ghost"
                            disabled={busy}
                            onClick={() => void restoreNote(n)}
                          >
                            Restore
                          </button>
                          <button
                            type="button"
                            className="btn btn-ghost"
                            disabled={busy}
                            onClick={() => void removeNote(n)}
                          >
                            Delete
                          </button>
                        </div>
                      ) : null}
                    </motion.article>
                  );
                })}
              </div>
            </LayoutGroup>
          )
        ) : null}
      </div>

      <aside className="notes-labels-aside" aria-label="Labels">
        {labelsPanel}
      </aside>

      <AnimatePresence>
        {openNote ? (
          <motion.div
            className="keep-note-editor-backdrop"
            role="presentation"
            initial={reduceMotion ? { opacity: 1 } : { opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={reduceMotion ? { opacity: 0 } : { opacity: 0 }}
            onClick={() => void closeEditor(true)}
          >
            <motion.div
              layoutId={reduceMotion ? undefined : `note-${openNote.id}`}
              className="keep-note-editor accent-neon-surface glass-panel"
              role="dialog"
              aria-modal="true"
              aria-label="Edit note"
              data-note-appearance={draftAppearance}
              style={
                {
                  "--note-soft": NOTE_APPEARANCES[draftAppearance].soft,
                  "--note-border": NOTE_APPEARANCES[draftAppearance].border,
                  "--note-surface": NOTE_APPEARANCES[draftAppearance].surface,
                } as CSSProperties
              }
              initial={
                reduceMotion ? { opacity: 1 } : { opacity: 0.92, scale: 0.96 }
              }
              animate={{ opacity: 1, scale: 1 }}
              exit={
                reduceMotion
                  ? { opacity: 0 }
                  : { opacity: 0, scale: 0.97 }
              }
              transition={
                reduceMotion
                  ? { duration: 0.01 }
                  : { type: "spring", stiffness: 380, damping: 34 }
              }
              onClick={(e) => e.stopPropagation()}
            >
              {openNote.cover_object_key ? (
                <div className="keep-note-editor-cover">
                  <img
                    src={globalNoteCoverUrl(openNote.id, openNote.updated_at)}
                    alt=""
                    draggable={false}
                  />
                  <div className="keep-note-cover-fade" />
                </div>
              ) : null}
              <div className="keep-note-editor-toolbar">
                <button
                  type="button"
                  className={`btn btn-ghost${draftPinned ? " is-active" : ""}`}
                  aria-pressed={draftPinned}
                  aria-label={draftPinned ? "Unpin" : "Pin"}
                  title={draftPinned ? "Unpin" : "Pin"}
                  disabled={busy || view === "archived"}
                  onClick={() => void togglePinOpen()}
                >
                  <Pin size={16} />
                </button>
                <div className="keep-note-toolbar-group">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    aria-expanded={appearanceMenuOpen}
                    aria-label="Note appearance"
                    title="Appearance"
                    onClick={() => {
                      setAppearanceMenuOpen((v) => !v);
                      setLabelsMenuOpen(false);
                      setMoreMenuOpen(false);
                    }}
                  >
                    <Palette size={16} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    aria-expanded={labelsMenuOpen}
                    aria-label="Labels"
                    title="Labels"
                    onClick={() => {
                      setLabelsMenuOpen((v) => !v);
                      setAppearanceMenuOpen(false);
                      setMoreMenuOpen(false);
                    }}
                  >
                    <Tag size={16} />
                  </button>
                  <button
                    type="button"
                    className="btn btn-ghost"
                    aria-label="Cover image"
                    title="Cover"
                    onClick={() => coverInputRef.current?.click()}
                  >
                    <ImagePlus size={16} />
                  </button>
                  <input
                    ref={coverInputRef}
                    type="file"
                    accept="image/jpeg,image/png,image/webp"
                    hidden
                    onChange={(e) => void onPickCover(e)}
                  />
                  {view === "active" ? (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      aria-label="Archive"
                      title="Archive"
                      disabled={busy}
                      onClick={() => void archiveOpen()}
                    >
                      <Archive size={16} />
                    </button>
                  ) : null}
                  <button
                    type="button"
                    className="btn btn-ghost"
                    aria-expanded={moreMenuOpen}
                    aria-label="More"
                    title="More"
                    onClick={() => {
                      setMoreMenuOpen((v) => !v);
                      setAppearanceMenuOpen(false);
                      setLabelsMenuOpen(false);
                    }}
                  >
                    <MoreHorizontal size={16} />
                  </button>
                </div>
                <button
                  type="button"
                  className="btn btn-ghost keep-note-close"
                  aria-label="Close"
                  onClick={() => void closeEditor(true)}
                >
                  <X size={18} />
                </button>
              </div>

              {appearanceMenuOpen ? (
                <div className="keep-note-menu" role="listbox" aria-label="Appearance">
                  {NOTE_APPEARANCE_ORDER.map((id) => (
                    <button
                      key={id}
                      type="button"
                      role="option"
                      aria-selected={draftAppearance === id}
                      className={`keep-note-appearance-opt${
                        draftAppearance === id ? " is-selected" : ""
                      }`}
                      data-note-appearance={id}
                      onClick={() => {
                        setDraftAppearance(id);
                        void persistOpen({ appearance: id });
                        setAppearanceMenuOpen(false);
                      }}
                    >
                      <span
                        className="keep-note-appearance-swatch"
                        aria-hidden="true"
                      />
                      <span>{NOTE_APPEARANCES[id].label}</span>
                      {draftAppearance === id ? <Check size={14} /> : null}
                    </button>
                  ))}
                </div>
              ) : null}

              {labelsMenuOpen ? (
                <div className="keep-note-menu" role="group" aria-label="Labels">
                  {labels.length === 0 ? (
                    <p className="muted" style={{ margin: 0, padding: "0.4rem" }}>
                      No labels yet — create some in the Labels panel.
                    </p>
                  ) : (
                    labels.map((l) => {
                      const on = draftLabelIds.includes(l.id);
                      return (
                        <button
                          key={l.id}
                          type="button"
                          className={`keep-note-label-opt${on ? " is-selected" : ""}`}
                          aria-pressed={on}
                          onClick={() => toggleDraftLabel(l.id)}
                        >
                          <Tag size={14} />
                          <span>{l.name}</span>
                          {on ? <Check size={14} /> : null}
                        </button>
                      );
                    })
                  )}
                </div>
              ) : null}

              {moreMenuOpen ? (
                <div className="keep-note-menu" role="menu">
                  {openNote.cover_object_key ? (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      role="menuitem"
                      disabled={busy}
                      onClick={() => {
                        setMoreMenuOpen(false);
                        void onRemoveCover();
                      }}
                    >
                      Remove cover
                    </button>
                  ) : null}
                  {view === "archived" ? (
                    <>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        role="menuitem"
                        disabled={busy}
                        onClick={() => {
                          setMoreMenuOpen(false);
                          void restoreNote(openNote);
                          setOpenNoteId(null);
                        }}
                      >
                        Restore
                      </button>
                      <button
                        type="button"
                        className="btn btn-ghost"
                        role="menuitem"
                        disabled={busy}
                        onClick={() => {
                          setMoreMenuOpen(false);
                          void removeNote(openNote);
                        }}
                      >
                        Delete permanently
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-ghost"
                      role="menuitem"
                      disabled={busy}
                      onClick={() => {
                        setMoreMenuOpen(false);
                        void archiveNote(openNote);
                        setOpenNoteId(null);
                      }}
                    >
                      Archive
                    </button>
                  )}
                </div>
              ) : null}

              <input
                className="keep-note-title-input"
                placeholder="Title"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onBlur={() =>
                  void persistOpen({ title: draftTitle, body: draftBody })
                }
                autoFocus
              />
              <textarea
                className="keep-note-body-input"
                placeholder="Take a note…"
                rows={10}
                value={draftBody}
                onChange={(e) => setDraftBody(e.target.value)}
                onBlur={() =>
                  void persistOpen({ title: draftTitle, body: draftBody })
                }
              />
              <NoteLabelChips
                labels={labels.filter((l) => draftLabelIds.includes(l.id))}
                limit={8}
              />
              <div className="keep-note-meta muted">
                {formatWhen(openNote.updated_at)}
              </div>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>

      {toast ? (
        <div className="exchange-toast notes-toast" role="status">
          <span>{toast.message}</span>
          {toast.undoId ? (
            <button
              type="button"
              className="btn btn-ghost notes-toast-undo"
              disabled={busy}
              onClick={() => void undoArchive(toast.undoId!)}
            >
              Undo
            </button>
          ) : null}
        </div>
      ) : null}

      {cropUrl ? (
        <MediaCropModal
          open
          title="Note cover"
          imageUrl={cropUrl}
          mode="cover"
          aspect={16 / 9}
          confirmLabel="Save cover"
          onCancel={() => {
            if (pendingCropRef.current) {
              URL.revokeObjectURL(pendingCropRef.current);
              pendingCropRef.current = null;
            }
            setCropUrl(null);
          }}
          onConfirm={async ({ blob }) => {
            await onCropConfirm(blob);
          }}
        />
      ) : null}
    </div>
  );
}
