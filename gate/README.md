# Founder OS — Public Private Gate

Public cinematic branding gate **outside** Cloudflare Access.

| | |
| --- | --- |
| Worker | `founder-os-gate` |
| Public URL | https://founder-os-gate.pandak.workers.dev |
| Logo URL | https://founder-os-gate.pandak.workers.dev/founder-os-access-logo.svg |
| CTA target | https://founder-os.pandak.workers.dev |
| Deployed version | `e3256bec-6475-4b19-bd53-fad02a815a5f` (PR #22 / `39872b2`) |

## Why a separate Worker?

Worker-level Access on `founder-os` covers **all** traffic on
`founder-os.pandak.workers.dev`. `/gate` and static assets there redirect to
Access before any public HTML can render. Options evaluated:

1. Separate public hostname reusing the repo — **chosen** (`founder-os-gate`)
2. Existing public static host — none available (no Pages / public R2)
3. Path on protected Worker — **rejected** (Access intercepts first)

## Constraints

- Branding only: **Enter Founder OS** CTA — no fake Email / Google / OTP fields
- Zero private data / bindings (no D1, R2, AI, secrets)
- Lightweight ambient (stars/fog); reduced-motion static
- `FOUNDER_OS_DEV_AUTH_BYPASS` is irrelevant here (no auth code)

## Deploy

```bash
npm run gate:deploy
```

Uses `CLOUDFLARE_API_TOKEN` from the environment. Does **not** touch D1/R2 or the protected Worker.
