/** Home dashboard widget show/hide + reorder (localStorage). */

export const HOME_WIDGETS_STORAGE_KEY = "founder-os-home-widgets-v1";

export const HOME_WIDGET_IDS = [
  "pinnedProjects",
  "activeProjects",
  "whatToDoNext",
  "resumeLater",
  "recentUpdates",
  "recentNotes",
] as const;

export type HomeWidgetId = (typeof HOME_WIDGET_IDS)[number];

export type HomeWidgetConfig = {
  id: HomeWidgetId;
  visible: boolean;
};

export const HOME_WIDGET_LABELS: Record<HomeWidgetId, string> = {
  pinnedProjects: "Pinned Projects",
  activeProjects: "Active Projects",
  whatToDoNext: "What to Do Next",
  resumeLater: "Resume Later",
  recentUpdates: "Recent Updates",
  recentNotes: "Recent Notes",
};

export const DEFAULT_HOME_WIDGETS: HomeWidgetConfig[] = HOME_WIDGET_IDS.map(
  (id) => ({ id, visible: true }),
);

export function parseHomeWidgets(
  raw: string | null | undefined,
): HomeWidgetConfig[] {
  if (!raw) return DEFAULT_HOME_WIDGETS.map((w) => ({ ...w }));
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return DEFAULT_HOME_WIDGETS.map((w) => ({ ...w }));
    const seen = new Set<string>();
    const out: HomeWidgetConfig[] = [];
    for (const item of parsed) {
      if (!item || typeof item !== "object") continue;
      const id = (item as { id?: unknown }).id;
      const visible = (item as { visible?: unknown }).visible;
      if (typeof id !== "string" || !(HOME_WIDGET_IDS as readonly string[]).includes(id)) {
        continue;
      }
      if (seen.has(id)) continue;
      seen.add(id);
      out.push({ id: id as HomeWidgetId, visible: visible !== false });
    }
    for (const id of HOME_WIDGET_IDS) {
      if (!seen.has(id)) out.push({ id, visible: true });
    }
    return out;
  } catch {
    return DEFAULT_HOME_WIDGETS.map((w) => ({ ...w }));
  }
}

export function readHomeWidgets(): HomeWidgetConfig[] {
  try {
    return parseHomeWidgets(localStorage.getItem(HOME_WIDGETS_STORAGE_KEY));
  } catch {
    return DEFAULT_HOME_WIDGETS.map((w) => ({ ...w }));
  }
}

export function persistHomeWidgets(widgets: HomeWidgetConfig[]): void {
  try {
    localStorage.setItem(HOME_WIDGETS_STORAGE_KEY, JSON.stringify(widgets));
  } catch {
    /* ignore */
  }
}

export function moveHomeWidget(
  widgets: HomeWidgetConfig[],
  id: HomeWidgetId,
  dir: -1 | 1,
): HomeWidgetConfig[] {
  const idx = widgets.findIndex((w) => w.id === id);
  if (idx < 0) return widgets;
  const next = idx + dir;
  if (next < 0 || next >= widgets.length) return widgets;
  const copy = [...widgets];
  const a = copy[idx]!;
  const b = copy[next]!;
  copy[idx] = b;
  copy[next] = a;
  return copy;
}
