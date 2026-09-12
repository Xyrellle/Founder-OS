import { useEffect, useId, useState, type FormEvent } from "react";
import {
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
  const [fetching, setFetching] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [status, setStatus] = useState<CoverFinderStatus | null>(null);
  const [activeProvider, setActiveProvider] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    setQuery(initialQuery);
    setPhotos([]);
    setSelected(null);
    setError(null);
    setActiveProvider(null);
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

  const providerHint =
    status?.providers
      ?.filter((p) => p.available)
      .map((p) => p.label)
      .join(" · ") || status?.provider;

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
      setActiveProvider(result.provider);
      if (result.photos.length === 0) {
        setError("No images found. Try another search.");
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Search failed";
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
            Search Images could not reach a provider. Optional secrets:{" "}
            <code>PEXELS_API_KEY</code>, or{" "}
            <code>GOOGLE_CSE_API_KEY</code> + <code>GOOGLE_CSE_CX</code>.
            Wikimedia Commons is built-in (no key).
          </div>
        ) : null}

        {status?.providers ? (
          <p className="muted" style={{ marginTop: 0, fontSize: "0.75rem" }}>
            Providers:{" "}
            {status.providers.map((p) => (
              <span key={p.id} style={{ marginRight: "0.5rem" }}>
                {p.label}
                {p.available ? " ✓" : p.needsSecret ? ` (needs ${p.needsSecret})` : " —"}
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

        <div
          className="ai-assist-write-actions"
          style={{ justifyContent: "space-between" }}
        >
          <p className="muted" style={{ margin: 0, fontSize: "0.75rem" }}>
            {activeProvider
              ? `Results via ${activeProvider}. `
              : providerHint
                ? `Ready: ${providerHint}. `
                : ""}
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
