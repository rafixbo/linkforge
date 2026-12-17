'use strict';
const { slugify, validSlug, validHandle, sha256, parseCsv, clamp, dayKey, addDays } = require('./util');

const THEMES = ['aurora', 'midnight', 'sunset', 'forest', 'mono', 'candy'];
const BLOCK_TYPES = ['link', 'header', 'text', 'social', 'divider', 'featured'];

function normalizeUrl(input) {
  const raw = String(input || '').trim();
  if (!raw) throw new Error('Destination URL is required');
  if (/^(javascript|data|vbscript|file):/i.test(raw)) throw new Error('That URL scheme is not allowed');
  const withScheme = /^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : 'https://' + raw;
  let url;
  try { url = new URL(withScheme); } catch { throw new Error('Destination is not a valid URL'); }
  if (!['http:', 'https:', 'mailto:', 'tel:'].includes(url.protocol)) throw new Error('Only http, https, mailto and tel links are allowed');
  if ((url.protocol === 'http:' || url.protocol === 'https:') && !url.hostname.includes('.') && url.hostname !== 'localhost')
    throw new Error('Destination host looks incomplete');
  return url.toString();
}
function isPrivateHost(hostname) {
  const h = String(hostname || '').toLowerCase();
  if (h === 'localhost' || h.endsWith('.local') || h.endsWith('.internal')) return true;
  const m = h.match(/^(\d+)\.(\d+)\.(\d+)\.(\d+)$/);
  if (!m) return h === '::1' || h.startsWith('fe80:') || h.startsWith('fc') || h.startsWith('fd');
  const [a, b] = [Number(m[1]), Number(m[2])];
  return a === 10 || a === 127 || a === 0 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168) || (a === 169 && b === 254);
}
function applyUtm(urlString, utm = {}) {
  const url = new URL(urlString);
  for (const key of ['source', 'medium', 'campaign', 'term', 'content']) {
    const v = String(utm[key] || '').trim();
    if (v) url.searchParams.set('utm_' + key, v.slice(0, 120));
  }
  return url.toString();
}
function cleanTags(tags) {
  const list = Array.isArray(tags) ? tags : String(tags || '').split(',');
  return [...new Set(list.map(t => slugify(t, 32)).filter(Boolean))].slice(0, 12);
}
function validateLinkInput(input = {}, existingSlugs = new Set()) {
  const destination = normalizeUrl(input.destination || input.url);
  let slug = String(input.slug || '').trim().toLowerCase();
  if (slug && !validSlug(slug)) throw new Error('Slug must be 2-64 chars: lowercase letters, numbers, - or _ (and not reserved)');
  if (slug && existingSlugs.has(slug)) throw new Error('That slug is already taken');
  const variants = Array.isArray(input.variants) ? input.variants.slice(0, 6).map(v => ({
    url: normalizeUrl(v.url), weight: clamp(v.weight, 1, 100, 50), label: String(v.label || '').slice(0, 60),
  })) : [];
  const rules = {};
  for (const key of ['ios', 'android', 'desktop']) if (input.rules && input.rules[key]) rules[key] = normalizeUrl(input.rules[key]);
  if (input.rules && input.rules.languages && typeof input.rules.languages === 'object') {
    rules.languages = {};
    for (const [lang, u] of Object.entries(input.rules.languages).slice(0, 8))
      if (/^[a-z]{2}(-[a-z]{2})?$/i.test(lang)) rules.languages[lang.toLowerCase()] = normalizeUrl(u);
  }
  return {
    title: String(input.title || '').trim().slice(0, 120) || new URL(destination).hostname,
    destination, slug, tags: cleanTags(input.tags),
    campaign: slugify(input.campaign || '', 48),
    utm: input.utm && typeof input.utm === 'object' ? Object.fromEntries(['source','medium','campaign','term','content'].map(k => [k, String(input.utm[k] || '').slice(0, 120)])) : {},
    expiresAt: input.expiresAt ? new Date(input.expiresAt).toISOString() : null,
    startsAt: input.startsAt ? new Date(input.startsAt).toISOString() : null,
    maxClicks: input.maxClicks ? clamp(input.maxClicks, 1, 100000000, null) : null,
    password: input.password ? String(input.password) : '',
    oneTime: !!input.oneTime, variants, rules,
    domain: String(input.domain || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '').slice(0, 120),
    notes: String(input.notes || '').slice(0, 500),
  };
}
function linkState(link, now = new Date()) {
  if (!link || link.deletedAt) return 'deleted';
  if (link.disabled) return 'disabled';
  if (link.startsAt && new Date(link.startsAt) > now) return 'scheduled';
  if (link.expiresAt && new Date(link.expiresAt) <= now) return 'expired';
  if (link.maxClicks && (link.clickCount || 0) >= link.maxClicks) return 'exhausted';
  if (link.oneTime && link.burnedAt) return 'burned';
  return 'active';
}
function parseUserAgent(ua = '') {
  const s = String(ua);
  const bot = /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|whatsapp|telegram|discord|slack|preview|headless|curl|wget|python-requests/i.test(s);
  let os = 'Other';
  if (/iphone|ipad|ipod/i.test(s)) os = 'iOS'; else if (/android/i.test(s)) os = 'Android';
  else if (/windows/i.test(s)) os = 'Windows'; else if (/mac os|macintosh/i.test(s)) os = 'macOS';
  else if (/linux/i.test(s)) os = 'Linux';
  let browser = 'Other';
  if (/edg\//i.test(s)) browser = 'Edge'; else if (/opr\/|opera/i.test(s)) browser = 'Opera';
  else if (/firefox/i.test(s)) browser = 'Firefox'; else if (/chrome|crios/i.test(s)) browser = 'Chrome';
  else if (/safari/i.test(s)) browser = 'Safari';
  const device = /ipad|tablet/i.test(s) ? 'Tablet' : /mobile|iphone|android/i.test(s) ? 'Mobile' : 'Desktop';
  return { bot, os, browser, device };
}
function pickDestination(link, ctx = {}) {
  const ua = parseUserAgent(ctx.userAgent || '');
  const rules = link.rules || {};
  if (ua.os === 'iOS' && rules.ios) return { url: rules.ios, via: 'ios-rule' };
  if (ua.os === 'Android' && rules.android) return { url: rules.android, via: 'android-rule' };
  if (ua.device === 'Desktop' && rules.desktop) return { url: rules.desktop, via: 'desktop-rule' };
  const lang = String(ctx.language || '').toLowerCase().split(',')[0].trim();
  if (rules.languages && lang) {
    if (rules.languages[lang]) return { url: rules.languages[lang], via: 'language-rule' };
    const short = lang.split('-')[0];
    if (rules.languages[short]) return { url: rules.languages[short], via: 'language-rule' };
  }
  if (Array.isArray(link.variants) && link.variants.length) {
    const total = link.variants.reduce((a, v) => a + (v.weight || 0), 0) || 1;
    const seed = ctx.seed ?? Math.random();
    let point = seed * total;
    for (const v of link.variants) { point -= v.weight || 0; if (point <= 0) return { url: v.url, via: 'ab-variant', variant: v.label || '' }; }
    const last = link.variants[link.variants.length - 1];
    return { url: last.url, via: 'ab-variant', variant: last.label || '' };
  }
  return { url: applyUtm(link.destination, link.utm || {}), via: 'default' };
}
function visitorHash(ip, ua, day, secret) { return sha256(`${secret}|${day}|${ip || ''}|${ua || ''}`).slice(0, 24); }
function referrerHost(ref) {
  if (!ref) return 'Direct';
  try { return new URL(ref).hostname.replace(/^www\./, ''); } catch { return 'Direct'; }
}
function aggregateClicks(clicks, { days = 30, now = new Date() } = {}) {
  const since = addDays(now, -(days - 1)); const sinceKey = dayKey(since.toISOString());
  const inRange = clicks.filter(c => dayKey(c.at) >= sinceKey);
  const series = [];
  for (let i = days - 1; i >= 0; i--) {
    const key = dayKey(addDays(now, -i).toISOString());
    const dayClicks = inRange.filter(c => dayKey(c.at) === key);
    series.push({ date: key, clicks: dayClicks.length, uniques: new Set(dayClicks.map(c => c.visitor)).size });
  }
  const tally = field => {
    const map = new Map();
    for (const c of inRange) map.set(c[field] || 'Unknown', (map.get(c[field] || 'Unknown') || 0) + 1);
    return [...map.entries()].map(([name, clicks]) => ({ name, clicks })).sort((a, b) => b.clicks - a.clicks).slice(0, 10);
  };
  const total = inRange.length;
  const uniques = new Set(inRange.map(c => c.visitor)).size;
  const qrScans = inRange.filter(c => c.source === 'qr').length;
  const bots = inRange.filter(c => c.bot).length;
  return { total, uniques, qrScans, bots, series, referrers: tally('referrer'), devices: tally('device'), browsers: tally('browser'), os: tally('os'), countries: tally('country'), variants: tally('variant') };
}
function validatePageInput(input = {}) {
  const handle = String(input.handle || '').trim().toLowerCase();
  if (!validHandle(handle)) throw new Error('Handle must be 2-40 chars: lowercase letters, numbers, . _ or -');
  const blocks = (Array.isArray(input.blocks) ? input.blocks : []).slice(0, 60).map((b, i) => {
    const type = BLOCK_TYPES.includes(b.type) ? b.type : 'link';
    return {
      id: String(b.id || `block-${i + 1}`).slice(0, 40), type,
      title: String(b.title || '').slice(0, 120),
      url: type === 'link' || type === 'social' || type === 'featured' ? normalizeUrl(b.url) : '',
      text: String(b.text || '').slice(0, 300),
      icon: slugify(b.icon || '', 24),
      startsAt: b.startsAt ? new Date(b.startsAt).toISOString() : null,
      endsAt: b.endsAt ? new Date(b.endsAt).toISOString() : null,
      enabled: b.enabled !== false,
    };
  });
  return {
    handle,
    displayName: String(input.displayName || handle).trim().slice(0, 80),
    bio: String(input.bio || '').trim().slice(0, 280),
    theme: THEMES.includes(input.theme) ? input.theme : 'aurora',
    accent: /^#[0-9a-f]{6}$/i.test(input.accent || '') ? input.accent : '#6d28d9',
    avatarText: String(input.avatarText || '').trim().slice(0, 2).toUpperCase(),
    blocks, published: input.published !== false,
  };
}
function visibleBlocks(page, now = new Date()) {
  return (page.blocks || []).filter(b => b.enabled !== false
    && (!b.startsAt || new Date(b.startsAt) <= now)
    && (!b.endsAt || new Date(b.endsAt) > now));
}
function importRows(text, format = 'csv') {
  let records = [];
  if (format === 'json') {
    const parsed = JSON.parse(text);
    records = Array.isArray(parsed) ? parsed : (parsed.links || []);
    return records.map(r => ({
      destination: r.destination || r.url || r.long_url || r.longUrl || '',
      slug: r.slug || r.alias || r.short_url?.split('/').pop() || r.backhalf || '',
      title: r.title || '', tags: r.tags || '', campaign: r.campaign || '',
    })).filter(r => r.destination);
  }
  const rows = parseCsv(text);
  if (!rows.length) return [];
  const header = rows[0].map(h => h.trim().toLowerCase());
  const hasHeader = header.some(h => ['url', 'destination', 'long_url', 'long url', 'slug', 'alias', 'title'].includes(h));
  const idx = name => header.indexOf(name);
  const dataRows = hasHeader ? rows.slice(1) : rows;
  return dataRows.map(r => hasHeader ? {
    destination: r[idx('destination')] || r[idx('url')] || r[idx('long_url')] || r[idx('long url')] || '',
    slug: r[idx('slug')] || r[idx('alias')] || r[idx('backhalf')] || '',
    title: r[idx('title')] || '', tags: r[idx('tags')] || '', campaign: r[idx('campaign')] || '',
  } : { destination: r[0] || '', slug: r[1] || '', title: r[2] || '', tags: r[3] || '', campaign: '' })
    .filter(r => String(r.destination).trim());
}
function bulkParse(text) {
  return String(text || '').split(/\r?\n/).map(l => l.trim()).filter(Boolean).slice(0, 500).map(line => {
    const [destination, slug, title] = line.split('|').map(s => (s || '').trim());
    return { destination, slug: slug || '', title: title || '' };
  });
}
function healthLabel(link) {
  if (!link.health) return 'unchecked';
  if (link.health.ok) return 'healthy';
  return link.health.status ? `http-${link.health.status}` : 'unreachable';
}
module.exports = { THEMES, BLOCK_TYPES, normalizeUrl, isPrivateHost, applyUtm, cleanTags, validateLinkInput, linkState, parseUserAgent, pickDestination, visitorHash, referrerHost, aggregateClicks, validatePageInput, visibleBlocks, importRows, bulkParse, healthLabel };
