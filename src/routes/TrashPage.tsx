import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import {
  fetchTrash,
  permanentDeleteTrashItem,
  restoreTrashItem,
} from "../lib/api";
import type { TrashItemDTO } from "../lib/trash";
import { TRASH_RETENTION_DAYS } from "../lib/trash";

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

export default function TrashPage() {
  const [items, setItems] = useState<TrashItemDTO[] | null>(null);
  const [cleanup, setCleanup] = useState<string>("lazy-on-access");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const reload = useCallback(async () => {
    const data = await fetchTrash();
    setItems(data.items);
    setCleanup(data.cleanup);
  }, []);

  useEffect(() => {
    let cancelled = false;
    reload().catch((err: unknown) => {
      if (!cancelled) {
        setError(err instanceof Error ? err.message : "Failed to load trash");
      }
    });
    return () => {
      cancelled = true;
    };
  }, [reload]);

  async function onRestore(item: TrashItemDTO) {
    setBusy(true);
    setError(null);
    try {
      await restoreTrashItem({
        kind: item.kind,
        id: item.id,
        project_id: item.kind === "task" ? item.meta : null,
      });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Restore failed");
    } finally {
      setBusy(false);
    }
  }

  async function onPermanent(item: TrashItemDTO) {
    if (
      !window.confirm(
        `Permanently delete this ${item.kind}? This cannot be undone.`,
      )
    ) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await permanentDeleteTrashItem({
        kind: item.kind,
        id: item.id,
        project_id: item.kind === "task" ? item.meta : null,
      });
      await reload();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Delete failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="trash-page">
      <div className="page-header">
        <div>
          <h1>Trash</h1>
          <p className="page-subtitle">
            Soft-deleted notes, tasks, projects, and prompts. Archive is separate. Items
            keep metadata on restore. R2 media is not removed on soft-delete.
            Expired items are cleaned when Trash is opened ({TRASH_RETENTION_DAYS}
            -day retention · {cleanup}).
          </p>
        </div>
        <Link to="/settings" className="btn">
          Settings
        </Link>
      </div>

      {error ? <div className="error-banner">{error}</div> : null}
      {items === null && !error ? (
        <div className="loading">Loading trash…</div>
      ) : null}

      {items && items.length === 0 ? (
        <div className="empty-state glass-panel accent-neon-surface">
          <p>Trash is empty.</p>
        </div>
      ) : null}

      {items && items.length > 0 ? (
        <ul className="item-list trash-list">
          {items.map((item) => (
            <li
              key={`${item.kind}-${item.id}`}
              className="card item-card glass-panel accent-neon-surface"
            >
              <div className="item-card-head">
                <strong>{item.title}</strong>
                <span className="badge">{item.kind}</span>
              </div>
              <p className="muted" style={{ margin: "0.25rem 0 0.75rem" }}>
                Deleted {formatWhen(item.deleted_at)}
                {item.trash_expires_at
                  ? ` · expires ${formatWhen(item.trash_expires_at)}`
                  : null}
              </p>
              <div className="form-actions">
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={busy}
                  onClick={() => void onRestore(item)}
                >
                  Restore
                </button>
                <button
                  type="button"
                  className="btn"
                  disabled={busy}
                  onClick={() => void onPermanent(item)}
                >
                  Permanent Delete
                </button>
              </div>
            </li>
          ))}
        </ul>
      ) : null}
    </div>
  );
}
