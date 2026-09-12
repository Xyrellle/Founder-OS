# Project Cover Finder

Search free stock photos and set a **private R2** project cover (never a permanent hotlink).

## Provider choice

| Provider | Key required | Notes |
| --- | --- | --- |
| **Pexels** (chosen) | Yes — free API key | Clean search API, landscape filter, attribution required, generous free tier |
| Unsplash | Yes — free API key | Similar; slightly stricter rate limits / guidelines |
| Wikimedia Commons | No | No key, but noisier results and heavier attribution UX |

**Selected: Pexels** — best free DX for Cover Finder. Key is a **Worker secret only** (`PEXELS_API_KEY`). Never commit the value.

## Configure secret

Cloudflare Dashboard → Workers & Pages → `founder-os` → Settings → Variables and Secrets → Add secret:

- Name: `PEXELS_API_KEY`
- Value: (from https://www.pexels.com/api/ — free)

Or:

```bash
npx wrangler secret put PEXELS_API_KEY
```

If the secret is missing, **Search Photos** shows clear UI that configuration is required (no invented keys).

## Flow

1. Project header cover menu → **Upload Photo** | **Search Photos**
2. Search Photos modal → query (optional prefill from project name) → grid of **thumbnails**
3. Select → **Use this photo** → Worker fetches the approved HTTPS URL (SSRF host allowlist: `images.pexels.com`) → MIME/size/magic validation
4. Client opens existing cover **cropper**
5. Upload cropped blob via existing `PUT /api/projects/:id/cover` → private R2 (upload + meta, then delete old)

Thumbnails may load from Pexels CDN in the grid only. The stored cover is always private R2.

## Attribution

Pexels requires photographer credit. Shown in the modal / after selection. Prefer **no D1 migration** for attribution metadata.

## APIs (Access-gated)

- `GET /api/cover-finder/status`
- `GET /api/cover-finder/search?q=&page=`
- `POST /api/cover-finder/fetch` `{ "url": "https://images.pexels.com/..." }` → image bytes

Not exposed on Public Gate.
