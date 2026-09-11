import {
  FOUNDER_PROFILE_ID,
  type FounderProfileDTO,
  type UpdateFounderProfileParsed,
} from "../../src/lib/validation";
import { nowIso } from "./ids";

export type FounderProfileRow = {
  id: string;
  display_name: string;
  role_title: string;
  short_bio: string;
  avatar_object_key: string | null;
  background_object_key: string | null;
  background_main_focal: string | null;
  background_sidebar_focal: string | null;
  created_at: string;
  updated_at: string;
};

export function rowToFounderProfile(row: FounderProfileRow): FounderProfileDTO {
  return {
    id: FOUNDER_PROFILE_ID,
    display_name: row.display_name,
    role_title: row.role_title,
    short_bio: row.short_bio,
    avatar_object_key: row.avatar_object_key ?? null,
    background_object_key: row.background_object_key ?? null,
    background_main_focal: row.background_main_focal ?? null,
    background_sidebar_focal: row.background_sidebar_focal ?? null,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

const DEFAULT_PROFILE: FounderProfileDTO = {
  id: FOUNDER_PROFILE_ID,
  display_name: "Founder",
  role_title: "Founder",
  short_bio: "",
  avatar_object_key: null,
  background_object_key: null,
  background_main_focal: null,
  background_sidebar_focal: null,
  created_at: "2026-09-10T00:00:00.000Z",
  updated_at: "2026-09-10T00:00:00.000Z",
};

/** Ensure the canonical founder row exists (idempotent seed). */
export async function ensureFounderProfile(db: D1Database): Promise<void> {
  const existing = await db
    .prepare(`SELECT id FROM founder_profile WHERE id = ?`)
    .bind(FOUNDER_PROFILE_ID)
    .first<{ id: string }>();
  if (existing) return;

  const ts = nowIso();
  await db
    .prepare(
      `INSERT INTO founder_profile (id, display_name, role_title, short_bio, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      FOUNDER_PROFILE_ID,
      DEFAULT_PROFILE.display_name,
      DEFAULT_PROFILE.role_title,
      DEFAULT_PROFILE.short_bio,
      ts,
      ts,
    )
    .run();
}

export async function getFounderProfile(
  db: D1Database,
): Promise<FounderProfileDTO> {
  await ensureFounderProfile(db);
  const row = await db
    .prepare(`SELECT * FROM founder_profile WHERE id = ?`)
    .bind(FOUNDER_PROFILE_ID)
    .first<FounderProfileRow>();
  if (!row) return { ...DEFAULT_PROFILE, created_at: nowIso(), updated_at: nowIso() };
  return rowToFounderProfile(row);
}

export async function updateFounderProfile(
  db: D1Database,
  input: UpdateFounderProfileParsed,
): Promise<FounderProfileDTO> {
  await ensureFounderProfile(db);
  const ts = nowIso();
  await db
    .prepare(
      `UPDATE founder_profile
       SET display_name = ?, role_title = ?, short_bio = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(
      input.display_name,
      input.role_title,
      input.short_bio,
      ts,
      FOUNDER_PROFILE_ID,
    )
    .run();
  return getFounderProfile(db);
}

export async function updateBackgroundFocal(
  db: D1Database,
  input: {
    background_main_focal?: string | null;
    background_sidebar_focal?: string | null;
  },
): Promise<FounderProfileDTO> {
  await ensureFounderProfile(db);
  const existing = await getFounderProfile(db);
  const ts = nowIso();
  const main =
    input.background_main_focal !== undefined
      ? input.background_main_focal
      : existing.background_main_focal;
  const sidebar =
    input.background_sidebar_focal !== undefined
      ? input.background_sidebar_focal
      : existing.background_sidebar_focal;
  await db
    .prepare(
      `UPDATE founder_profile
       SET background_main_focal = ?, background_sidebar_focal = ?, updated_at = ?
       WHERE id = ?`,
    )
    .bind(main, sidebar, ts, FOUNDER_PROFILE_ID)
    .run();
  return getFounderProfile(db);
}
