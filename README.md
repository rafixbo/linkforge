<p align="center"><img src="docs/assets/banner.png" alt="LinkForge banner" width="100%"></p>

<h1 align="center">LinkForge</h1>
<p align="center"><b>Short links, link-in-bio pages, QR codes and click analytics — in one free app you own.</b></p>
<p align="center">Replace the Bitly + Linktree + QR subscription stack (~$372/year, capped free plans) with unlimited everything, self-hosted, zero dependencies.</p>

<p align="center">
  <a href="https://github.com/rafixbo/linkforge/actions/workflows/ci.yml"><img alt="CI" src="https://github.com/rafixbo/linkforge/actions/workflows/ci.yml/badge.svg"></a>
  <a href="https://github.com/rafixbo/linkforge/releases"><img alt="Release" src="https://img.shields.io/github/v/release/rafixbo/linkforge"></a>
  <img alt="Node" src="https://img.shields.io/badge/node-%3E%3D20-brightgreen">
  <img alt="Dependencies" src="https://img.shields.io/badge/dependencies-0-blue">
  <img alt="License" src="https://img.shields.io/badge/license-MIT-green">
  <a href="https://rafixbo.github.io/linkforge/"><img alt="Live demo" src="https://img.shields.io/badge/demo-live-6d28d9"></a>
</p>

<p align="center">
  <a href="https://rafixbo.github.io/linkforge/"><b>Live demo</b></a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#features">Features</a> ·
  <a href="docs/USER-GUIDE.md">User guide</a> ·
  <a href="docs/API.md">API</a> ·
  <a href="docs/RESEARCH.md">Research</a>
</p>

![LinkForge dashboard](docs/assets/screenshot-dashboard.png)

## Why LinkForge exists

**Problem:** creators, teachers, shops, marketers and students share links
every day, but the tools charge per link, per QR code and per month of
analytics — across three separate subscriptions.

**Who uses it daily:** anyone with a bio link (70M+ link-in-bio users
worldwide), anyone printing QR codes, anyone running a campaign who needs to
know which channel actually sent the click.

**Answer:** one self-hosted app with **unlimited** short links, bio pages and
QR codes, privacy-friendly analytics that never expire, and your data in one
file on your server. Full demand research: [docs/RESEARCH.md](docs/RESEARCH.md).

|  | Bitly | Linktree | **LinkForge** |
|---|---|---|---|
| Short links | 5/month free | Basic | **Unlimited** |
| Bio pages | 2 free, capped | Core product | **Unlimited, 6 themes** |
| QR codes | 2/month free | 1 page QR | **Unlimited, branded** |
| Analytics history | 30 days on Core | Paid tiers | **Forever, yours** |
| Custom domain | Growth plan | Premium | **Your server** |
| Price | From $120/yr | From $60/yr | **Free, MIT** |

## Screenshots

| Landing | Links | Bio page |
|---|---|---|
| ![Landing](docs/assets/screenshot-landing.png) | ![Links](docs/assets/screenshot-links.png) | ![Bio page](docs/assets/screenshot-bio.png) |

## Features

- **Unlimited short links** — custom slugs, bulk creation (500 at once),
  CSV/JSON import with Bitly-style columns, tags, campaigns, search and sort.
- **UTM builder** — tracking parameters added cleanly on redirect.
- **Smart routing** — different destinations for iOS, Android, desktop and
  visitor language; **A/B split** variants with weights and per-variant stats.
- **Link controls** — expiry, scheduled start, max clicks, password,
  one-time (burn-after-click), disable, duplicate, destination health check.
- **Safety previews** — add `+` to any short link to see where it goes.
- **Link-in-bio pages** — six flagship themes, block editor (link, featured,
  header, text, social, divider), reorder, scheduled blocks, view analytics.
- **QR studio** — in-repo QR encoder, branded colors, center letters,
  SVG/PNG download; codes point at short links so they stay editable after
  printing, and scans are counted separately.
- **Privacy-friendly analytics** — clicks, uniques, referrers, devices,
  browsers, OS, countries; daily-salted visitor hashes, bot flagging, **no
  tracking cookies**, history never expires.
- **API + webhooks** — REST API, personal tokens, HMAC-signed click webhooks
  for your bots and automations.
- **Custom domains**, multi-user roles, admin audit log, rate limits.
- **Exports** — links CSV, clicks CSV, full backup JSON. Your data, always.
- **CLI** — create/list/stats/import/export/qr/doctor from the terminal.
- **Flagship UI** — design system, dark/light, mobile-first responsive,
  English/বাংলা toggle with Noto Sans Bengali, PWA installable, SVG icons.
- **Zero dependencies** — one Node.js process, one JSON data file.

## Quick start

```bash
git clone https://github.com/rafixbo/linkforge.git
cd linkforge
npm start
# open http://127.0.0.1:4322
```

First run seeds a demo workspace (`demo@linkforge.local` / `demo1234`) with
sample links, 30 days of clicks and a bio page. Register your own account —
the first user on an empty install becomes admin. Start empty with
`LINKFORGE_SEED=0 npm start`.

### Docker

```bash
docker compose up -d
# open http://127.0.0.1:4322
```

### Configuration

| Variable | Default | Purpose |
|---|---|---|
| `PORT` | `4322` | HTTP port |
| `LINKFORGE_DATA` | `data/linkforge.json` | Data file path |
| `LINKFORGE_SEED` | `1` | Seed demo workspace on first run (`0` = empty) |

Put a reverse proxy with HTTPS in front for production and point your domain
at it; short links then live on your own domain.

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

## API

```bash
# Create a token in Settings, then:
curl -X POST https://your-server/api/links \
  -H "Authorization: Bearer lf_..." -H "Content-Type: application/json" \
  -d '{"destination":"https://example.com","slug":"hello","campaign":"launch"}'
```

Full reference: [docs/API.md](docs/API.md) · Architecture:
[docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) · User guide:
[docs/USER-GUIDE.md](docs/USER-GUIDE.md) · FAQ: [docs/FAQ.md](docs/FAQ.md)

## Privacy

Click analytics store a daily-salted hash of IP + browser — never the raw IP —
plus referrer host, device/browser/OS and a country code when your CDN
provides one. No tracking cookies on redirects or bio pages. All data lives
in one JSON file on your server; nothing phones home.

## Roadmap

- SQLite/Postgres store adapter for multi-instance deployments
- GeoIP country lookup without a CDN header
- Link-in-bio email capture blocks and digital business cards
- MCP server so AI agents can manage links natively
- Team workspaces with per-member permissions

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Tests: `npm test` (47 tests),
lint: `npm run lint`.

## License

[MIT](LICENSE) — free for personal and commercial use.
