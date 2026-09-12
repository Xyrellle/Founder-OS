/**
 * JARVIS v0.1 — page context helpers (client-only).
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
  | "other";

export type JarvisPageContext = {
  route: string;
  area: JarvisArea;
  projectId: string | null;
  projectName: string | null;
};

/** Map pathname → coarse area for minimal assist context. */
export function jarvisAreaFromPathname(pathname: string): JarvisArea {
  if (pathname === "/") return "home";
  if (pathname === "/projects" || pathname === "/projects/new") return "projects";
  if (/^\/projects\/[^/]+\/?$/.test(pathname)) return "project";
  if (pathname.startsWith("/notes")) return "notes";
  if (pathname.startsWith("/tasks")) return "tasks";
  if (pathname.startsWith("/search")) return "search";
  if (pathname.startsWith("/profile")) return "profile";
  if (pathname.startsWith("/appearance")) return "appearance";
  if (pathname.startsWith("/settings")) return "settings";
  if (pathname.startsWith("/trash")) return "trash";
  return "other";
}

export function buildJarvisPageContext(input: {
  pathname: string;
  projectId?: string | null;
  projectName?: string | null;
}): JarvisPageContext {
  const route = input.pathname || "/";
  const area = jarvisAreaFromPathname(route);
  const projectId =
    area === "project" ? (input.projectId ?? null) : input.projectId ?? null;
  return {
    route,
    area,
    projectId: projectId && projectId !== "new" ? projectId : null,
    projectName: input.projectName?.trim() || null,
  };
}

/** Compact one-liner for UI + optional ask framing (keep payload small). */
export function formatJarvisContextLine(ctx: JarvisPageContext): string {
  const bits = [`area:${ctx.area}`, `route:${ctx.route}`];
  if (ctx.projectId) bits.push(`projectId:${ctx.projectId}`);
  if (ctx.projectName) bits.push(`name:${ctx.projectName}`);
  return bits.join(" · ");
}
