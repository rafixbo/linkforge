# LinkForge architecture

## Logic in one line
One zero-dependency Node.js process serves the dashboard, bio pages,
redirects, QR codes and a REST API, with all state in one JSON file — so a
creator can run the whole Bitly + Linktree + QR stack on any small server.

```mermaid
flowchart LR
  Visitor[Visitor / QR scan] -->|GET /slug| Server[LinkForge server]
  Creator[Creator dashboard] -->|REST + session cookie| Server
  Automation[Scripts / bots] -->|REST + Bearer token| Server
  Server --> Store[(data/linkforge.json)]
  Server -->|302 redirect + click record| Destination[Destination URL]
  Server -->|signed POST| Webhooks[Your webhook endpoint]
  Server --> Bio[Bio page /@handle]
```

## Modules
- `src/server.js` — HTTP server, routing, auth (scrypt passwords, hashed
  session ids, hashed API tokens), rate limits, redirects with smart routing,
  click recording, webhooks (HMAC-signed, private hosts blocked), exports,
  static hosting with SPA fallback.
- `src/core.js` — pure domain logic: URL validation, UTM building, link
  lifecycle states, user-agent parsing, destination picking (device/language
  rules, A/B weights), analytics aggregation, bio-page validation, CSV/JSON
  import parsing. Fully unit-tested without a server.
- `src/qr.js` — QR Code encoder written from the spec structure: byte mode,
  error-correction level M, versions 1–10, Reed–Solomon over GF(256), block
  interleaving, mask penalty evaluation. Runs identically in Node and the
  browser (`public/qr.js` is the same file), so QR codes work in the static
  demo too. Format-information bits are tested against the spec table.
- `src/store.js` — JSON document store with atomic rename writes, demo seed
  (links, 30 days of clicks, a bio page) and audit log.
- `src/cli.js` — serve/demo/create/list/stats/import/export/qr/doctor.
- `public/` — flagship frontend: landing, dashboard, links, bio-page editor
  and public pages, QR studio, campaigns, settings. Design system in
  `styles.css` (8px grid, dark/light, 44px touch targets, SVG icons,
  Inter + Noto Sans Bengali). On static hosting it runs a full in-browser
  demo data layer, which is how the GitHub Pages demo stays interactive.

## Data model
`users`, `sessions` (hashed ids), `links` (slug, destination, tags, campaign,
UTM, variants, rules, expiry, max clicks, password hash, one-time flag,
health), `pages` (handle, theme, blocks), `clicks` (daily-salted visitor
hash, referrer host, device/os/browser, country header, source, variant, bot
flag), `pageViews`, `apiTokens` (hashed), `webhooks`, `domains`, `audit`.

## Privacy and safety
- No raw IPs stored; visitor identity is a daily-salted hash.
- No tracking cookies on redirects or bio pages.
- Dangerous URL schemes rejected; webhook and health-check targets on
  private hosts are blocked (SSRF guard).
- Passwords scrypt-hashed; session and token values stored only as hashes.
- Rate limits on auth and API routes; audit log for admin actions.

## Scaling notes
The JSON store is deliberate: one file to back up, zero services to run. It
comfortably serves a creator, a coaching center or a small agency. For
multi-instance or very high click volume, put LinkForge behind a reverse
proxy and treat the store module as the seam for a future database adapter.
