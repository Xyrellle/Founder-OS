interface Env {
  DB: D1Database;
  /** R2 media bucket for avatars/icons. */
  MEDIA_BUCKET: R2Bucket;
  /** Workers AI binding (optional product feature). */
  AI: Ai;
  FOUNDER_OS_DEV_AUTH_BYPASS?: string;
  /** Temporary probe flag: skip both Cloudflare models before external fallbacks. */
  FOUNDER_OS_AI_FORCE_SKIP_CF?: string;
  TEAM_DOMAIN?: string;
  POLICY_AUD?: string;
  /** Optional server-side allowlist (set via wrangler secret; do not commit). */
  FOUNDER_EMAIL?: string;
  /** Optional Groq Free API key (Worker secret only). */
  GROQ_API_KEY?: string;
  /** Optional OpenRouter API key (Worker secret only; free models only). */
  OPENROUTER_API_KEY?: string;
  /** Optional Pexels API key for Cover Finder (Worker secret only). */
  PEXELS_API_KEY?: string;
  /** Optional Google Custom Search API key (official API only; Worker secret). */
  GOOGLE_CSE_API_KEY?: string;
  /** Optional Google Custom Search Engine ID (Worker secret). */
  GOOGLE_CSE_CX?: string;
}
