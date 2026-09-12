/**
 * JARVIS client tools — nav + read helpers; writes stay Approve/Cancel gated.
 * No fake tools. Paths are allowlisted.
 */

import type { JarvisPageContext } from "./jarvis";

export type JarvisNavAction = {
  type: "navigate";
  path: string;
  label: string;
};

export type JarvisWriteProposal =
  | { type: "add_tasks"; titles: string[] }
  | { type: "save_note"; body: string; title?: string };

const NAV_ALLOWLIST: RegExp[] = [
  /^\/$/,
  /^\/projects\/?$/,
  /^\/projects\/new\/?$/,
  /^\/projects\/[^/]+\/?$/,
  /^\/notes\/?$/,
  /^\/tasks\/?$/,
  /^\/search\/?$/,
  /^\/appearance\/?$/,
  /^\/settings\/?$/,
  /^\/profile\/?$/,
  /^\/trash\/?$/,
  /^\/jarvis\/?$/,
  /^\/resume\/?$/,
];

export function isAllowedJarvisPath(path: string): boolean {
  const p = path.trim();
  if (!p.startsWith("/") || p.includes("://") || p.includes("//")) return false;
  if (p.length > 200) return false;
  return NAV_ALLOWLIST.some((re) => re.test(p.split("?")[0] ?? p));
}

export function normalizeJarvisNavPath(path: string): string | null {
  const raw = path.trim();
  if (!isAllowedJarvisPath(raw)) return null;
  const [pathname, qs] = raw.split("?");
  const clean = (pathname ?? "/").replace(/\/+$/, "") || "/";
  return qs ? `${clean}?${qs}` : clean;
}

/** Parse ```json {"actions":[...]} ``` blocks from model text. */
export function parseJarvisActions(text: string): JarvisNavAction[] {
  const actions: JarvisNavAction[] = [];
  const seen = new Set<string>();

  const fence = text.match(/```(?:json)?\s*([\s\S]*?)```/gi) ?? [];
  const candidates: string[] = [...fence.map((f) => f.replace(/```(?:json)?\s*/i, "").replace(/```$/, "").trim())];
  const brace = text.match(/\{[\s\S]*"actions"[\s\S]*\}/);
  if (brace?.[0]) candidates.push(brace[0]);

  for (const candidate of candidates) {
    try {
      const parsed: unknown = JSON.parse(candidate);
      if (!parsed || typeof parsed !== "object") continue;
      const list = (parsed as { actions?: unknown }).actions;
      if (!Array.isArray(list)) continue;
      for (const item of list) {
        if (!item || typeof item !== "object") continue;
        const type = (item as { type?: unknown }).type;
        if (type !== "navigate") continue;
        const pathRaw = (item as { path?: unknown }).path;
        const labelRaw = (item as { label?: unknown }).label;
        if (typeof pathRaw !== "string") continue;
        const path = normalizeJarvisNavPath(pathRaw);
        if (!path) continue;
        if (seen.has(path)) continue;
        seen.add(path);
        const label =
          typeof labelRaw === "string" && labelRaw.trim()
            ? labelRaw.trim().slice(0, 80)
            : defaultNavLabel(path);
        actions.push({ type: "navigate", path, label });
      }
    } catch {
      /* try next */
    }
  }
  return actions.slice(0, 6);
}

function defaultNavLabel(path: string): string {
  if (path === "/") return "Open Home";
  if (path.startsWith("/projects/") && path !== "/projects" && path !== "/projects/new")
    return "Open project";
  if (path.startsWith("/projects")) return "Open Projects";
  if (path.startsWith("/notes")) return "Open Notes";
  if (path.startsWith("/appearance")) return "Open Appearance";
  if (path.startsWith("/settings")) return "Open Settings";
  if (path.startsWith("/tasks")) return "Open Tasks";
  if (path.startsWith("/search")) return "Open Search";
  if (path.startsWith("/jarvis")) return "Open JARVIS";
  if (path.startsWith("/trash")) return "Open Trash";
  return `Open ${path}`;
}

export const JARVIS_QUICK_NAV: { label: string; path: string }[] = [
  { label: "Home", path: "/" },
  { label: "Projects", path: "/projects" },
  { label: "Notes", path: "/notes" },
  { label: "Appearance", path: "/appearance" },
];

export function jarvisQuickAsks(ctx: JarvisPageContext): { label: string; message: string; mode: "ask" | "summary" | "next" }[] {
  const out: { label: string; message: string; mode: "ask" | "summary" | "next" }[] = [
    { label: "What next?", message: "What should I do next?", mode: "next" },
    { label: "Page summary", message: "Summarize my current page context and what matters now.", mode: "summary" },
    { label: "Active projects", message: "List my active projects and their next actions briefly.", mode: "ask" },
    { label: "Open tasks", message: "What open tasks need attention?", mode: "ask" },
  ];
  if (ctx.projectId) {
    out.unshift({
      label: "Project next step",
      message: `What is the best next step for ${ctx.projectName ?? "this project"}?`,
      mode: "next",
    });
  }
  return out;
}
