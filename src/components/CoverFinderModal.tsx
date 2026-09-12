import { useEffect, useId, useMemo, useState, type FormEvent } from "react";
import {
  coverSearchChips,
  fetchCoverFinderStatus,
  fetchCoverImageBlob,
  searchCoverPhotos,
  type CoverFinderPhoto,
  type CoverFinderStatus,
} from "../lib/coverFinder";

type CoverFinderModalProps = {
  open: boolean;
  initialQuery?: string;
  onClose: () => void;
  /** Called with an object URL of the validated full image (caller must revoke). */
  onUsePhoto: (objectUrl: string, meta: { attribution: string }) => void;
};

export default function CoverFinderModal({
  open,
  initialQuery = "",
  onClose,
  onUsePhoto,
}: CoverFinderModalProps) {
  const titleId = useId();
  const inputId = useId();
  const [query, setQuery] = useState(initialQuery);
  const [photos, setPhotos] = useState<CoverFinderPhoto[]>([]);
  const [selected, setSelected] = useState<CoverFinderPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<CoverFinderStatus | null>(null);
  const [activeProvider, setActiveProvider] = useState<string | null>(null);
  const [sources, setSources] = useState<string[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const chips = useMemo(
    () => coverSearchChips(initialQuery),
    [initialQuery],
  );

  useEffect(() => {
    if (!open) return;
    setQuery(initialQuery);
    setPhotos([]);
    setSelected(null);
    setError(null);
    setActiveProvider(null);
    setSources([]);
    setPage(1);
    setHasMore(false);
    let cancelled = false;
    void fetchCoverFinderStatus()
      .then((s) => {
        if (!cancelled) setStatus(s);
      })
      .catch(() => {
        if (!cancelled) {
          setStatus({
            configured: false,
            provider: "none",
            attributionRequired: true,
          });
        }
      });
    return () => {
      cancelled = true;
    };
  }, [open, initialQuery]);

  if (!open) return null;

  async function runSearch(q: string, pageNum: number, append: boolean) {
    if (!q.trim()) return;
    if (append) setLoadingMore(true);
    else setBusy(true);
    setError(null);
    if (!append) setSelected(null);
    try {
      const result = await searchCoverPhotos(q, pageNum);
      setActiveProvider(result.provider);
      setSources(result.sources ?? result.tried ?? []);
      setPage(result.page ?? pageNum);
      setHasMore(Boolean(result.hasMore));
      setPhotos((prev) => {
        if (!append) return result.photos;
        const seen = new Set(prev.map((p) => p.id));
        const merged = [...prev];
        for (const p of result.photos) {
          if (!seen.has(p.id)) {
            seen.add(p.id);
            merged.push(p);
          }
        }
        return merged.slice(0, 60);
      });
      if (!append && result.photos.length === 0) {
        setError("No images found. Try another search.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Search failed";
      setError(msg);
      if (!append) setPhotos([]);
    } finally {
      setBusy(false);
      setLoadingMore(false);
    }
  }

  async function onSearch(e?: FormEvent) {
    e?.preventDefault();
    const q = query.trim();
    if (!q || busy) return;
    await runSearch(q, 1, false);
  }

  async function onLoadMore() {
    if (!hasMore || loadingMore || busy || !query.trim()) return;
    await runSearch(query.trim(), page + 1, true);
  }

  async function onUse() {
    if (!selected || fetching) return;
    setFetching(true);
    setError(null);
    try {
      const blob = await fetchCoverImageBlob(selected.fullUrl);
      const objectUrl = URL.createObjectURL(blob);
      onUsePhoto(objectUrl, { attribution: selected.attribution });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not fetch image");
    } finally {
      setFetching(false);
    }
  }

  return (
    <div className="modal-backdrop" role="presentation" onClick={onClose}>
      <div
        className="modal card glass-panel cover-finder-modal accent-neon-surface"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ai-assist-header">
          <h2 id={titleId}>Search Images</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        {status && !status.configured ? (
          <div className="error-banner" role="status">
            Search Images could not reach a provider. Optional: configure Pexels
            or Google CSE secrets in the Worker. Wikimedia Commons is built-in
            (no key).
          </div>
        ) : null}

        {status?.providers ? (
          <p className="muted cover-finder-sources" style={{ marginTop: 0 }}>
            Sources:{" "}
            {status.providers.map((p) => (
              <span key={p.id} className="cover-finder-source-chip">
                {p.label}
                {p.available ? " ✓" : " (not configured)"}
              </span>
            ))}
          </p>
        ) : null}

        <form className="cover-finder-search" onSubmit={(e) => void onSearch(e)}>
          <label className="sr-only" htmlFor={inputId}>
            Search images
          </label>
          <input
            id={inputId}
            className="input"
            type="search"
            placeholder="Search landscape images…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={busy}
            maxLength={120}
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={busy || !query.trim()}
          >
            {busy ? "Searching…" : "Search"}
          </button>
        </form>

        {chips.length ? (
          <div className="cover-finder-chips" aria-label="Suggested searches">
            {chips.map((chip) => (
              <button
                key={chip}
                type="button"
                className="btn btn-sm cover-finder-chip"
                disabled={busy}
                onClick={() => {
                  setQuery(chip);
                  void runSearch(chip, 1, false);
                }}
              >
                {chip}
              </button>
            ))}
          </div>
        ) : null}

        {error ? (
          <div className="error-banner" role="alert">
            {error}
          </div>
        ) : null}

        <div
          className="cover-finder-grid"
          role="listbox"
          aria-label="Image results"
        >
          {photos.map((p) => (
            <button
              key={p.id}
              type="button"
              role="option"
              aria-selected={selected?.id === p.id}
              className={`cover-finder-card${selected?.id === p.id ? " is-selected" : ""}`}
              onClick={() => setSelected(p)}
            >
              <img
                src={p.thumbUrl}
                alt={p.alt || p.attribution}
                loading="lazy"
              />
              <figcaption>
                {p.attribution}
                {p.license ? ` · ${p.license}` : ""}
              </figcaption>
            </button>
          ))}
        </div>

        {hasMore ? (
          <div className="form-actions" style={{ justifyContent: "center" }}>
            <button
              type="button"
              className="btn btn-sm"
              disabled={loadingMore || busy}
              onClick={() => void onLoadMore()}
            >
              {loadingMore ? "Loading…" : "Load More"}
            </button>
          </div>
        ) : null}

        <div
          className="ai-assist-write-actions"
          style={{ justifyContent: "space-between" }}
        >
          <p className="muted" style={{ margin: 0, fontSize: "0.75rem" }}>
            {activeProvider
              ? `Results via ${activeProvider.replace(/\+/g, " · ")}. `
              : ""}
            {sources.length
              ? `(${photos.length} images)`
              : ""}
            {" "}
            Covers copy to private R2 after crop — not hotlinked.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!selected || fetching}
            onClick={() => void onUse()}
          >
            {fetching ? "Fetching…" : "Use this image"}
          </button>
        </div>
      </div>
    </div>
  );
}
