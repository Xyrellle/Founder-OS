/**
 * JARVIS — page context + action helpers (client-only).
 * Reuses /api/ai/assist; no second AI backend.
 */

export type JarvisArea =
  | "home"
  | "projects"
  | "project"
  | "notes"
  | "tasks"
  | "search"
  | "profile"
  | "appearance"
  | "settings"
  | "trash"
  | "prompt-lab"
  | "jarvis"
  | "other";

export type JarvisPageContext = {
  route: string;
  area: JarvisArea;
  projectId: string | null;
  projectName: string | null;
  /** Visible section/tab when known (e.g. Overview / Tasks). */
  section: string | null;
};

/** Map pathname → coarse area for assist context. */
export function jarvisAreaFromPathname(pathname: string): JarvisArea {
  if (pathname === "/") return "home";
  if (pathname === "/jarvis" || pathname.startsWith("/jarvis/")) return "jarvis";
  if (pathname === "/projects" || pathname === "/projects/new") return "projects";
  if (/^\/projects\/[^/]+\/?$/.test(pathname)) return "project";
  if (pathname.startsWith("/notes")) return "notes";
  if (pathname.startsWith("/tasks")) return "tasks";
  if (pathname.startsWith("/search")) return "search";
  if (pathname.startsWith("/profile")) return "profile";
  if (pathname.startsWith("/appearance")) return "appearance";
  if (pathname.startsWith("/settings")) return "settings";
  if (pathname.startsWith("/trash")) return "trash";
  if (pathname.startsWith("/prompt-lab")) return "prompt-lab";
  return "other";
}

export function buildJarvisPageContext(input: {
  pathname: string;
  projectId?: string | null;
  projectName?: string | null;
  section?: string | null;
  search?: string;
}): JarvisPageContext {
  const route = input.pathname || "/";
  const area = jarvisAreaFromPathname(route);
  const projectId =
    area === "project" ? (input.projectId ?? null) : input.projectId ?? null;

  let section = input.section?.trim() || null;
  if (!section && input.search) {
    try {
      const tab = new URLSearchParams(
        input.search.startsWith("?") ? input.search.slice(1) : input.search,
      ).get("tab");
      if (tab && tab.trim()) section = tab.trim();
    } catch {
      /* ignore */
    }
  }

  return {
    route,
    area,
    projectId: projectId && projectId !== "new" ? projectId : null,
    projectName: input.projectName?.trim() || null,
    section,
  };
}

/** Compact one-liner for UI + optional ask framing (keep payload small). */
export function formatJarvisContextLine(ctx: JarvisPageContext): string {
  const bits = [`area:${ctx.area}`, `route:${ctx.route}`];
  if (ctx.section) bits.push(`section:${ctx.section}`);
  if (ctx.projectId) bits.push(`projectId:${ctx.projectId}`);
  if (ctx.projectName) bits.push(`name:${ctx.projectName}`);
  return bits.join(" · ");
}

/** Serialize for /api/ai/assist body (bounded). */
export function serializeJarvisPageContext(
  ctx: JarvisPageContext | null | undefined,
): Record<string, string | null> | undefined {
  if (!ctx) return undefined;
  return {
    route: ctx.route.slice(0, 200),
    area: ctx.area,
    projectId: ctx.projectId ? ctx.projectId.slice(0, 80) : null,
    projectName: ctx.projectName ? ctx.projectName.slice(0, 120) : null,
    section: ctx.section ? ctx.section.slice(0, 80) : null,
  };
}
