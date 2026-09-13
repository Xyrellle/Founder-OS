/** Soft-delete / trash helpers — Archive ≠ Trash. */

export const TRASH_RETENTION_DAYS = 30;

export type TrashEntityKind = "note" | "task" | "project" | "prompt";

export type TrashItemDTO = {
  id: string;
  kind: TrashEntityKind;
  title: string;
  deleted_at: string;
  trash_expires_at: string | null;
  meta?: string | null;
};

/** ISO timestamp + N days (UTC). */
export function addDaysIso(iso: string, days: number): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString();
}

export function trashExpiresFromDeletedAt(deletedAt: string): string {
  return addDaysIso(deletedAt, TRASH_RETENTION_DAYS);
}

/** True when trash_expires_at (or deleted_at+30d) is in the past. */
export function isTrashExpired(
  deletedAt: string,
  trashExpiresAt: string | null | undefined,
  now = new Date(),
): boolean {
  const exp = trashExpiresAt || trashExpiresFromDeletedAt(deletedAt);
  const t = Date.parse(exp);
  if (Number.isNaN(t)) return false;
  return t <= now.getTime();
}
