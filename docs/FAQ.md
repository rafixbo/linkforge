# FAQ

**Is it really unlimited?** Yes. Links, bio pages, QR codes, clicks and
analytics history have no plan caps — the only limit is your server.

**Where does my data live?** In one JSON file (`data/linkforge.json`) on your
server. Back it up by copying it. Nothing phones home.

**Do you track visitors?** Clicks store a daily-salted hash of IP + browser
(never the raw IP), referrer host, device/browser/OS and a country code if
your CDN provides one. No tracking cookies anywhere.

**Can I use my own domain?** Yes — point DNS at the server, add the domain in
Settings, and create links under it. Put a reverse proxy with HTTPS in front
for production.

**Can I import from Bitly?** Export your links as CSV and import them here;
Bitly-style columns (long URL, backhalf, title) are recognized.

**Why zero dependencies?** So it installs anywhere Node 20+ runs, starts in
seconds, and never breaks from a dependency update. Even the QR encoder is
implemented in-repo.

**How do QR scans get counted?** QR codes point at `/:slug?src=qr`, so scans
are separated from regular clicks in analytics.

**Is there a hosted version?** No — LinkForge is self-hosted by design. The
GitHub Pages demo runs fully in your browser with sample data.

**Bangla support?** The UI has an English/বাংলা toggle and uses Noto Sans
Bengali for Bangla text. Bio pages and link titles accept any language.
