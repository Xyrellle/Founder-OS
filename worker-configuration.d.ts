interface Env {
  DB: D1Database;
  /** R2 media bucket for avatars/icons. Optional until R2 is enabled in Dashboard. */
  MEDIA_BUCKET?: R2Bucket;
  FOUNDER_OS_DEV_AUTH_BYPASS?: string;
  TEAM_DOMAIN?: string;
  POLICY_AUD?: string;
  /** Optional server-side allowlist (set via wrangler secret; do not commit). */
  FOUNDER_EMAIL?: string;
}
