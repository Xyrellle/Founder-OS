import { createRemoteJWKSet, jwtVerify, type JWTPayload } from "jose";

export type AccessIdentity = {
  email?: string;
  sub?: string;
  payload: JWTPayload;
};

/**
 * Server-side Cloudflare Access JWT validation.
 * Dev bypass is ONLY allowed when FOUNDER_OS_DEV_AUTH_BYPASS === "1".
 * Production must leave this unset or "0" and configure TEAM_DOMAIN + POLICY_AUD.
 *
 * Optional defense-in-depth: if FOUNDER_EMAIL is set (Worker secret/var),
 * a valid Access JWT whose email does not match is rejected.
 * Bypass mode ignores FOUNDER_EMAIL (local-only).
 */
export async function requireAccess(
  request: Request,
  env: Env,
): Promise<AccessIdentity | Response> {
  if (env.FOUNDER_OS_DEV_AUTH_BYPASS === "1") {
    return {
      email: "dev@localhost",
      sub: "dev-bypass",
      payload: { email: "dev@localhost", sub: "dev-bypass" },
    };
  }

  const teamDomain = env.TEAM_DOMAIN;
  const audience = env.POLICY_AUD;

  if (!teamDomain || !audience) {
    return jsonError(
      503,
      "Access not configured (TEAM_DOMAIN / POLICY_AUD missing)",
    );
  }

  const token = request.headers.get("Cf-Access-Jwt-Assertion");
  if (!token) {
    return jsonError(401, "Missing Cloudflare Access token");
  }

  try {
    const JWKS = createRemoteJWKSet(
      new URL(`${teamDomain}/cdn-cgi/access/certs`),
    );
    const { payload } = await jwtVerify(token, JWKS, {
      issuer: teamDomain,
      audience,
    });
    const email = typeof payload.email === "string" ? payload.email : undefined;
    const sub = typeof payload.sub === "string" ? payload.sub : undefined;

    const allow = env.FOUNDER_EMAIL?.trim();
    if (allow) {
      if (!email || email.toLowerCase() !== allow.toLowerCase()) {
        return jsonError(403, "Identity not allowed");
      }
    }

    return { email, sub, payload };
  } catch {
    return jsonError(401, "Invalid Cloudflare Access token");
  }
}

function jsonError(status: number, error: string): Response {
  return Response.json({ error }, { status });
}
