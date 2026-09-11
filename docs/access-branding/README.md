# Founder OS — Cloudflare Access Private Gate branding

Access remains the **real** auth boundary. Do **not** add custom password DBs,
sessions, bypasses, or fake email/password forms.

## Verified Cloudflare controls (official docs, 2026)

Sources:

- [Access login page](https://developers.cloudflare.com/cloudflare-one/reusable-components/custom-pages/access-login-page/)
- Zero Trust organization `login_design` API fields
- Access Custom Pages API (`login` | `identity_denied` | `forbidden` | `interstitial`)

### Login page (org-wide branding)

Dashboard: **Zero Trust → Reusable components → Custom pages → Access login page → Manage**

Supported fields:

| Field | Founder OS value |
| --- | --- |
| Organization name | `Private Founder Workspace` |
| Header text | `Founder OS` |
| Footer text | `Private · Founder only · Cloudflare Access` |
| Background color | `#050c09` |
| Text color | `#e8fff5` |
| Logo | Upload `public/founder-os-access-logo.svg` (or PNG export). Logo URL must be **publicly reachable** (Worker assets are Access-gated and will not load on the login page). |

IdP / OTP cards keep Cloudflare’s structure — only the configured identity providers appear. No custom credential collectors.

### Denied / forbidden pages

API types: `identity_denied`, `forbidden`.

Paste or upload the static HTML in `login-denied.template.html` (lightweight CSS; no WebGL).  
Then attach the page UIDs on the Zero Trust organization `custom_pages` object (Dashboard or API).

`contract_version >= 1` = sanitized Liquid template; `0` / omitted = legacy verbatim HTML.

## Account status (this deploy environment)

The deploy token (`CLOUDFLARE_API_TOKEN` in box secrets) can deploy the Worker but
**does not** hold `Access: Organizations` / `Access: Custom Pages Write` —
org branding API calls return **403 Authentication error**.

Therefore branding is prepared in-repo + documented for **manual Dashboard apply**
(or a broader Zero Trust token). Security is **not** weakened as a workaround.

## Manual Dashboard checklist

1. Zero Trust → Custom pages → Access login page → Manage  
2. Set name / header / footer / colors above  
3. Upload logo from a public host (or Cloudflare Images / R2 public object if you create one solely for branding)  
4. Custom pages → create Denied / Forbidden from `login-denied.template.html`  
5. Confirm Worker-level Access policy still **Founder email only**  
6. Confirm `FOUNDER_OS_DEV_AUTH_BYPASS=0`, JWT + `FOUNDER_EMAIL` unchanged

## Do not

- Recreate Worker / D1 / R2 / Access application casually  
- Replace Access with app-local auth  
- Put secrets in git or chat  
- Host the login logo only behind the Access-gated Worker
