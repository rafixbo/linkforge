# LinkForge user guide

## Quick start
```bash
npm start            # http://127.0.0.1:4322
```
First run seeds a demo workspace: sign in as `demo@linkforge.local` /
`demo1234`, or register your own account (the first registered user on an
empty install becomes admin). Set `LINKFORGE_SEED=0` to start empty.

## Short links
- **Create** from the dashboard, the landing bar, bulk paste (one per line,
  `destination | slug | title`), CSV/JSON import, the CLI or the API.
- **Custom slug** or random; reserved words are blocked.
- **UTM builder** adds tracking parameters on redirect.
- **Smart routing:** different destinations for iOS, Android, desktop and
  visitor language; **A/B variants** split traffic by weight.
- **Limits:** expiry time, max clicks, password, one-time (burn after click),
  scheduled start, disable switch.
- **Safety preview:** add `+` to any short link (`/course+`) to see where it
  goes before following it.
- **Health check** verifies the destination still responds.

## Bio pages
Create a handle, pick a theme (aurora, midnight, sunset, forest, mono,
candy), add link/featured/header/text/social/divider blocks, reorder them,
schedule visibility, then share `/@yourhandle`. Page views and referrers are
counted without tracking cookies.

## QR codes
Every link has a QR button; the QR studio makes codes for any text. Codes
point at the short link, so destinations stay editable after printing. Scans
are counted separately (`src=qr`). Download SVG or PNG, brand the colors,
add center letters.

## Analytics
Dashboard and per-link views: clicks over time, unique visitors, QR scans,
referrers, devices, browsers, operating systems, countries (from your CDN's
country header when present) and A/B variant performance. Bots are flagged
and excluded from webhook events.

## API and webhooks
Create a token in Settings, then:
```bash
curl -H "Authorization: Bearer lf_..." https://your-server/api/links
curl -X POST -H "Authorization: Bearer lf_..." -H "Content-Type: application/json" \
  -d '{"destination":"https://example.com","slug":"hello"}' https://your-server/api/links
```
Webhooks POST signed JSON (`X-LinkForge-Signature`, HMAC-SHA256 of the body)
on `click` and `link.created` events.

## Custom domains
Point DNS at your server, add the domain in Settings, publish the TXT record
shown, and create links with that domain to namespace slugs per host.

## CLI
```bash
node src/cli.js create https://example.com --slug hello --tags study,video
node src/cli.js list
node src/cli.js stats hello --days 30
node src/cli.js import links.csv
node src/cli.js export > links.csv
node src/cli.js qr https://example.com --out code.svg
node src/cli.js doctor
```

## Backup
Copy `data/linkforge.json`, or use Settings → Export (links CSV, clicks CSV,
full backup JSON). Restore by replacing the data file and restarting.
