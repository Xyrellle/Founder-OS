import { useEffect, useState, type FormEvent } from "react";
import {
  LINK_KIND_LABELS,
  LINK_KINDS,
  type LinkKind,
} from "../lib/constants";
import {
  createLink,
  deleteLink,
  fetchLinks,
  updateLink,
} from "../lib/api";
import type { ProjectLinkDTO } from "../lib/validation";
import { isHttpUrl } from "../lib/domain";
import {
  detectLinkKindFromUrl,
  linkServiceGlyph,
} from "../lib/linkIcons";
import Badge from "./Badge";

type LinksPanelProps = {
  projectId: string;
};

export default function LinksPanel({ projectId }: LinksPanelProps) {
  const [links, setLinks] = useState<ProjectLinkDTO[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<LinkKind>("OTHER");
  const [label, setLabel] = useState("");
  const [url, setUrl] = useState("");
  const [editingId, setEditingId] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLinks(await fetchLinks(projectId));
  }

  useEffect(() => {
    let cancelled = false;
    fetchLinks(projectId)
      .then((data) => {
        if (!cancelled) setLinks(data);
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load");
        }
      });
    return () => {
      cancelled = true;
    };
  }, [projectId]);

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const trimmed = url.trim();
    if (!isHttpUrl(trimmed)) {
      setError("URL must be http or https (javascript:/data: rejected)");
      return;
    }
    const lower = trimmed.toLowerCase();
    if (lower.startsWith("javascript:") || lower.startsWith("data:")) {
      setError("URL scheme not allowed");
      return;
    }
    const detected = detectLinkKindFromUrl(trimmed);
    const nextKind = detected ?? kind;
    setSaving(true);
    try {
      if (editingId) {
        await updateLink(projectId, editingId, {
          kind: nextKind,
          label,
          url: trimmed,
        });
      } else {
        await createLink(projectId, {
          kind: nextKind,
          label,
          url: trimmed,
        });
      }
      setKind("OTHER");
      setLabel("");
      setUrl("");
      setEditingId(null);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Save failed");
    } finally {
      setSaving(false);
    }
  }

  async function handleDelete(id: string) {
    setError(null);
    try {
      await deleteLink(projectId, id);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    }
  }

  function startEdit(link: ProjectLinkDTO) {
    setEditingId(link.id);
    setKind(link.kind);
    setLabel(link.label ?? "");
    setUrl(link.url);
  }

  return (
    <div className="panel-stack">
      {error ? <div className="error-banner">{error}</div> : null}
      <form className="card form-grid resources-panel" onSubmit={handleSubmit}>
        <h3>{editingId ? "Edit resource" : "Add resource"}</h3>
        <div className="form-row two-col">
          <div className="form-row">
            <label htmlFor="link-kind">Kind</label>
            <select
              id="link-kind"
              value={kind}
              onChange={(e) => setKind(e.target.value as LinkKind)}
            >
              {LINK_KINDS.map((k) => (
                <option key={k} value={k}>
                  {LINK_KIND_LABELS[k]}
                </option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <label htmlFor="link-label">Label (optional)</label>
            <input
              id="link-label"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>
        </div>
        <div className="form-row">
          <label htmlFor="link-url">URL (http/https)</label>
          <input
            id="link-url"
            type="url"
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            required
          />
        </div>
        <div className="form-actions">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? "Saving…" : editingId ? "Save link" : "Add link"}
          </button>
          {editingId ? (
            <button
              type="button"
              className="btn"
              onClick={() => {
                setEditingId(null);
                setKind("OTHER");
                setLabel("");
                setUrl("");
              }}
            >
              Cancel edit
            </button>
          ) : null}
        </div>
      </form>

      {links === null ? (
        <div className="loading">Loading links…</div>
      ) : links.length === 0 ? (
        <div className="empty-state">No resources yet.</div>
      ) : (
        <ul className="item-list">
          {links.map((link) => (
            <li key={link.id} className="card item-card item-card-compact">
              <div className="item-card-head">
                <strong>
                  <span className="resource-glyph" aria-hidden="true">
                    {linkServiceGlyph(link.kind)}
                  </span>{" "}
                  {link.label || LINK_KIND_LABELS[link.kind]}
                </strong>
                <Badge>{LINK_KIND_LABELS[link.kind]}</Badge>
              </div>
              <a
                href={link.url}
                target="_blank"
                rel="noopener noreferrer"
                className="link-url"
              >
                {link.url}
              </a>
              <div className="form-actions">
                <button
                  type="button"
                  className="btn"
                  onClick={() => startEdit(link)}
                >
                  Edit
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => handleDelete(link.id)}
                >
                  Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
