import { describe, expect, it } from "vitest";
import { requireAccess } from "../worker/auth/access";

describe("requireAccess", () => {
  it("allows bypass only when FOUNDER_OS_DEV_AUTH_BYPASS=1", async () => {
    const req = new Request("http://localhost/api/projects");
    const ok = await requireAccess(req, {
      DB: {} as D1Database,
      FOUNDER_OS_DEV_AUTH_BYPASS: "1",
      FOUNDER_EMAIL: "someone@example.com",
    });
    expect(ok).not.toBeInstanceOf(Response);
    if (ok instanceof Response) return;
    expect(ok.email).toBe("dev@localhost");
  });

  it("rejects when bypass is off and Access env missing", async () => {
    const req = new Request("http://localhost/api/projects");
    const res = await requireAccess(req, {
      DB: {} as D1Database,
      FOUNDER_OS_DEV_AUTH_BYPASS: "0",
    });
    expect(res).toBeInstanceOf(Response);
    if (!(res instanceof Response)) return;
    expect(res.status).toBe(503);
  });

  it("rejects missing JWT when Access configured", async () => {
    const req = new Request("http://localhost/api/projects");
    const res = await requireAccess(req, {
      DB: {} as D1Database,
      FOUNDER_OS_DEV_AUTH_BYPASS: "0",
      TEAM_DOMAIN: "https://example.cloudflareaccess.com",
      POLICY_AUD: "aud-tag",
      FOUNDER_EMAIL: "founder@example.com",
    });
    expect(res).toBeInstanceOf(Response);
    if (!(res instanceof Response)) return;
    expect(res.status).toBe(401);
  });
});
