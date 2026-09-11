/**
 * Public Private Gate Worker — branding only.
 * Zero private data: no D1, R2, Access JWT, projects, notes, or policy details.
 */
export interface Env {
  ASSETS: Fetcher;
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === "/health") {
      return Response.json(
        { ok: true, service: "founder-os-gate", private: false },
        {
          headers: {
            "Cache-Control": "no-store",
          },
        },
      );
    }

    // Static assets + SPA fallback (index.html for /)
    return env.ASSETS.fetch(request);
  },
};
