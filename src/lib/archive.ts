/**
 * Soft-archive for development / acceptance probe projects.
 * Uses reserved category `__archive` — no schema migration; rows are never deleted.
 */

export const ARCHIVE_CATEGORY = "__archive";

/** Known CLOSED probe / acceptance artifacts (by exact name). */
export const KNOWN_ARCHIVE_PROJECT_NAMES = [
  "Phase2 Memory",
  "Phase15 Acceptance",
  "Phase6 Lifecycle Probe",
  "Phase7 V1 Smoke",
] as const;

/**
 * Secondary safety net for list endpoints / UI when category was not yet set.
 * Matches PhaseN / Phase N / *Acceptance / *Probe / *Smoke (case-insensitive).
 */
export const ARCHIVE_NAME_HEURISTIC =
  /^(Phase\d|Phase \d|.*Acceptance|.*Probe|.*Smoke)/i;

export type ArchiveableProject = {
  name: string;
  category?: string | null;
  id?: string;
};

export function isArchiveCategory(category: string | null | undefined): boolean {
  return (category ?? "") === ARCHIVE_CATEGORY;
}

export function matchesArchiveNameHeuristic(name: string): boolean {
  return ARCHIVE_NAME_HEURISTIC.test(name.trim());
}

export function isKnownArchiveName(name: string): boolean {
  const n = name.trim().toLowerCase();
  return KNOWN_ARCHIVE_PROJECT_NAMES.some((k) => k.toLowerCase() === n);
}

/**
 * True when a project should be hidden from normal Founder UI lists.
 * Primary: category === ARCHIVE_CATEGORY.
 * Fallback: known names or name heuristic (dev probes still visible until D1 category set).
 */
export function isArchivedProject(p: ArchiveableProject): boolean {
  if (isArchiveCategory(p.category)) return true;
  if (isKnownArchiveName(p.name)) return true;
  if (matchesArchiveNameHeuristic(p.name)) return true;
  return false;
}

export function filterOutArchived<T extends ArchiveableProject>(
  projects: T[],
  includeArchive = false,
): T[] {
  if (includeArchive) return projects;
  return projects.filter((p) => !isArchivedProject(p));
}

/**
 * SQL fragment (AND …) excluding archived projects on alias `p`.
 * Callers must also apply JS heuristic when reading rows that may lack category.
 */
export function sqlExcludeArchivedProjects(alias = "p"): string {
  // Category primary; name heuristic secondary (Phase*/Acceptance/Probe/Smoke).
  return `(IFNULL(${alias}.category, '') != '${ARCHIVE_CATEGORY}'
    AND ${alias}.name NOT GLOB 'Phase[0-9]*'
    AND ${alias}.name NOT GLOB 'Phase [0-9]*'
    AND LOWER(${alias}.name) NOT LIKE '%acceptance%'
    AND LOWER(${alias}.name) NOT LIKE '%probe%'
    AND LOWER(${alias}.name) NOT LIKE '%smoke%')`;
}

/** Parse `?includeArchive=1` / `true` / `yes`. */
export function parseIncludeArchive(
  raw: string | null | undefined,
): boolean {
  if (raw == null || raw === "") return false;
  const v = raw.trim().toLowerCase();
  return v === "1" || v === "true" || v === "yes";
}
