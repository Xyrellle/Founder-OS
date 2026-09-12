# Project Cover Finder (Search Images)

Search free / freely licensed images and set a **private R2** project cover (never a permanent hotlink).

## Architecture — CoverSearchProvider

Router order (first configured provider with results wins):

1. **Google Custom Search** (official API only) — optional; needs `GOOGLE_CSE_API_KEY` + `GOOGLE_CSE_CX` (not zero-budget forever)
2. **Pexels** — optional; needs `PEXELS_API_KEY` (one adapter)
3. **Wikimedia Commons** — keyless fallback via official MediaWiki API (licensing filter; **no HTML scraping**)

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

`GET /api/cover-finder/status` returns **capability status without secret values** (`providers[].available`, `needsSecret` names only). Commons remains available without keys.

## Flow

1. Project cover hero → **Change Cover ▾** → Upload Photo | Search Images
2. Search Images modal → query → provider grid (thumbnails)
3. Select → **Use this image** → Worker SSRF-safe fetch (host allowlist only) → MIME/size/magic validation
4. Client opens existing cover **cropper**
5. Upload cropped blob via existing `PUT /api/projects/:id/cover` → private R2

Thumbnails may load from provider CDNs in the grid only. The stored cover is always private R2.

## Attribution / licensing

Shown in the modal. Commons filters prefer CC / public-domain style licenses when metadata exists. Prefer **no D1 migration** for attribution metadata.

## APIs (Access-gated)

- `GET /api/cover-finder/status`
- `GET /api/cover-finder/search?q=&page=`
- `POST /api/cover-finder/fetch` `{ "url": "https://…" }` → image bytes

**Not exposed on Public Gate.**
