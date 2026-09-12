import { useEffect, useId, useState, type FormEvent } from "react";
import {
  fetchCoverFinderStatus,
  fetchCoverImageBlob,
  searchCoverPhotos,
  type CoverFinderPhoto,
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
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [configured, setConfigured] = useState<boolean | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery(initialQuery);
    setPhotos([]);
    setSelected(null);
    setError(null);
    let cancelled = false;
    void fetchCoverFinderStatus()
      .then((s) => {
        if (!cancelled) setConfigured(s.configured);
      })
      .catch(() => {
        if (!cancelled) setConfigured(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, initialQuery]);

  if (!open) return null;

  async function onSearch(e?: FormEvent) {
    e?.preventDefault();
    const q = query.trim();
    if (!q || busy) return;
    setBusy(true);
    setError(null);
    setSelected(null);
    try {
      const result = await searchCoverPhotos(q);
      setPhotos(result.photos);
      setConfigured(true);
      if (result.photos.length === 0) {
        setError("No photos found. Try another search.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Search failed";
      const code = (err as { code?: string }).code;
      if (code === "PROVIDER_NOT_CONFIGURED") {
        setConfigured(false);
      }
      setError(msg);
      setPhotos([]);
    } finally {
      setBusy(false);
    }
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
      setError(err instanceof Error ? err.message : "Could not fetch photo");
    } finally {
      setFetching(false);
    }
  }

  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={onClose}
    >
      <div
        className="modal card glass-panel cover-finder-modal accent-neon-surface"
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="ai-assist-header">
          <h2 id={titleId}>Search Photos</h2>
          <button type="button" className="btn btn-sm" onClick={onClose}>
            Close
          </button>
        </div>

        {configured === false ? (
          <div className="error-banner" role="status">
            Search Photos needs the <code>PEXELS_API_KEY</code> Worker secret.
            Set it in Cloudflare Dashboard → Workers → <code>founder-os</code> →
            Settings → Variables / Secrets, or run{" "}
            <code>npx wrangler secret put PEXELS_API_KEY</code>. Free Pexels API
            keys:{" "}
            <a
              href="https://www.pexels.com/api/"
              target="_blank"
              rel="noreferrer"
            >
              pexels.com/api
            </a>
            .
          </div>
        ) : null}

        <form className="cover-finder-search" onSubmit={(e) => void onSearch(e)}>
          <label className="sr-only" htmlFor={inputId}>
            Search photos
          </label>
          <input
            id={inputId}
            className="input"
            type="search"
            placeholder="Search landscape photos…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            disabled={busy || configured === false}
            maxLength={120}
          />
          <button
            type="submit"
            className="btn btn-primary btn-sm"
            disabled={busy || !query.trim() || configured === false}
          >
            {busy ? "Searching…" : "Search"}
          </button>
        </form>

        {error ? (
          <div className="error-banner" role="alert">
            {error}
          </div>
        ) : null}

        <div className="cover-finder-grid" role="listbox" aria-label="Photo results">
          {photos.map((p) => (
            <button
              key={p.id}
              type="button"
              role="option"
              aria-selected={selected?.id === p.id}
              className={`cover-finder-card${selected?.id === p.id ? " is-selected" : ""}`}
              onClick={() => setSelected(p)}
            >
              <img src={p.thumbUrl} alt={p.alt || p.attribution} loading="lazy" />
              <figcaption>{p.attribution}</figcaption>
            </button>
          ))}
        </div>

        <div className="ai-assist-write-actions" style={{ justifyContent: "space-between" }}>
          <p className="muted" style={{ margin: 0, fontSize: "0.75rem" }}>
            Photos via Pexels. Covers are copied to private R2 after crop — not
            hotlinked.
          </p>
          <button
            type="button"
            className="btn btn-primary btn-sm"
            disabled={!selected || fetching}
            onClick={() => void onUse()}
          >
            {fetching ? "Fetching…" : "Use this photo"}
          </button>
        </div>
      </div>
    </div>
  );
}
