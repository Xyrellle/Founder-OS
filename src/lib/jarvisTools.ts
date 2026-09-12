/**
 * JARVIS client tools — nav + action helpers; mutations via Action Engine results.
 * No fake tools. Paths and action types are allowlisted.
 */

import type { JarvisPageContext } from "./jarvis";
import {
  isAllowedJarvisPath,
  normalizeJarvisNavPath,
  parseJarvisActionPipeline,
  type JarvisAction,
  type JarvisNavigateAction,
} from "./jarvisActions";

export type JarvisNavAction = JarvisNavigateAction;

export type JarvisWriteProposal =
  | { type: "add_tasks"; titles: string[] }
  | { type: "save_note"; body: string; title?: string };

export { isAllowedJarvisPath, normalizeJarvisNavPath };

/** @deprecated Prefer parseJarvisActionPipeline — kept for nav-only callers/tests. */
export function parseJarvisActions(text: string): JarvisNavAction[] {
  return parseJarvisActionPipeline(text).filter(
    (a): a is JarvisNavAction => a.type === "navigate",
  );
}

export function parseAllJarvisActions(text: string): JarvisAction[] {
  return parseJarvisActionPipeline(text);
}

export const JARVIS_QUICK_NAV: { label: string; path: string }[] = [
  { label: "Home", path: "/" },
  { label: "Projects", path: "/projects" },
  { label: "Notes", path: "/notes" },
  { label: "Appearance", path: "/appearance" },
];

export function jarvisQuickAsks(ctx: JarvisPageContext): {
  label: string;
  message: string;
  mode: "ask" | "summary" | "next";
}[] {
  const out: {
    label: string;
    message: string;
    mode: "ask" | "summary" | "next";
  }[] = [
    { label: "What next?", message: "What should I do next?", mode: "next" },
    {
      label: "Page summary",
      message: "Summarize my current page context and what matters now.",
      mode: "summary",
    },
    {
      label: "Active projects",
      message: "List my active projects and their next actions briefly.",
      mode: "ask",
    },
    {
      label: "Open tasks",
      message: "What open tasks need attention?",
      mode: "ask",
    },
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
