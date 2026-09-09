import { requireAccess } from "./auth/access";
import { listResumeItems } from "./db/checkpoints";
import { handleProjects } from "./routes/projects";

export default {
  async fetch(request, env): Promise<Response> {
    const url = new URL(request.url);

    if (!url.pathname.startsWith("/api/")) {
      return new Response(null, { status: 404 });
    }

    // Health is unauthenticated for uptime checks (no secrets returned).
    if (url.pathname === "/api/health" && request.method === "GET") {
      return Response.json({ ok: true, service: "founder-os" });
    }

    const auth = await requireAccess(request, env);
    if (auth instanceof Response) return auth;

    const path = url.pathname.replace(/^\/api\/?/, "");
    const parts = path.split("/").filter(Boolean);

    if (parts[0] === "projects") {
      return handleProjects(request, env, parts);
    }

    if (parts[0] === "resume" && parts.length === 1) {
      if (request.method !== "GET") {
        return Response.json({ error: "Method not allowed" }, { status: 405 });
      }
      const items = await listResumeItems(env.DB);
      return Response.json({ items });
    }

    return Response.json({ error: "Not found" }, { status: 404 });
  },
} satisfies ExportedHandler<Env>;
