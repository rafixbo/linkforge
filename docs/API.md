# LinkForge API reference

Base URL: your server. Auth: session cookie (browser) or
`Authorization: Bearer <token>` (Settings → API tokens). All responses JSON;
errors are `{ "error": "message" }`.

| Method | Route | Description |
|---|---|---|
| GET | `/api/health` | Liveness, counts |
| POST | `/api/auth/register` | Create account (first user = admin) |
| POST | `/api/auth/login` | Session cookie |
| POST | `/api/auth/logout` | Clear session |
| GET | `/api/me` | Current user |
| GET | `/api/dashboard?days=30` | Totals, analytics, top links |
| GET | `/api/links?q=&tag=&campaign=&sort=` | List/search links |
| POST | `/api/links` | Create link |
| POST | `/api/links/bulk` | `{text}` one per line, `dest \| slug \| title` |
| POST | `/api/links/import` | `{format: csv\|json, text}` |
| GET/PATCH/DELETE | `/api/links/:id` | Read/update/delete a link |
| POST | `/api/links/:id/duplicate` | Copy a link |
| GET | `/api/links/:id/analytics?days=30` | Per-link analytics |
| GET | `/api/links/:id/qr.svg` | QR code SVG download |
| POST | `/api/links/:id/health` | Check destination (SSRF-guarded) |
| GET/POST | `/api/pages` | List/create bio pages |
| GET/PATCH/DELETE | `/api/pages/:id` | Page + view stats |
| GET | `/api/public/page?handle=` | Public bio page data |
| GET/POST/DELETE | `/api/tokens`, `/api/tokens/:id` | API tokens |
| GET/POST/DELETE | `/api/webhooks`, `/api/webhooks/:id` | Signed webhooks |
| GET/POST | `/api/domains` | Custom domains |
| GET | `/api/export/links.csv` | Links export |
| GET | `/api/export/clicks.csv` | Clicks export |
| GET | `/api/export/backup.json` | Full backup |
| GET | `/api/qr.svg?text=` | QR for arbitrary text |
| GET | `/api/admin/users`, `/api/admin/audit` | Admin only |

Public routes: `GET /:slug` redirects (302, records a click),
`GET /:slug+` shows the safety preview, `GET /@handle` serves the bio page.

Link create payload: `destination` (required), `slug`, `title`, `tags`,
`campaign`, `utm {source,medium,campaign,term,content}`, `rules {ios,
android, desktop, languages}`, `variants [{url,weight,label}]`, `expiresAt`,
`startsAt`, `maxClicks`, `password`, `oneTime`, `domain`, `notes`.
