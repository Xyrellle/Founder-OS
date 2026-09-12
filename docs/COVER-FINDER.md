# Project Cover Finder (Search Images)

Search free / freely licensed images and set a **private R2** project cover (never a permanent hotlink).

## Architecture — CoverSearchProvider

**Aggregate all available providers every search** (not first-result-wins):

1. **Google Custom Search** (official API only) — optional; needs `GOOGLE_CSE_API_KEY` + `GOOGLE_CSE_CX`
2. **Pexels** — optional; needs `PEXELS_API_KEY`
3. **Wikimedia Commons** — keyless via official MediaWiki API (bitmap preference; licensing filter; **no HTML scraping**)

Results are normalized → quality-filtered → scored (landscape/quality soft prefs) → deduped → merged → ranked (aim **12–30**). Secondary query expansion (`… landscape`) only when page-1 results are thin. **Load More** pages providers.

**Non-goals:** Google HTML scraping · arbitrary URL proxy · public hotlinked covers.

Modules: `worker/coverSearch/` (`types`, `pexels`, `commons`, `google`, `index`) · facade `worker/coverFinder.ts`.

## Configure secrets (optional)

Cloudflare Dashboard → Workers & Pages → `founder-os` → Settings → Variables and Secrets:

| Secret | Role |
| --- | --- |
| `PEXELS_API_KEY` | Pexels search (recommended) |
| `GOOGLE_CSE_API_KEY` | Google CSE (optional) |
| `GOOGLE_CSE_CX` | Google CSE engine id (optional) |

```bash
npx wrangler secret put PEXELS_API_KEY
# optional:
npx wrangler secret put GOOGLE_CSE_API_KEY
npx wrangler secret put GOOGLE_CSE_CX
```

`GET /api/cover-finder/status` returns **capability status without secret values** (`providers[].available`; UI shows Sources as available / not configured — no secret names in the modal). Commons remains available without keys.

## Flow

1. Project cover hero → **Cover ▾** (inset glass on image) → Upload | Search Images | Remove — or **Add Cover** (Upload + Search) when no cover
2. Search Images modal → query / suggested chips (from project name; not auto-sent) → aggregated provider grid
3. Select → **Use this image** → Worker SSRF-safe fetch (host allowlist only) → MIME/size/magic validation
4. Client opens existing cover **cropper**
5. Upload cropped blob via existing `PUT /api/projects/:id/cover` → private R2

Thumbnails may load from provider CDNs in the grid only. The stored cover is always private R2.

## Attribution / licensing

Shown in the modal. Commons filters prefer CC / public-domain style licenses when metadata exists. Prefer **no D1 migration** for attribution metadata.

## APIs (Access-gated)

- `GET /api/cover-finder/status`
- `GET /api/cover-finder/search?q=&page=` → merged `photos`, `sources`, `hasMore`
- `POST /api/cover-finder/fetch` `{ "url": "https://…" }` → image bytes

**Not exposed on Public Gate.**
