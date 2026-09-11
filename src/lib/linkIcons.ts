import type { LinkKind } from "./constants";

/** Detect service kind from URL hostname for Resources icons. */
export function detectLinkKindFromUrl(url: string): LinkKind | null {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("github.com")) {
      if (host.includes("github.com") && /\/pull\//.test(url)) {
        return "GITHUB_PULL_REQUEST";
      }
      return "GITHUB_REPOSITORY";
    }
    if (host.includes("chatgpt.com") || host.includes("chat.openai.com")) {
      return "CHATGPT_CONVERSATION";
    }
    if (host.includes("figma.com")) return "FIGMA";
    if (host.includes("railway.app") || host.includes("railway.com")) return "RAILWAY";
    if (host.includes("supabase.com") || host.includes("supabase.co")) return "SUPABASE";
    if (host.includes("notion.so") || host.includes("notion.site")) return "DOCUMENTATION";
    if (host.includes("vercel.app") || host.includes("netlify.app") || host.includes("workers.dev")) {
      return "DEPLOYMENT";
    }
    return null;
  } catch {
    return null;
  }
}

export function linkServiceGlyph(kind: LinkKind): string {
  switch (kind) {
    case "GITHUB_REPOSITORY":
    case "GITHUB_PULL_REQUEST":
      return "⌘";
    case "CHATGPT_PROJECT":
    case "CHATGPT_CONVERSATION":
      return "✦";
    case "FIGMA":
      return "◇";
    case "RAILWAY":
      return "▲";
    case "SUPABASE":
      return "⬡";
    case "DEPLOYMENT":
      return "☁";
    case "DOCUMENTATION":
      return "📄";
    case "WEBSITE":
      return "🌐";
    default:
      return "🔗";
  }
}
