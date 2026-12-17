# LinkForge research

## The logic (why this exists, who uses it daily)

**Problem.** Everyone who shares anything online — creators, teachers, shops,
marketers, students, developers — needs short links, a link-in-bio page, QR
codes for print, and click analytics. Today that means paying for three
separate subscriptions (a shortener, a bio tool, a QR generator), each with
hard caps on the free plan, or giving up analytics entirely.

**Users.** Creators and influencers (one bio link for every profile),
teachers and course sellers sharing class/note links, small shops printing QR
codes, marketers running campaigns, and developers who want link creation in
their own automations.

**Why many people will use it.** This is one of the most proven mass-demand
categories on the internet:

- Linktree reports **70+ million users** and **1.3 billion bio-page views per
  month**, with about 70,000 new profiles created per day (vendor figures,
  December 2026).
- Bitly's free plan allows only **5 short links and 2 QR codes per month**;
  its Core plan is $120/year for 100 links/month and 30 days of analytics,
  Growth is $348/year, Premium $2,388/year.
- A typical solo stack — Bitly Core + Linktree Pro + a QR subscription —
  costs about **$372/year** across three dashboards with no shared click data.
- Product Hunt keeps launching new entrants in this exact category through
  2026 (all-in-one shortener + bio builders, safety-checked shorteners,
  AI-managed bio pages), which signals sustained demand and dissatisfaction
  with incumbent pricing.

**Gap.** Open-source options each cover only part of the job: Dub is a
powerful marketing attribution platform but AGPL-licensed with an enterprise
split and a heavy stack; Shlink is an excellent API-first shortener with no
bio pages; LinkStack does bio pages with no shortener or deep analytics;
YOURLS is a classic PHP shortener with an dated admin. Nobody ships the full
creator stack — short links + bio pages + QR + analytics — as one
zero-dependency app a student can run on a $5 server or a home machine.

**LinkForge answer.** One Node.js process, zero dependencies, one JSON data
file. Unlimited links, pages and QR codes. Privacy-friendly analytics (daily
salted visitor hashes, no tracking cookies). Smart routing, A/B splits,
password/one-time/expiring links, safety previews, API tokens, signed
webhooks, CSV import/export, English/Bangla UI, flagship design.

## Competitor table

| Product | Type | Stars / users | Price | Limits that hurt |
|---|---|---|---|---|
| Linktree | Bio pages | 70M+ users | Free–$30/mo | Branding + analytics behind paid tiers |
| Bitly | Short links + QR | Category leader | $120–$2,388/yr | 5 links/mo free; 30-day analytics on Core |
| Dub | OSS link attribution | 25,322 GitHub stars | Hosted paid / AGPL self-host | Heavy stack, enterprise split |
| YOURLS | OSS shortener (PHP) | 12,325 stars | Free | Dated admin, no bio pages |
| Kutt | OSS shortener | ~11.2k stars | Free | Slowing maintenance, no bio pages |
| Shlink | OSS shortener (PHP) | 5,484 stars | Free | No bio pages, PHP stack |
| LinkStack | OSS bio pages | 3,991 stars | Free | No shortener/analytics depth |
| **LinkForge** | **OSS all-in-one** | **New** | **Free, MIT** | **Single-instance JSON store (by design)** |

GitHub star counts checked via the GitHub API on 2026-12-17. Pricing from
vendor pricing pages and December 2026 comparison roundups.

## Trend signals

- **Self-hosted replacements for paid SaaS** keep winning GitHub attention
  (Uptime Kuma ~95.6k stars, Stirling PDF ~99k stars): people want the tool
  without the subscription or the data leaving their server.
- **Creator economy tooling** is still expanding; link-in-bio is the front
  door for tens of millions of profiles.
- **Privacy-friendly analytics** (no cookies, hashed visitors, bot filtering)
  is now a headline feature in new shortener launches.
- **AI/agent access** (API keys, MCP servers, webhooks) appears in the newest
  launches — LinkForge ships REST API + tokens + signed webhooks from day one.
- **Bangladesh angle:** teachers, coaching centers, Facebook shops and
  freelancers share links and printed QR codes daily, mostly from phones, and
  card payments for foreign SaaS are painful. A free self-hosted tool with a
  Bangla UI toggle fits exactly.

## Why now

Free-plan caps tightened across the category in 2026 (Bitly free links now
interstitial; analytics retention is the main upsell lever). The replacement
moment is when a user hits the cap mid-campaign. LinkForge removes the cap
and the bill at the same time.

## Sources

- Bitly vs Linktree comparison and pricing, bitly.com/blog (Dec 2026)
- Link-in-bio market roundup with vendor user/view figures, listopedia.io (10 Dec 2026)
- Bitly + Linktree + QR stack cost breakdown, poy.one (8 Dec 2026)
- Open-source Bitly alternatives with stars/health, opensourcealternative.dev,
  opensourceswap.com, hostedsoftware.org (10–14 Dec 2026)
- Product Hunt launches in category, 2026 (UrlShorter, Linq.es, slsh.it,
  Uitly, frwrd.to, BeassistLink, atlaslet, lsg.bio)
- GitHub API star counts for dubinc/dub.link, YOURLS/YOURLS, getshlink/shlink,
  LinkStackOrg/LinkStack, louislam/uptime-kuma, Stirling-Tools/Stirling-PDF
  (2026-12-17)
