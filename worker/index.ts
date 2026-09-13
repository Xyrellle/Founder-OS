import { requireAccess } from "./auth/access";
import { listActivityEvents } from "./db/activity";
import { listResumeItems } from "./db/checkpoints";
import { buildFullBackup } from "./db/export";
import { getFounderProfile, updateFounderProfile } from "./db/profile";
import { listNotesAcrossProjects } from "./db/notes";
import { listProjects } from "./db/projects";
import { runSearch } from "./db/search";
import {
  countOpenTasks,
  listOpenTasksAcrossProjects,
  listTasksAcrossProjects,
} from "./db/tasks";
import { parseIncludeArchive } from "../src/lib/archive";
import { buildDashboardPayload } from "../src/lib/dashboard";
import { parseSearchParams } from "../src/lib/search";
import { handleAssist } from "./ai/projectAssist";
import { handleProjects } from "./routes/projects";
import {
  handleGlobalNoteCover,
  handleProfileAvatar,
  handleProfileBackground,
} from "./routes/media";
import {
  handleBackgroundFocal,
  handleGlobalNotes,
  handleInbox,
  handleNoteLabels,
} from "./routes/productivity";
import { handleTrash } from "./routes/trash";
import { handlePrompts } from "./routes/prompts";
import {
  handleCoverFinderFetch,
  handleCoverFinderSearch,
  handleCoverFinderStatus,
} from "./routes/coverFinder";
import type { TaskStatus } from "../src/lib/constants";
import { updateFounderProfileSchema } from "../src/lib/validation";
import { methodNotAllowed, readJson, validationError } from "./routes/http";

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
    const includeArchive = parseIncludeArchive(
      url.searchParams.get("includeArchive"),
    );

    if (parts[0] === "media" && parts[1] === "profile-avatar" && parts.length === 2) {
      return handleProfileAvatar(request, env);
    }

    if (parts[0] === "media" && parts[1] === "profile-background" && parts.length === 2) {
      return handleProfileBackground(request, env);
    }

    if (
      parts[0] === "global-notes" &&
      parts.length === 3 &&
      parts[2] === "cover"
    ) {
      return handleGlobalNoteCover(request, env, parts[1]!);
    }

    if (parts[0] === "global-notes") {
      return handleGlobalNotes(request, env, parts);
    }

    if (parts[0] === "note-labels") {
      return handleNoteLabels(request, env, parts);
    }

    if (parts[0] === "inbox") {
      return handleInbox(request, env, parts);
    }

    if (parts[0] === "trash") {
      return handleTrash(request, env, parts);
    }

    if (parts[0] === "prompts") {
      return handlePrompts(request, env, parts);
    }

    if (
      parts[0] === "ai" &&
      parts.length === 2 &&
      (parts[1] === "assist" || parts[1] === "project-assist")
    ) {
      return handleAssist(request, env);
    }

    if (parts[0] === "cover-finder" && parts.length === 2 && parts[1] === "status") {
      if (request.method !== "GET") {
        return Response.json({ error: "Method not allowed" }, { status: 405 });
      }
      return handleCoverFinderStatus(env);
    }

    if (parts[0] === "cover-finder" && parts.length === 2 && parts[1] === "search") {
      return handleCoverFinderSearch(request, env);
    }

    if (parts[0] === "cover-finder" && parts.length === 2 && parts[1] === "fetch") {
      return handleCoverFinderFetch(request, env);
    }

    if (parts[0] === "projects") {
      return handleProjects(request, env, parts, { includeArchive });
    }

    if (parts[0] === "dashboard" && parts.length === 1) {
      if (request.method !== "GET") {
        return Response.json({ error: "Method not allowed" }, { status: 405 });
      }
      const limitRaw = url.searchParams.get("activityLimit");
      // Home passes activityLimit=HOME_ACTIVITY_LIMIT (4); API default remains 6 when omitted.
      let activityLimit = 6;
      if (limitRaw != null) {
        const n = Number(limitRaw);
        if (!Number.isFinite(n) || n < 1) {
          return Response.json(
            { error: "activityLimit must be a positive integer" },
            { status: 400 },
          );
        }
        activityLimit = Math.min(Math.floor(n), 100);
      }
      const [projects, resumeItems, recentActivity, openTaskCount, openTasks] =
        await Promise.all([
          listProjects(env.DB, { includeArchive }),
          listResumeItems(env.DB, { includeArchive }),
          listActivityEvents(env.DB, { limit: activityLimit, includeArchive }),
          countOpenTasks(env.DB, { includeArchive }),
          listOpenTasksAcrossProjects(env.DB, 8, { includeArchive }),
        ]);
      const dashboard = buildDashboardPayload({
        projects,
        resumeItems,
        recentActivity,
        activityLimit,
        openTaskCount,
        includeArchive,
        recentOpenTasks: openTasks.map((t) => ({
          id: t.id,
          project_id: t.project_id,
          project_name: t.project_name,
          title: t.title,
          created_at: t.created_at,
        })),
      });
      return Response.json(dashboard);
    }

    if (parts[0] === "tasks" && parts.length === 1) {
      if (request.method !== "GET") {
        return Response.json({ error: "Method not allowed" }, { status: 405 });
      }
      const statusRaw = url.searchParams.get("status");
      let status: TaskStatus | undefined;
      if (statusRaw != null && statusRaw !== "") {
        if (statusRaw !== "OPEN" && statusRaw !== "DONE") {
          return Response.json(
            { error: "status must be OPEN or DONE" },
            { status: 400 },
          );
        }
        status = statusRaw;
      }
      const limitRaw = url.searchParams.get("limit");
      let limit = 200;
      if (limitRaw != null) {
        const n = Number(limitRaw);
        if (!Number.isFinite(n) || n < 1) {
          return Response.json(
            { error: "limit must be a positive integer" },
            { status: 400 },
          );
        }
        limit = Math.min(Math.floor(n), 500);
      }
      const tasks = await listTasksAcrossProjects(env.DB, {
        status,
        limit,
        includeArchive,
      });
      return Response.json({ tasks });
    }

    if (parts[0] === "notes" && parts.length === 1) {
      if (request.method !== "GET") {
        return Response.json({ error: "Method not allowed" }, { status: 405 });
      }
      const limitRaw = url.searchParams.get("limit");
      let limit = 200;
      if (limitRaw != null) {
        const n = Number(limitRaw);
        if (!Number.isFinite(n) || n < 1) {
          return Response.json(
            { error: "limit must be a positive integer" },
            { status: 400 },
          );
        }
        limit = Math.min(Math.floor(n), 500);
      }
      const notes = await listNotesAcrossProjects(env.DB, limit, {
        includeArchive,
      });
      return Response.json({ notes });
    }

    if (parts[0] === "resume" && parts.length === 1) {
      if (request.method !== "GET") {
        return Response.json({ error: "Method not allowed" }, { status: 405 });
      }
      const items = await listResumeItems(env.DB, { includeArchive });
      return Response.json({ items });
    }

    if (parts[0] === "search" && parts.length === 1) {
      if (request.method !== "GET") {
        return Response.json({ error: "Method not allowed" }, { status: 405 });
      }
      const parsed = parseSearchParams(url.searchParams);
      if (!parsed.ok) {
        return Response.json(
          { error: parsed.error, details: parsed.details, results: [] },
          { status: 400 },
        );
      }
      const results = await runSearch(env.DB, parsed.data, { includeArchive });
      return Response.json({ results, q: parsed.data.q });
    }

    if (parts[0] === "activity" && parts.length === 1) {
      if (request.method !== "GET") {
        return Response.json({ error: "Method not allowed" }, { status: 405 });
      }
      const limitRaw = url.searchParams.get("limit");
      const projectId = url.searchParams.get("projectId") || undefined;
      let limit = 25;
      if (limitRaw != null) {
        const n = Number(limitRaw);
        if (!Number.isFinite(n) || n < 1) {
          return Response.json(
            { error: "limit must be a positive integer" },
            { status: 400 },
          );
        }
        limit = Math.min(Math.floor(n), 100);
      }
      const events = await listActivityEvents(env.DB, {
        limit,
        projectId,
        includeArchive,
      });
      return Response.json({ events });
    }

    if (
      parts[0] === "profile" &&
      parts[1] === "background-focal" &&
      parts.length === 2
    ) {
      return handleBackgroundFocal(request, env);
    }

    if (parts[0] === "profile" && parts.length === 1) {
      if (request.method === "GET") {
        const profile = await getFounderProfile(env.DB);
        return Response.json({ profile });
      }
      if (request.method === "PATCH") {
        const parsedBody = await readJson(request);
        if (!parsedBody.ok) return parsedBody.response;
        const parsed = updateFounderProfileSchema.safeParse(parsedBody.body);
        if (!parsed.success) {
          return validationError(parsed.error.flatten());
        }
        const profile = await updateFounderProfile(env.DB, parsed.data);
        return Response.json({ profile });
      }
      return methodNotAllowed();
    }

    if (parts[0] === "export" && parts[1] === "backup" && parts.length === 2) {
      if (request.method !== "GET" && request.method !== "POST") {
        return Response.json({ error: "Method not allowed" }, { status: 405 });
      }
      const backup = await buildFullBackup(env.DB);
      const filename = `founder-os-backup-${backup.exportedAt.slice(0, 10)}.json`;
      return new Response(JSON.stringify(backup, null, 2), {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="${filename}"`,
        },
      });
    }

    return Response.json({ error: "Not found" }, { status: 404 });
  },
} satisfies ExportedHandler<Env>;
