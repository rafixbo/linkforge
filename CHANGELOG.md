# Changelog

## 1.0.2 — 2026-12-17
- Fix the GitHub Pages demo: relative asset paths, `#/r/<slug>` short-link
  redirect route, and cache-busted demo assets.
- Demo bulk create and CSV/JSON import now work (they were shadowed by the
  single-link route); import parses CSV headers/quoted cells and JSON.
- Demo exports (links CSV, clicks CSV, backup JSON) download from Settings.
- Demo create/edit validates destinations and slugs like the server;
  editing a slug updates the short URL and duplicate slugs/handles are
  rejected. Link list tag filter and sorting work in the demo.
- Demo password and one-time links are enforced on redirect; bio-page
  block subtitles survive edits; `#features`/`#compare` anchors scroll.
- Health endpoint and CLI report the real package version.
- 47 tests, including static-demo regression tests.

## 1.0.1 — 2026-12-17
- Fix Docker data volume ownership so the non-root server can write its data file (CI Docker smoke test).

## 1.0.0 — 2026-12-17
- Unlimited short links with custom slugs, bulk creation, CSV/JSON import
  (Bitly-style columns), tags, campaigns and UTM builder.
- Smart routing (iOS/Android/desktop/language), A/B split variants, expiry,
  scheduling, max clicks, password and one-time links, safety previews.
- Link-in-bio pages: six themes, block editor with reorder and scheduling,
  social icons, view analytics.
- QR studio with in-repo QR encoder (byte mode, level M, versions 1–10),
  branded colors, center letters, SVG/PNG download, scan tracking.
- Privacy-friendly analytics: clicks, uniques, referrers, devices, browsers,
  OS, countries, variants; bot flagging; no tracking cookies.
- REST API with personal tokens, signed webhooks, custom domains, admin
  users + audit log, CSV/JSON exports, CLI, Docker, PWA, English/Bangla UI,
  dark/light themes, interactive static demo.
