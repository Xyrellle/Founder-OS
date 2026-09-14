/**
 * Deterministic D1-backed fallback — never faked as an LLM reply.
 * Always useful when project / index data loaded.
 */

import type {
  AiAssistMode,
  AiAssistScope,
  AssistHistoryTurn,
} from "../../src/lib/ai";
import type { GlobalIndexProject, LocalProjectBundle } from "./types";

export type LocalFallbackInput = {
  scope: AiAssistScope;
  mode: AiAssistMode;
  message?: string;
  history?: AssistHistoryTurn[];
  project?: LocalProjectBundle | null;
  globalProjects?: GlobalIndexProject[];
};

/** Build a calm, operational answer from canonical Founder OS data only. */
export function buildLocalFallbackText(input: LocalFallbackInput): string {
  if (input.mode === "prompt_generate") {
    return localPromptGenerate(input);
  }
  if (input.mode === "prompt_enhance") {
    return buildPromptEnhanceFallback(input.message ?? "");
  }

  const follow = tryConversationalFollowUp(input);
  if (follow) return follow;

  if (input.scope === "global" && !input.project) {
    return buildGlobalFallback(input);
  }
  if (input.project) {
    return buildProjectFallback(input);
  }
  return [
    "I don't have project data loaded yet.",
    "",
    "Open a project or retry once your library has loaded.",
  ].join("\n");
}

/** Offline enhancer: light structure only — preserve intent, no invented requirements. */
function buildPromptEnhanceFallback(message: string): string {
  const originalMatch = message.match(
    /ORIGINAL PROMPT:\s*([\s\S]*?)(?:\n\nOPTIONAL CONTEXT:|\s*$)/i,
  );
  const original = (originalMatch?.[1] ?? message).trim();
  if (!original) {
    return "Provide a prompt to enhance.";
  }
  const lines = [
    original,
    "",
    "---",
    "Assumptions (optional): Live AI providers were unavailable; this is a structured local pass that preserves your wording. Re-run Enhance when a free provider is available for a fuller rewrite.",
  ];
  return lines.join("\n");
}

function localPromptGenerate(input: {
  message?: string;
}): string {
  const msg = input.message?.trim() ?? "";
  const goalMatch = msg.match(/GOAL:\s*([\s\S]*?)(?:\n\nOPTIONAL CONTEXT:|$)/i);
  const goal = (goalMatch?.[1] ?? msg).trim() || "Achieve the stated goal";
  return (
    `You are an expert assistant.\n\n` +
    `Goal: ${goal.slice(0, 800)}\n\n` +
    `Instructions:\n` +
    `- Be clear, structured, and actionable.\n` +
    `- Ask for missing details via {{placeholders}} when needed.\n` +
    `- Do not invent credentials or private project facts.\n` +
    `\nDeliver the best response you can.`
  );
}

function lastAssistant(history?: AssistHistoryTurn[]): string {
  if (!history?.length) return "";
  for (let i = history.length - 1; i >= 0; i -= 1) {
    const t = history[i];
    if (t?.role === "assistant" && t.content.trim()) return t.content.trim();
  }
  return "";
}

function tryConversationalFollowUp(input: LocalFallbackInput): string | null {
  const q = (input.message ?? "").trim();
  const ql = q.toLowerCase();
  if (!q) return null;

  // Greetings / casual openers
  if (/^(hi|hello|hey|yo|sup|good (morning|afternoon|evening))\b/i.test(q) && q.length < 40) {
    if (input.project) {
      const p = input.project.project;
      return `Hi — I'm here with **${clip(p.name, 80)}**. Ask anything, or try What next.`;
    }
    return "Hi — I can help triage your Founder OS projects. Ask anything, or try a quick action.";
  }

  const prior = lastAssistant(input.history);
  if (!prior) return null;

  if (/^(why\??|why that\??|why this\??)$/i.test(ql) || /^why\b.{0,24}\?$/i.test(ql)) {
    const because = prior.match(/\*\*Because:\*\*\s*(.+)/i)?.[1]
      || prior.match(/Because:\s*(.+)/i)?.[1];
    const doNext = prior.match(/\*\*Do next:\*\*\s*(.+)/i)?.[1]
      || prior.match(/Do next:\s*(.+)/i)?.[1];
    const lines: string[] = [];
    if (doNext) lines.push(`I suggested: ${clip(doNext, 220)}`);
    if (because) {
      lines.push(`Why: ${clip(because, 280)}`);
    } else {
      lines.push("Why: that was the best grounded next step from your saved data in the prior turn.");
    }
    if (input.project?.project.blocker?.trim()) {
      lines.push(`Watch the blocker: ${clip(input.project.project.blocker, 180)}`);
    }
    lines.push("");
    lines.push('Say "continue" if you want the next follow-up after that.');
    return lines.join("\n");
  }

  if (/^(ok(ay)?[,.]?\s*)?(continue|go on|more|keep going|and then)\.?$/i.test(ql)) {
    if (input.project) {
      const open = input.project.openTasks.slice(0, 3);
      const lines = ["Continuing from the last suggestion:"];
      lines.push("");
      lines.push(clip(prior.split("\n").find((l) => l.trim()) || prior, 220));
      if (open.length) {
        lines.push("");
        lines.push("Nearby open tasks:");
        for (const t of open) lines.push(`- ${clip(t.title, 140)}`);
      }
      return lines.join("\n");
    }
    return `Continuing:\n\n${clip(prior, 500)}`;
  }

  return null;
}

function buildProjectFallback(input: LocalFallbackInput): string {
  const bundle = input.project!;
  const intent = classifyProjectIntent(input.mode, input.message);

  switch (intent) {
    case "summary":
      return projectSummary(bundle);
    case "next":
      return projectNext(bundle);
    case "tasks":
      return projectTasks(bundle);
    case "draft":
      return projectDraft(bundle);
    case "freeform":
    default:
      return projectFreeform(bundle, input.message);
  }
}

function buildGlobalFallback(input: LocalFallbackInput): string {
  const projects = input.globalProjects ?? [];
  const intent = classifyGlobalIntent(input.mode, input.message);

  if (projects.length === 0) {
    return [
      "**Status:** No active projects in your library yet.",
      "",
      "**Next:** Create a project, then ask again — Founder OS will use your real data.",
    ].join("\n");
  }

  switch (intent) {
    case "attention":
      return globalAttention(projects);
    case "paused":
      return globalPaused(projects);
    case "summary":
      return globalSummary(projects);
    case "next":
    case "next_steps":
    default:
      return globalNext(projects, intent === "next_steps");
  }
}

type ProjectIntent = "summary" | "next" | "tasks" | "draft" | "freeform";
type GlobalIntent =
  | "next"
  | "summary"
  | "attention"
  | "paused"
  | "next_steps";

function classifyProjectIntent(
  mode: AiAssistMode,
  message?: string,
): ProjectIntent {
  if (mode === "summary") return "summary";
  if (mode === "next") return "next";
  if (mode === "tasks") return "tasks";
  if (mode === "update") return "draft";
  const q = (message ?? "").toLowerCase();
  if (/\b(summar|status|overview|where.*(am|we)|state)\b/.test(q))
    return "summary";
  if (/\b(next|what now|priorit|should i)\b/.test(q)) return "next";
  if (/\b(task|todo|checklist|break down)\b/.test(q)) return "tasks";
  if (/\b(draft|update|status note|write)\b/.test(q)) return "draft";
  return "freeform";
}

function classifyGlobalIntent(
  mode: AiAssistMode,
  message?: string,
): GlobalIntent {
  const q = (message ?? "").toLowerCase();
  if (
    mode === "ask" &&
    /\b(attention|needs attention|urgent|flagged)\b/.test(q)
  ) {
    return "attention";
  }
  if (mode === "ask" && /\bpaused?\b/.test(q)) return "paused";
  if (mode === "summary" || /\b(summar|overview|across)\b/.test(q))
    return "summary";
  if (/\b(next steps?|each project|per project)\b/.test(q)) return "next_steps";
  if (mode === "next" || /\b(what.*next|work on|priorit)\b/.test(q))
    return "next";
  return "next";
}

function projectSummary(bundle: LocalProjectBundle): string {
  const p = bundle.project;
  const lines: string[] = [];
  lines.push(`**Status:** ${p.name} · ${p.lifecycle_state} · ${p.priority}`);
  if (p.needs_attention) lines.push("- Flagged for attention");
  lines.push("");
  lines.push(`**Current state:** ${clip(p.current_state, 400) || "(empty)"}`);
  lines.push(`**Blocker:** ${clip(p.blocker, 300) || "(none recorded)"}`);
  lines.push(`**Next action:** ${clip(p.next_action, 300) || "(none recorded)"}`);
  lines.push("");
  lines.push(
    `**Open tasks:** ${bundle.openTasks.length}${
      bundle.openTasks[0]
        ? ` — first: ${clip(bundle.openTasks[0].title, 120)}`
        : ""
    }`,
  );
  if (bundle.latestCheckpoint) {
    lines.push(
      `**Last checkpoint:** ${clip(bundle.latestCheckpoint.summary, 200)}`,
    );
  }
  lines.push("");
  lines.push(
    `**Primary next:** ${
      clip(p.next_action, 200) ||
      (bundle.openTasks[0]
        ? clip(bundle.openTasks[0].title, 200)
        : "Set a next action on the project")
    }`,
  );
  return lines.join("\n");
}

function projectNext(bundle: LocalProjectBundle): string {
  const p = bundle.project;
  const primary =
    clip(p.next_action, 240) ||
    (bundle.openTasks[0] ? clip(bundle.openTasks[0].title, 240) : "");
  const lines: string[] = [];
  lines.push(`**Status:** ${p.lifecycle_state}${p.needs_attention ? " · needs attention" : ""}`);
  lines.push("");
  if (primary) {
    lines.push(`**Do next:** ${primary}`);
    if (p.blocker?.trim()) {
      lines.push(`**Because:** recorded next action; watch blocker — ${clip(p.blocker, 180)}`);
    } else {
      lines.push("**Because:** this is the project’s recorded next action / top open task.");
    }
  } else {
    lines.push("**Do next:** Define a concrete next action on this project.");
    lines.push("**Because:** no next action or open tasks are recorded yet.");
  }
  const follow = bundle.openTasks.slice(primary && p.next_action?.trim() ? 0 : 1, 3);
  if (follow.length > 0) {
    lines.push("");
    lines.push("**Follow-ups:**");
    for (const t of follow) lines.push(`- ${clip(t.title, 160)}`);
  }
  return lines.join("\n");
}

function projectTasks(bundle: LocalProjectBundle): string {
  const p = bundle.project;
  const lines: string[] = [];
  lines.push("**Status:** Cautious task ideas from your saved project data (not model output).");
  lines.push("");
  const suggestions: string[] = [];

  if (p.next_action?.trim()) {
    suggestions.push(clip(p.next_action, 120));
  }
  for (const t of bundle.openTasks.slice(0, 5)) {
    suggestions.push(clip(t.title, 120));
  }
  // Cautious: only suggest reviewing notes / blockers that exist
  if (p.blocker?.trim()) {
    suggestions.push(`Resolve blocker: ${clip(p.blocker, 100)}`);
  }
  for (const n of bundle.notes.slice(0, 3)) {
    const title = n.title?.trim();
    if (title) suggestions.push(`Follow up on note: ${clip(title, 100)}`);
  }
  if (bundle.latestCheckpoint?.exact_next_action?.trim()) {
    suggestions.push(clip(bundle.latestCheckpoint.exact_next_action, 120));
  }

  const unique = dedupeTitles(suggestions).slice(0, 7);
  if (unique.length === 0) {
    lines.push("No grounded task suggestions yet — add a next action or notes first.");
  } else {
    lines.push("**Suggested open tasks (approve to add):**");
    for (const t of unique) lines.push(`- ${t}`);
    lines.push("");
    lines.push("```json");
    lines.push(
      JSON.stringify({
        tasks: unique.map((title) => ({ title })),
      }),
    );
    lines.push("```");
  }
  return lines.join("\n");
}

function projectDraft(bundle: LocalProjectBundle): string {
  const p = bundle.project;
  const lines: string[] = [];
  lines.push(`Status update — ${p.name}`);
  lines.push("");
  lines.push(
    `Currently ${p.lifecycle_state.toLowerCase()}. ${clip(p.current_state, 280) || "State not filled in."}`,
  );
  if (p.blocker?.trim()) {
    lines.push(`Blocker: ${clip(p.blocker, 200)}`);
  }
  lines.push(
    `Next: ${clip(p.next_action, 200) || "Define the next action."}`,
  );
  if (bundle.openTasks.length > 0) {
    lines.push(
      `Open tasks (${bundle.openTasks.length}): ${bundle.openTasks
        .slice(0, 3)
        .map((t) => clip(t.title, 80))
        .join("; ")}`,
    );
  }
  if (bundle.updates[0]) {
    lines.push(`Latest activity: ${clip(bundle.updates[0].summary, 160)}`);
  }
  return lines.join("\n");
}

function projectFreeform(bundle: LocalProjectBundle, message?: string): string {
  const p = bundle.project;
  const q = (message ?? "").toLowerCase();
  const lines: string[] = [];
  if (/\bblock/.test(q)) {
    lines.push(
      `For **${clip(p.name, 80)}**, blocker is: ${clip(p.blocker, 400) || "(none recorded)"}`,
    );
  } else if (/\b(object|objective|goal)\b/.test(q)) {
    lines.push(`Objective: ${clip(p.objective, 500) || "(empty)"}`);
  } else if (/\bnote\b/.test(q) && bundle.notes[0]) {
    lines.push("Recent notes:");
    for (const n of bundle.notes.slice(0, 4)) {
      lines.push(
        `- ${clip(n.title || "(untitled)", 80)}: ${clip(n.body, 140)}`,
      );
    }
  } else {
    lines.push(`Here's what I see for **${clip(p.name, 80)}**:`);
    lines.push(`- State: ${clip(p.current_state, 360) || "(empty)"}`);
    lines.push(`- Next action: ${clip(p.next_action, 240) || "(none)"}`);
    lines.push(`- Blocker: ${clip(p.blocker, 240) || "(none)"}`);
    lines.push(`- Open tasks: ${bundle.openTasks.length}`);
  }
  lines.push("");
  lines.push(
    `Suggested next: ${
      clip(p.next_action, 200) ||
      (bundle.openTasks[0]?.title ?? "Set a next action")
    }`,
  );
  return lines.join("\n");
}

function globalSummary(projects: GlobalIndexProject[]): string {
  const active = projects.filter((p) => p.lifecycle_state === "ACTIVE");
  const paused = projects.filter((p) => p.lifecycle_state === "PAUSED");
  const attention = projects.filter((p) => p.needs_attention);
  const lines: string[] = [];
  lines.push(
    `**Status:** ${projects.length} projects · ${active.length} active · ${paused.length} paused · ${attention.length} need attention`,
  );
  lines.push("");
  const top = [...projects]
    .sort((a, b) => {
      const score = (p: GlobalIndexProject) =>
        (p.needs_attention ? 100 : 0) +
        (p.priority === "HIGH" ? 20 : p.priority === "MEDIUM" ? 10 : 0) +
        (p.lifecycle_state === "ACTIVE" ? 5 : 0);
      return score(b) - score(a);
    })
    .slice(0, 5);
  lines.push("**Focus set:**");
  for (const p of top) {
    lines.push(
      `- **${clip(p.name, 80)}** (${p.lifecycle_state}${p.needs_attention ? ", attention" : ""}): ${clip(p.next_action, 120) || "no next step"}`,
    );
  }
  lines.push("");
  lines.push(
    `**Primary next:** ${
      top[0]
        ? `${clip(top[0].name, 60)} — ${clip(top[0].next_action, 140) || "set a next action"}`
        : "Add a project"
    }`,
  );
  return lines.join("\n");
}

function globalNext(
  projects: GlobalIndexProject[],
  listEach: boolean,
): string {
  const ranked = [...projects].sort((a, b) => {
    const score = (p: GlobalIndexProject) =>
      (p.needs_attention ? 100 : 0) +
      (p.lifecycle_state === "ACTIVE" ? 30 : 0) +
      (p.priority === "HIGH" ? 20 : p.priority === "MEDIUM" ? 10 : 0) -
      (p.lifecycle_state === "PAUSED" ? 5 : 0);
    return score(b) - score(a);
  });
  const pick = ranked[0];
  const lines: string[] = [];
  if (pick) {
    lines.push(
      `**Do next:** ${clip(pick.name, 80)} — ${clip(pick.next_action, 160) || "define the next action"}`,
    );
    const why: string[] = [];
    if (pick.needs_attention) why.push("flagged for attention");
    if (pick.priority === "HIGH") why.push("HIGH priority");
    if (pick.lifecycle_state === "ACTIVE") why.push("ACTIVE");
    if (pick.blocker?.trim()) why.push(`blocker: ${clip(pick.blocker, 100)}`);
    lines.push(
      `**Because:** ${why.length ? why.join(" · ") : "best ranked from your index"}`,
    );
  }
  lines.push("");
  if (listEach) {
    lines.push("**Next steps by project:**");
    for (const p of ranked.slice(0, 8)) {
      lines.push(
        `- **${clip(p.name, 70)}:** ${clip(p.next_action, 120) || "(none)"}`,
      );
    }
  } else {
    lines.push("**Also consider:**");
    for (const p of ranked.slice(1, 4)) {
      lines.push(
        `- ${clip(p.name, 70)}: ${clip(p.next_action, 100) || "(none)"}`,
      );
    }
  }
  return lines.join("\n");
}

function globalAttention(projects: GlobalIndexProject[]): string {
  const attention = projects.filter((p) => p.needs_attention);
  const lines: string[] = [];
  if (attention.length === 0) {
    lines.push("**Status:** No projects are flagged for attention right now.");
    lines.push("");
    lines.push("**Primary next:** Pick an ACTIVE HIGH-priority project and clear its next action.");
    return lines.join("\n");
  }
  lines.push(`**Status:** ${attention.length} project(s) need attention`);
  lines.push("");
  for (const p of attention.slice(0, 10)) {
    lines.push(
      `- **${clip(p.name, 80)}** (${p.lifecycle_state}, ${p.priority}): ${clip(p.next_action, 120) || "set next action"}${p.blocker?.trim() ? ` — blocker: ${clip(p.blocker, 80)}` : ""}`,
    );
  }
  lines.push("");
  lines.push(
    `**Primary next:** ${clip(attention[0].name, 60)} — ${clip(attention[0].next_action, 140) || "triage the blocker"}`,
  );
  return lines.join("\n");
}

function globalPaused(projects: GlobalIndexProject[]): string {
  const paused = projects.filter((p) => p.lifecycle_state === "PAUSED");
  const lines: string[] = [];
  if (paused.length === 0) {
    lines.push("**Status:** No paused projects.");
    return lines.join("\n");
  }
  lines.push(`**Status:** ${paused.length} paused project(s)`);
  lines.push("");
  for (const p of paused.slice(0, 10)) {
    lines.push(
      `- **${clip(p.name, 80)}:** resume via ${clip(p.next_action, 140) || "review checkpoint / set next action"}`,
    );
  }
  return lines.join("\n");
}

function clip(value: string, max: number): string {
  const t = (value ?? "").trim();
  if (t.length <= max) return t;
  return `${t.slice(0, max)}…`;
}

function dedupeTitles(titles: string[]): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const raw of titles) {
    const t = raw.replace(/^[\s\-*•\d.]+/, "").trim();
    if (t.length < 2) continue;
    const key = t.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t.slice(0, 120));
  }
  return out;
}
