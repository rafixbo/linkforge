'use strict';
/* LinkForge frontend: landing, dashboard, links, analytics, bio pages, QR studio.
   Talks to the LinkForge API; on static hosting (or ?demo=1) it runs a full
   in-browser demo with seeded data so the GitHub Pages demo is interactive. */
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Number(n || 0).toLocaleString('en-US');
const DEMO = new URLSearchParams(location.search).has('demo') || location.hostname.endsWith('github.io');
const state = { user: null, view: 'dashboard', links: [], pages: [], dashboard: null, lang: localStorage.getItem('lf-lang') || 'en' };

const ICONS = {
  link: '<path d="M10 14a5 5 0 0 0 7.5.5l3-3a5 5 0 0 0-7-7l-1.7 1.7"/><path d="M14 10a5 5 0 0 0-7.5-.5l-3 3a5 5 0 0 0 7 7l1.7-1.7"/>',
  chart: '<path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/>',
  qr: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><path d="M14 14h3v3h-3zM21 14v.01M14 21v.01M18 18h3v3h-3z"/>',
  page: '<rect x="5" y="2" width="14" height="20" rx="3"/><path d="M9 8h6M9 12h6M12 17v.01"/>',
  grid: '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  settings: '<circle cx="12" cy="12" r="3"/><path d="M19 12a7 7 0 0 0-.1-1.2l2-1.6-2-3.4-2.4 1a7 7 0 0 0-2-1.2L14 3h-4l-.5 2.6a7 7 0 0 0-2 1.2l-2.4-1-2 3.4 2 1.6A7 7 0 0 0 5 12c0 .4 0 .8.1 1.2l-2 1.6 2 3.4 2.4-1a7 7 0 0 0 2 1.2L10 21h4l.5-2.6a7 7 0 0 0 2-1.2l2.4 1 2-3.4-2-1.6c.06-.4.1-.8.1-1.2Z"/>',
  copy: '<rect x="9" y="9" width="12" height="12" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  moon: '<path d="M21 12.8A9 9 0 1 1 11.2 3 7 7 0 0 0 21 12.8Z"/>',
  shield: '<path d="M12 22s8-3.6 8-10V5l-8-3-8 3v7c0 6.4 8 10 8 10Z"/><path d="m9 12 2 2 4-4"/>',
  bolt: '<path d="M13 2 4.5 13.5H11L9.5 22 19 10h-6.5L13 2Z"/>',
  globe: '<circle cx="12" cy="12" r="10"/><path d="M2 12h20M12 2a15.3 15.3 0 0 1 0 20 15.3 15.3 0 0 1 0-20Z"/>',
  users: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0M16 5a3.5 3.5 0 0 1 0 6.6M17.5 14.2a6.5 6.5 0 0 1 4 5.8"/>',
  key: '<circle cx="8" cy="15" r="4.5"/><path d="m11.2 11.8 9.3-9.3M17 5l3 3M14 8l2 2"/>',
  webhook: '<path d="M18 16.9a5 5 0 0 0-3.5-6.2M6 16.9a5 5 0 0 1 3.5-6.2M12 4a5 5 0 0 1 5 5"/><circle cx="12" cy="14" r="3"/>',
  download: '<path d="M12 3v12m0 0 4.5-4.5M12 15 7.5 10.5M4 19h16"/>',
  upload: '<path d="M12 15V3m0 0L7.5 7.5M12 3l4.5 4.5M4 19h16"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3m-8 0 1 13h8l1-13"/>',
  edit: '<path d="M17 3a2.8 2.8 0 1 1 4 4L8 20l-5 1 1-5L17 3Z"/>',
  eye: '<path d="M2 12s3.5-7 10-7 10 7 10 7-3.5 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  check: '<path d="m4 12.5 5 5L20 6.5"/>',
  play: '<path d="M7 4.5v15l13-7.5-13-7.5Z"/>',
  book: '<path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20V2H6.5A2.5 2.5 0 0 0 4 4.5v15Z"/><path d="M4 19.5A2.5 2.5 0 0 0 6.5 22H20v-5"/>',
  video: '<rect x="2" y="6" width="13" height="12" rx="2"/><path d="m15 10 7-3.5v11L15 14"/>',
  send: '<path d="m22 2-7 20-4-9-9-4 20-7Z"/><path d="M22 2 11 13"/>',
  youtube: '<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3V9Z"/>',
  heart: '<path d="M12 21s-8-4.8-10.3-9A5.4 5.4 0 0 1 12 6.2 5.4 5.4 0 0 1 22.3 12C20 16.2 12 21 12 21Z"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.3 1.1 6L12 16.9 6.6 19.7l1.1-6L3.2 9.4l6.1-.8L12 3Z"/>',
  logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5 9-5Z"/><path d="m3 13 9 5 9-5"/>',
};
const icon = (name, size = 20) => `<svg class="icon" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name] || ICONS.link}</svg>`;

const I18N = {
  en: { dashboard: 'Dashboard', links: 'Links', pages: 'Bio pages', qr: 'QR studio', campaigns: 'Campaigns', settings: 'Settings', create: 'Create link', signin: 'Sign in', demo: 'Live demo' },
  bn: { dashboard: 'ড্যাশবোর্ড', links: 'লিংক', pages: 'বায়ো পেজ', qr: 'QR স্টুডিও', campaigns: 'ক্যাম্পেইন', settings: 'সেটিংস', create: 'লিংক তৈরি করুন', signin: 'সাইন ইন', demo: 'লাইভ ডেমো' },
};
const t = k => (I18N[state.lang] || I18N.en)[k] || k;

function toast(message, isError = false) {
  const el = document.createElement('div');
  el.className = 'toast' + (isError ? ' error' : ''); el.textContent = message;
  $('#toasts').appendChild(el); setTimeout(() => el.remove(), 4200);
}
async function copyText(text, label = 'Copied') {
  try { await navigator.clipboard.writeText(text); toast(label + ': ' + text); }
  catch { toast(text); }
}

/* ---------- Demo data layer (static hosting) ---------- */
const Demo = {
  data: null,
  init() {
    if (this.data) return;
    try { this.data = JSON.parse(localStorage.getItem('linkforge-demo-v1')); } catch { this.data = null; }
    if (!this.data) {
      const now = Date.now(); let seed = 7; const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
      const mk = (slug, title, destination, tags, campaign) => ({ id: 'lnk-' + slug, slug, title, destination, tags, campaign, utm: {}, variants: [], rules: {}, domain: '', notes: '', disabled: false, oneTime: false, hasPassword: false, clickCount: 0, state: 'active', healthLabel: 'healthy', createdAt: new Date(now - 21 * 864e5).toISOString() });
      const links = [mk('course', 'HSC Physics full course', 'https://example.com/courses/physics', ['study', 'video'], 'winter-launch'),
        mk('notes', 'Free chapter notes PDF', 'https://example.com/notes/physics-chapter-3.pdf', ['study', 'pdf'], 'winter-launch'),
        mk('shop', 'Notebook shop', 'https://example.com/shop', ['shop'], 'store'),
        mk('live', 'Weekly live class', 'https://example.com/live', ['study', 'live'], 'weekly'),
        mk('app', 'Get the app', 'https://example.com/app', ['app'], 'store')];
      const clicks = [];
      const refs = ['youtube.com', 'facebook.com', 'instagram.com', 'Direct', 'google.com'];
      const devs = [['Mobile', 'Android', 'Chrome'], ['Mobile', 'iOS', 'Safari'], ['Desktop', 'Windows', 'Chrome']];
      for (const link of links) for (let d = 29; d >= 0; d--) {
        const count = Math.round((10 + rand() * 26) * (0.6 + rand()));
        for (let i = 0; i < count; i++) {
          const [device, os, browser] = devs[Math.floor(rand() * 3)];
          clicks.push({ linkId: link.id, slug: link.slug, at: new Date(now - d * 864e5).toISOString(), visitor: 'v' + Math.floor(rand() * 800), referrer: refs[Math.floor(rand() * refs.length)], device, os, browser, country: rand() > 0.25 ? 'BD' : 'IN', source: rand() > 0.85 ? 'qr' : 'link', variant: '', bot: false });
          link.clickCount++;
        }
      }
      this.data = { links, clicks, pages: [{ id: 'pg-demo', handle: 'demo', displayName: 'Demo Creator', bio: 'Physics teacher. Free notes, live classes and courses for HSC students.', theme: 'aurora', accent: '#6d28d9', avatarText: 'DC', published: true, blocks: [
        { id: 'b1', type: 'featured', title: 'HSC Physics full course', url: 'https://example.com/courses/physics', text: 'New batch starts this month', icon: 'play', enabled: true },
        { id: 'b2', type: 'link', title: 'Free chapter notes', url: 'https://example.com/notes', text: '', icon: 'book', enabled: true },
        { id: 'b3', type: 'link', title: 'Weekly live class', url: 'https://example.com/live', text: '', icon: 'video', enabled: true },
        { id: 'b4', type: 'header', title: 'Follow along', url: '', text: '', icon: '', enabled: true },
        { id: 'b5', type: 'social', title: 'YouTube', url: 'https://youtube.com', text: '', icon: 'youtube', enabled: true },
        { id: 'b6', type: 'social', title: 'Telegram', url: 'https://t.me', text: '', icon: 'send', enabled: true }] }],
        tokens: [], webhooks: [], domains: [] };
      this.save();
    }
    for (const l of this.data.links) { l.shortUrl = location.origin + location.pathname + '#/r/' + l.slug; l.state = this.linkState(l); }
  },
  linkState(link) {
    if (link.disabled) return 'disabled';
    if (link.oneTime && link.burnedAt) return 'burned';
    if (link.startsAt && new Date(link.startsAt) > new Date()) return 'scheduled';
    if (link.expiresAt && new Date(link.expiresAt) <= new Date()) return 'expired';
    if (link.maxClicks && (link.clickCount || 0) >= link.maxClicks) return 'exhausted';
    return 'active';
  },
  normalizeDestination(input) {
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
  },
  validateSlug(slug) {
    const reserved = ['api', 'app', 'admin', 'login', 'register', 'r', 's', 'bio', 'links', 'pages', 'settings', 'analytics', 'import', 'export'];
    if (!/^[a-z0-9][a-z0-9_-]{1,63}$/.test(slug) || reserved.includes(slug))
      throw new Error('Slug must be 2-64 chars: lowercase letters, numbers, - or _ (and not reserved)');
    return slug;
  },
  save() { try { localStorage.setItem('linkforge-demo-v1', JSON.stringify(this.data)); } catch { /* private mode */ } },
  aggregate(clicks, days = 30) {
    const series = [];
    for (let i = days - 1; i >= 0; i--) {
      const key = new Date(Date.now() - i * 864e5).toISOString().slice(0, 10);
      const day = clicks.filter(c => c.at.slice(0, 10) === key);
      series.push({ date: key, clicks: day.length, uniques: new Set(day.map(c => c.visitor)).size });
    }
    const tally = f => { const m = new Map(); for (const c of clicks) m.set(c[f] || 'Unknown', (m.get(c[f] || 'Unknown') || 0) + 1); return [...m].map(([name, clicks]) => ({ name, clicks })).sort((a, b) => b.clicks - a.clicks).slice(0, 10); };
    return { total: clicks.length, uniques: new Set(clicks.map(c => c.visitor)).size, qrScans: clicks.filter(c => c.source === 'qr').length, bots: 0, series, referrers: tally('referrer'), devices: tally('device'), browsers: tally('browser'), os: tally('os'), countries: tally('country'), variants: [] };
  },
  async handle(method, path, body) {
    this.init();
    const [route, query] = path.split('?'); const params = new URLSearchParams(query || '');
    if (route === '/api/me') return { user: { id: 'demo', name: 'Demo Creator', email: 'demo@linkforge.local', role: 'admin' } };
    if (route === '/api/dashboard') return { totals: { links: this.data.links.length, pages: this.data.pages.length, clicks: this.data.clicks.length, active: this.data.links.length }, analytics: this.aggregate(this.data.clicks, Number(params.get('days') || 30)), topLinks: [...this.data.links].sort((a, b) => b.clickCount - a.clickCount).slice(0, 8) };
    if (route === '/api/links' && method === 'GET') {
      const q = (params.get('q') || '').toLowerCase();
      const tag = params.get('tag') || ''; const campaign = params.get('campaign') || '';
      const sort = params.get('sort') || 'newest';
      let links = this.data.links.filter(l => !q || [l.title, l.slug, l.destination, ...(l.tags || [])].join(' ').toLowerCase().includes(q));
      if (tag) links = links.filter(l => (l.tags || []).includes(tag));
      if (campaign) links = links.filter(l => l.campaign === campaign);
      links = [...links];
      if (sort === 'clicks') links.sort((a, b) => (b.clickCount || 0) - (a.clickCount || 0));
      else if (sort === 'title') links.sort((a, b) => String(a.title).localeCompare(String(b.title)));
      else links.sort((a, b) => String(b.createdAt).localeCompare(String(a.createdAt)));
      for (const l of links) l.state = this.linkState(l);
      return { links, tags: [...new Set(this.data.links.flatMap(l => l.tags || []))], campaigns: [...new Set(this.data.links.map(l => l.campaign).filter(Boolean))] };
    }
    if ((route === '/api/links/bulk' || route === '/api/links/import') && method === 'POST') {
      const rows = route.endsWith('/bulk') ? this.parseBulk(body.text) : this.parseImport(body.text, body.format);
      const created = []; const errors = [];
      for (const row of rows.slice(0, 1000)) {
        try { created.push((await this.handle('POST', '/api/links', row)).link); }
        catch (e) { errors.push({ row, error: e.message }); }
      }
      // Bulk UI accepts an array or a count; import UI expects a count.
      return route.endsWith('/bulk') ? { created, errors } : { created: created.length, errors, links: created };
    }
    if (route === '/api/links' && method === 'POST') {
      const destination = this.normalizeDestination(body.destination || body.url);
      const slug = this.validateSlug(String(body.slug || Math.random().toString(36).slice(2, 8)).trim().toLowerCase());
      if (this.data.links.some(l => l.slug === slug)) throw new Error('That slug is already taken');
      const link = { id: 'lnk-' + slug + Date.now(), slug, title: String(body.title || '').trim() || new URL(destination).hostname, destination, tags: Array.isArray(body.tags) ? body.tags : String(body.tags || '').split(',').map(x => x.trim()).filter(Boolean), campaign: body.campaign || '', utm: body.utm || {}, variants: body.variants || [], rules: body.rules || {}, domain: '', notes: body.notes || '', disabled: !!body.disabled, oneTime: !!body.oneTime, hasPassword: !!body.password, demoPassword: body.password || '', burnedAt: null, clickCount: 0, state: 'active', healthLabel: 'unchecked', createdAt: new Date().toISOString(), shortUrl: location.origin + location.pathname + '#/r/' + slug, expiresAt: body.expiresAt || null, maxClicks: body.maxClicks || null };
      link.state = this.linkState(link);
      this.data.links.unshift(link); this.save(); return { link };
    }
    const linkMatch = route.match(/^\/api\/links\/([^/]+)(\/analytics|\/duplicate|\/health)?$/);
    if (linkMatch) {
      const link = this.data.links.find(l => l.id === linkMatch[1]);
      if (!link) throw new Error('Link not found');
      if (linkMatch[2] === '/analytics') return { link, analytics: this.aggregate(this.data.clicks.filter(c => c.linkId === link.id), Number(params.get('days') || 30)) };
      if (method === 'PATCH') {
        const patch = { ...body };
        if (patch.slug !== undefined) {
          patch.slug = this.validateSlug(String(patch.slug).trim().toLowerCase());
          if (this.data.links.some(l => l.id !== link.id && l.slug === patch.slug)) throw new Error('That slug is already taken');
        }
        if (patch.destination !== undefined) patch.destination = this.normalizeDestination(patch.destination);
        if (patch.password) { patch.hasPassword = true; patch.demoPassword = patch.password; }
        delete patch.password; delete patch.id; delete patch.shortUrl; delete patch.clickCount;
        Object.assign(link, patch);
        link.shortUrl = location.origin + location.pathname + '#/r/' + link.slug;
        link.state = this.linkState(link);
        this.save(); return { link };
      }
      if (method === 'DELETE') { this.data.links = this.data.links.filter(l => l.id !== link.id); this.save(); return { ok: true }; }
      if (linkMatch[2] === '/duplicate') return this.handle('POST', '/api/links', { ...link, slug: '', title: link.title + ' copy' });
      if (linkMatch[2] === '/health') { link.healthLabel = 'healthy'; return { link }; }
      return { link };
    }
    if (route === '/api/pages' && method === 'GET') return { pages: this.data.pages };
    if (route === '/api/pages' && method === 'POST') {
      const handle = String(body.handle || '').trim().toLowerCase();
      if (!/^[a-z0-9][a-z0-9_.-]{1,39}$/.test(handle)) throw new Error('Handle must be 2-40 chars: lowercase letters, numbers, _ . or -');
      if (this.data.pages.some(pg => pg.handle === handle)) throw new Error('That handle is already taken');
      const page = { id: 'pg-' + Date.now(), ...body, handle, displayName: body.displayName || handle, theme: body.theme || 'aurora', accent: body.accent || '#6d28d9', blocks: body.blocks || [], published: body.published !== false };
      this.data.pages.unshift(page); this.save(); return { page };
    }
    const pageMatch = route.match(/^\/api\/pages\/([^/]+)$/);
    if (pageMatch) {
      const page = this.data.pages.find(p => p.id === pageMatch[1]);
      if (!page) throw new Error('Page not found');
      if (method === 'PATCH') {
        const patch = { ...body };
        if (patch.handle !== undefined) {
          patch.handle = String(patch.handle).trim().toLowerCase();
          if (!/^[a-z0-9][a-z0-9_.-]{1,39}$/.test(patch.handle)) throw new Error('Handle must be 2-40 chars: lowercase letters, numbers, _ . or -');
          if (this.data.pages.some(pg => pg.id !== page.id && pg.handle === patch.handle)) throw new Error('That handle is already taken');
        }
        delete patch.id;
        Object.assign(page, patch); this.save(); return { page };
      }
      if (method === 'DELETE') { this.data.pages = this.data.pages.filter(p => p.id !== page.id); this.save(); return { ok: true }; }
      return { page, stats: { views: 1842, uniques: 1204, referrers: [{ name: 'instagram.com', clicks: 842 }, { name: 'youtube.com', clicks: 521 }, { name: 'Direct', clicks: 479 }] } };
    }
    if (route === '/api/public/page') { const page = this.data.pages.find(p => p.handle === String(params.get('handle') || '').toLowerCase() && p.published !== false); if (!page) throw new Error('Page not found'); return { page }; }
    if (route === '/api/tokens' && method === 'GET') return { tokens: this.data.tokens };
    if (route === '/api/tokens' && method === 'POST') { const rec = { id: 'tok-' + Date.now(), name: body.name || 'API token', prefix: 'lf_demo', createdAt: new Date().toISOString() }; this.data.tokens.unshift(rec); this.save(); return { token: 'lf_demo_' + Math.random().toString(36).slice(2, 18), record: rec }; }
    if (route.startsWith('/api/tokens/') && method === 'DELETE') { this.data.tokens = this.data.tokens.filter(tk => tk.id !== route.split('/')[3]); this.save(); return { ok: true }; }
    if (route === '/api/webhooks' && method === 'GET') return { webhooks: this.data.webhooks };
    if (route === '/api/webhooks' && method === 'POST') { const hook = { id: 'wh-' + Date.now(), name: body.name, url: body.url, events: body.events || ['click'], enabled: true, secret: 'demo-secret', lastStatus: null }; this.data.webhooks.unshift(hook); this.save(); return { webhook: hook }; }
    if (route.startsWith('/api/webhooks/') && method === 'DELETE') { this.data.webhooks = this.data.webhooks.filter(w => w.id !== route.split('/')[3]); this.save(); return { ok: true }; }
    if (route === '/api/domains' && method === 'GET') return { domains: this.data.domains };
    if (route === '/api/domains' && method === 'POST') { const d = { id: 'dom-' + Date.now(), host: body.host, verified: false, txtRecord: 'linkforge-verify=demo' }; this.data.domains.unshift(d); this.save(); return { domain: d }; }
    if (route === '/api/admin/users') return { users: [{ id: 'demo', name: 'Demo Creator', email: 'demo@linkforge.local', role: 'admin' }] };
    if (route === '/api/admin/audit') return { audit: [{ at: new Date().toISOString(), actor: 'demo@linkforge.local', action: 'demo.started', detail: 'Static demo data' }] };
    throw new Error('Demo route not available: ' + route);
  },
  parseBulk(text) {
    return String(text || '').split(/\r?\n/).map(line => line.trim()).filter(Boolean).map(line => {
      const [destination, slug, title] = line.split('|').map(s => (s || '').trim());
      return { destination, slug: slug || '', title: title || '' };
    });
  },
  parseImport(text, format = 'csv') {
    const raw = String(text || '').trim();
    if (!raw) return [];
    if (format === 'json' || raw.startsWith('[') || raw.startsWith('{')) {
      let data;
      try { data = JSON.parse(raw); } catch { throw new Error('Import data is not valid JSON'); }
      const rows = Array.isArray(data) ? data : (data.links || []);
      return rows.map(r => ({
        destination: r.destination || r.url || r.long_url || r.longUrl || '',
        slug: r.slug || r.alias || r.backhalf || (r.short_url ? String(r.short_url).split('/').pop() : ''),
        title: r.title || '', tags: r.tags || [], campaign: r.campaign || '',
      })).filter(r => r.destination);
    }
    const parseLine = line => {
      const cells = []; let cell = ''; let quoted = false;
      for (let i = 0; i < line.length; i++) {
        const ch = line[i];
        if (quoted) {
          if (ch === '"' && line[i + 1] === '"') { cell += '"'; i++; }
          else if (ch === '"') quoted = false;
          else cell += ch;
        } else if (ch === '"') quoted = true;
        else if (ch === ',') { cells.push(cell.trim()); cell = ''; }
        else cell += ch;
      }
      cells.push(cell.trim());
      return cells;
    };
    const lines = raw.split(/\r?\n/).filter(line => line.trim());
    if (!lines.length) return [];
    const header = parseLine(lines[0]).map(h => h.toLowerCase());
    const hasHeader = header.some(h => ['url', 'destination', 'long_url', 'long url', 'slug', 'alias', 'title'].includes(h));
    const idx = name => header.indexOf(name);
    const rows = (hasHeader ? lines.slice(1) : lines).map(line => {
      const r = parseLine(line);
      return hasHeader ? {
        destination: r[idx('destination')] || r[idx('url')] || r[idx('long_url')] || r[idx('long url')] || '',
        slug: r[idx('slug')] || r[idx('alias')] || r[idx('backhalf')] || '',
        title: r[idx('title')] || '', tags: r[idx('tags')] || '', campaign: r[idx('campaign')] || '',
      } : { destination: r[0] || '', slug: r[1] || '', title: r[2] || '', tags: r[3] || '', campaign: '' };
    });
    return rows.filter(r => String(r.destination).trim());
  },
  exportData(kind) {
    this.init();
    const csvCell = v => '"' + String(v ?? '').replace(/"/g, '""') + '"';
    const toCsv = rows => rows.map(row => row.map(csvCell).join(',')).join('\n') + '\n';
    if (kind === 'links') return { filename: 'linkforge-links.csv', type: 'text/csv', content: toCsv([['slug', 'title', 'destination', 'tags', 'campaign', 'clicks', 'created_at'], ...this.data.links.map(l => [l.slug, l.title, l.destination, (l.tags || []).join(' '), l.campaign, l.clickCount || 0, l.createdAt])]) };
    if (kind === 'clicks') return { filename: 'linkforge-clicks.csv', type: 'text/csv', content: toCsv([['at', 'slug', 'referrer', 'device', 'os', 'browser', 'country', 'source', 'variant'], ...this.data.clicks.map(c => [c.at, c.slug, c.referrer, c.device, c.os, c.browser, c.country, c.source, c.variant])]) };
    const links = this.data.links.map(({ demoPassword, ...rest }) => rest);
    return { filename: 'linkforge-backup.json', type: 'application/json', content: JSON.stringify({ exportedAt: new Date().toISOString(), links, pages: this.data.pages, clicks: this.data.clicks }, null, 2) };
  },
};
async function api(method, path, body) {
  if (DEMO) return Demo.handle(method, path, body || {});
  const res = await fetch(path, { method, headers: body ? { 'Content-Type': 'application/json' } : {}, body: body ? JSON.stringify(body) : undefined });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || ('Request failed: ' + res.status));
  return data;
}

/* ---------- Shared UI ---------- */
function themeToggle() {
  const dark = document.documentElement.dataset.theme === 'dark';
  return `<button class="icon-btn" data-action="theme" aria-label="Toggle dark mode">${icon(dark ? 'sun' : 'moon')}</button>`;
}
function langToggle() {
  return `<button class="btn small" data-action="lang" aria-label="Switch language">${state.lang === 'en' ? 'বাংলা' : 'English'}</button>`;
}
function brand() { return `<a class="brand" href="#/"><span class="logo-mark">${icon('link', 19)}</span>LinkForge</a>`; }
function modal(html) {
  closeModal();
  const back = document.createElement('div');
  back.className = 'modal-back'; back.id = 'modal-back';
  back.innerHTML = `<div class="modal" role="dialog" aria-modal="true">${html}</div>`;
  back.addEventListener('click', e => { if (e.target === back) closeModal(); });
  document.body.appendChild(back);
  const first = back.querySelector('input,textarea,select,button'); if (first) first.focus();
}
function closeModal() { const m = $('#modal-back'); if (m) m.remove(); }
function barRows(rows) {
  if (!rows || !rows.length) return '<p class="muted">No data yet. Share a link to start collecting clicks.</p>';
  const max = Math.max(...rows.map(r => r.clicks), 1);
  return rows.map(r => `<div class="bar-row"><span>${esc(r.name)}</span><span class="bar-track"><span class="bar-fill" style="display:block;width:${Math.round(r.clicks / max * 100)}%"></span></span><b>${fmt(r.clicks)}</b></div>`).join('');
}
function lineChart(series) {
  if (!series || !series.length) return '<p class="muted">No clicks yet.</p>';
  const w = 720, h = 220, pad = 28;
  const max = Math.max(...series.map(s => s.clicks), 1);
  const x = i => pad + i * (w - pad * 2) / Math.max(series.length - 1, 1);
  const y = v => h - pad - (v / max) * (h - pad * 2);
  const points = series.map((s, i) => `${x(i)},${y(s.clicks)}`).join(' ');
  const area = `${pad},${h - pad} ${points} ${x(series.length - 1)},${h - pad}`;
  return `<div class="chart-wrap"><svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="Clicks over time">
    <defs><linearGradient id="lf-grad" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#6d28d9"/><stop offset="1" stop-color="#db2777"/></linearGradient></defs>
    <polygon points="${area}" fill="url(#lf-grad)" opacity="0.14"/>
    <polyline points="${points}" fill="none" stroke="url(#lf-grad)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>
    ${series.map((s, i) => i % Math.ceil(series.length / 6) === 0 ? `<text x="${x(i)}" y="${h - 6}" font-size="11" fill="currentColor" opacity=".55" text-anchor="middle">${esc(s.date.slice(5))}</text>` : '').join('')}
    <text x="${pad}" y="16" font-size="12" fill="currentColor" opacity=".6">Peak ${fmt(max)} clicks/day</text></svg></div>`;
}
function stateBadge(link) {
  const s = link.state || 'active';
  const cls = s === 'active' ? 'green' : s === 'scheduled' ? 'violet' : 'amber';
  return `<span class="badge ${cls}">${esc(s)}</span>`;
}

/* ---------- Landing ---------- */
function renderLanding() {
  const features = [
    ['link', 'Unlimited short links', 'Custom slugs, bulk creation, campaigns, tags, expiry, password and one-time links. No 5-links-a-month cap.'],
    ['page', 'Link-in-bio pages', 'Beautiful themed pages at your own handle, with scheduled blocks and social icons. Your domain, your brand.'],
    ['qr', 'QR codes that stay editable', 'Branded QR codes point at your short link, so you can re-point them after printing. SVG download included.'],
    ['chart', 'Privacy-friendly analytics', 'Clicks, uniques, referrers, devices and countries without tracking cookies. Bots filtered, data stays yours.'],
    ['target', 'Smart routing', 'Send iOS, Android, desktop and language audiences to different destinations. A/B split test landing pages.'],
    ['shield', 'Safety built in', 'Preview pages with a + suffix, password links, rate limits, private-host blocking and a full audit log.'],
    ['key', 'API, tokens and webhooks', 'REST API with personal tokens and signed click webhooks for your own automations and bots.'],
    ['globe', 'Your domain, your data', 'Self-host on any small server with Docker. Import from CSV or Bitly-style exports, export everything anytime.'],
    ['bolt', 'Zero dependencies', 'One Node.js process, one JSON data file. Starts in seconds, backs up by copying a folder.'],
  ];
  $('#app').innerHTML = `
  <header class="topbar"><div class="topbar-inner">${brand()}<span class="grow"></span>
    <a class="btn ghost" href="#features">Features</a><a class="btn ghost" href="#compare">Compare</a><a class="btn ghost" href="#/bio/demo">Bio demo</a>
    ${langToggle()}${themeToggle()}
    <a class="btn" href="#/login">${t('signin')}</a><a class="btn primary" href="#/app">${t('demo')}</a></div></header>
  <main>
    <section class="hero fade-up">
      <span class="eyebrow">${icon('bolt', 16)} Free and open source · MIT · Self-hosted</span>
      <h1>Own every link<br>you <span class="grad">share</span></h1>
      <p class="lead">Short links, link-in-bio pages, QR codes and click analytics in one app you run yourself. Replace a Bitly + Linktree + QR subscription stack with unlimited links and no monthly bill.</p>
      <form class="shorten-bar" id="hero-shorten">
        <input name="destination" type="text" inputmode="url" placeholder="Paste a long URL to shorten it" aria-label="Long URL" required>
        <button class="btn primary" type="submit">${icon('link', 18)} Shorten</button>
      </form>
      <p class="small muted" id="hero-result">${DEMO ? 'Live demo: links you create here stay in your browser.' : 'Sign in to save links to your workspace.'}</p>
      <div class="stats-row">
        <div><b>70M+</b><span class="muted">link-in-bio users worldwide</span></div>
        <div><b>1.3B</b><span class="muted">bio page views every month</span></div>
        <div><b>$372/yr</b><span class="muted">typical Bitly + Linktree + QR stack</span></div>
        <div><b>$0</b><span class="muted">LinkForge, unlimited</span></div>
      </div>
    </section>
    <section class="section" id="features">
      <h2 style="text-align:center;font-size:2rem">Everything the paid stack does, in one place</h2>
      <p class="muted" style="text-align:center;max-width:640px;margin:0 auto 28px">Creators, teachers, shops, marketers and developers share links every day. LinkForge gives each of them the full toolkit without plan limits.</p>
      <div class="grid cols3">${features.map(([ic, title, text]) => `<article class="card feature-card"><div class="feature-icon">${icon(ic, 24)}</div><h3>${title}</h3><p class="muted">${text}</p></article>`).join('')}</div>
    </section>
    <section class="section" id="compare">
      <h2 style="text-align:center;font-size:2rem">Why people switch</h2>
      <div class="card" style="overflow-x:auto"><table>
        <thead><tr><th></th><th>Bitly</th><th>Linktree</th><th>LinkForge</th></tr></thead>
        <tbody>
          <tr><td><b>Short links</b></td><td>5/month free</td><td>Basic</td><td><b>Unlimited</b></td></tr>
          <tr><td><b>Bio pages</b></td><td>2 free, capped</td><td>Core product</td><td><b>Unlimited, themed</b></td></tr>
          <tr><td><b>QR codes</b></td><td>2/month free</td><td>1 page QR</td><td><b>Unlimited, branded</b></td></tr>
          <tr><td><b>Analytics history</b></td><td>30 days on Core</td><td>Paid tiers</td><td><b>Forever, yours</b></td></tr>
          <tr><td><b>Custom domain</b></td><td>Growth plan</td><td>Premium</td><td><b>Your server</b></td></tr>
          <tr><td><b>Price</b></td><td>From $120/yr</td><td>From $60/yr</td><td><b>Free, MIT</b></td></tr>
        </tbody></table></div>
      <p class="small muted" style="text-align:center">Competitor figures from vendor pricing pages checked December 2026. See docs/RESEARCH.md in the repo for sources.</p>
      <div class="row" style="justify-content:center;margin-top:24px"><a class="btn primary" href="#/app">${icon('bolt', 18)} Open the live demo</a><a class="btn" href="#/bio/demo">${icon('page', 18)} See a bio page</a></div>
    </section>
  </main>
  <footer class="footer">${brand()}<p>LinkForge is open source under the MIT license. Your links, your server, your data.</p></footer>`;
  $('#hero-shorten').addEventListener('submit', async e => {
    e.preventDefault();
    const destination = new FormData(e.target).get('destination');
    try {
      if (!DEMO && !state.user) { location.hash = '#/login'; toast('Sign in first, then shorten unlimited links'); return; }
      const { link } = await api('POST', '/api/links', { destination });
      $('#hero-result').innerHTML = `Your short link: <a href="${esc(link.shortUrl)}"><b>${esc(link.shortUrl)}</b></a> <button class="btn small" data-copy="${esc(link.shortUrl)}">${icon('copy', 15)} Copy</button>`;
      bindCopyButtons();
    } catch (err) { toast(err.message, true); }
  });
  bindChrome();
}
function bindCopyButtons() {
  $$('[data-copy]').forEach(btn => btn.onclick = () => copyText(btn.dataset.copy));
}
function bindChrome() {
  $$('[data-action="theme"]').forEach(btn => btn.onclick = () => {
    const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next; localStorage.setItem('lf-theme', next); route();
  });
  $$('[data-action="lang"]').forEach(btn => btn.onclick = () => {
    state.lang = state.lang === 'en' ? 'bn' : 'en'; localStorage.setItem('lf-lang', state.lang); route();
  });
  bindCopyButtons();
}

/* ---------- Auth ---------- */
function renderAuth(mode = 'login') {
  $('#app').innerHTML = `<main class="card narrow fade-up">
    <div class="row">${brand()}<span class="grow"></span>${themeToggle()}</div>
    <h1>${mode === 'login' ? 'Welcome back' : 'Create your workspace'}</h1>
    <p class="muted">${DEMO ? 'Demo mode: any details work, data stays in your browser.' : 'Unlimited links, bio pages and QR codes. No plan caps.'}</p>
    <form id="auth-form" class="stack">
      ${mode === 'register' ? '<label>Name<input name="name" autocomplete="name" required></label>' : ''}
      <label>Email<input name="email" type="email" autocomplete="email" required value="${DEMO ? 'demo@linkforge.local' : ''}"></label>
      <label>Password<input name="password" type="password" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}" required minlength="8" value="${DEMO ? 'demo1234' : ''}"></label>
      <button class="btn primary" type="submit">${mode === 'login' ? t('signin') : 'Create account'}</button>
    </form>
    <p class="small muted">${mode === 'login' ? 'New here? <a href="#/register">Create an account</a>' : 'Already have an account? <a href="#/login">Sign in</a>'} · <a href="#/">Back home</a></p>
  </main>`;
  bindChrome();
  $('#auth-form').addEventListener('submit', async e => {
    e.preventDefault();
    const data = Object.fromEntries(new FormData(e.target));
    try {
      if (DEMO) { state.user = { name: data.name || 'Demo Creator', email: data.email, role: 'admin' }; }
      else if (mode === 'register') { await api('POST', '/api/auth/register', data); const r = await api('POST', '/api/auth/login', data); state.user = r.user; }
      else { const r = await api('POST', '/api/auth/login', data); state.user = r.user; }
      toast('Welcome, ' + state.user.name);
      location.hash = '#/app';
    } catch (err) { toast(err.message, true); }
  });
}

/* ---------- App shell ---------- */
const NAV = [['dashboard', 'grid'], ['links', 'link'], ['pages', 'page'], ['qr', 'qr'], ['campaigns', 'target'], ['settings', 'settings']];
async function renderApp(view = 'dashboard') {
  if (!state.user) {
    try { state.user = (await api('GET', '/api/me')).user; }
    catch { location.hash = '#/login'; return; }
  }
  state.view = view;
  $('#app').innerHTML = `<div class="shell">
    <aside class="sidebar">${brand()}
      <div style="height:14px"></div>
      ${NAV.map(([v, ic]) => `<button class="nav-item ${view === v ? 'active' : ''}" data-nav="${v}">${icon(ic)}<span>${t(v)}</span></button>`).join('')}
      <span class="grow"></span>
      <div class="side-foot stack">
        <div class="row">${langToggle()}${themeToggle()}</div>
        <div class="small muted">${esc(state.user.name)}<br>${esc(state.user.email)}</div>
        <button class="nav-item" data-action="logout">${icon('logout')}<span>Sign out</span></button>
      </div>
    </aside>
    <main class="main" id="main"><div class="skeleton" style="height:120px"></div><div class="skeleton" style="height:220px;margin-top:16px"></div></main>
  </div>`;
  $$('[data-nav]').forEach(btn => btn.onclick = () => { location.hash = '#/app/' + btn.dataset.nav; });
  $('[data-action="logout"]').onclick = async () => { if (!DEMO) await api('POST', '/api/auth/logout').catch(() => {}); state.user = null; location.hash = '#/'; };
  bindChrome();
  try {
    if (view === 'dashboard') await viewDashboard();
    else if (view === 'links') await viewLinks();
    else if (view === 'pages') await viewPages();
    else if (view === 'qr') viewQr();
    else if (view === 'campaigns') await viewCampaigns();
    else if (view === 'settings') await viewSettings();
  } catch (err) { $('#main').innerHTML = `<div class="card empty"><h2>Something went wrong</h2><p>${esc(err.message)}</p></div>`; }
}
async function viewDashboard() {
  const data = await api('GET', '/api/dashboard?days=30');
  state.dashboard = data;
  const a = data.analytics;
  $('#main').innerHTML = `<div class="fade-up">
    <div class="row"><div class="grow"><h1>${t('dashboard')}</h1><p class="muted">Every click across your links, last 30 days. No tracking cookies.</p></div>
    <button class="btn primary" data-action="new-link">${icon('plus', 18)} ${t('create')}</button></div>
    <div class="grid cols4">
      <div class="card stat-card"><span class="muted">Total clicks</span><br><b>${fmt(a.total)}</b><br><span class="delta">${fmt(a.uniques)} unique visitors</span></div>
      <div class="card stat-card"><span class="muted">Active links</span><br><b>${fmt(data.totals.active)}</b><br><span class="muted small">of ${fmt(data.totals.links)} total</span></div>
      <div class="card stat-card"><span class="muted">QR scans</span><br><b>${fmt(a.qrScans)}</b><br><span class="muted small">from printed codes</span></div>
      <div class="card stat-card"><span class="muted">Bio pages</span><br><b>${fmt(data.totals.pages)}</b><br><span class="muted small">published handles</span></div>
    </div>
    <div class="card" style="margin-top:16px"><h2>Clicks over time</h2>${lineChart(a.series)}</div>
    <div class="grid cols3" style="margin-top:16px">
      <div class="card"><h3>Top referrers</h3>${barRows(a.referrers)}</div>
      <div class="card"><h3>Devices</h3>${barRows(a.devices)}</div>
      <div class="card"><h3>Countries</h3>${barRows(a.countries)}</div>
    </div>
    <div class="card" style="margin-top:16px"><div class="row"><h2 class="grow">Top links</h2><a class="btn small" href="#/app/links">View all</a></div>
      <div class="stack">${data.topLinks.map(linkRow).join('') || '<p class="muted">No links yet.</p>'}</div></div>
  </div>`;
  bindLinkActions();
}
function linkRow(link) {
  const host = (() => { try { return new URL(link.destination).hostname.replace(/^www\./, ''); } catch { return link.destination; } })();
  return `<article class="link-row">
    <span class="link-favicon" aria-hidden="true">${esc((link.title || host || 'L').slice(0, 1).toUpperCase())}</span>
    <div class="grow" style="min-width:0">
      <div class="row" style="gap:8px"><b>${esc(link.title)}</b>${stateBadge(link)}${link.hasPassword ? `<span class="badge">${icon('key', 13)} password</span>` : ''}</div>
      <div><a class="slug" href="${esc(link.shortUrl)}" target="_blank" rel="noopener">/${esc(link.slug)}</a> <span class="dest">→ ${esc(link.destination)}</span></div>
      <div class="small muted">${(link.tags || []).map(tag => `<span class="badge">#${esc(tag)}</span>`).join(' ')} ${link.campaign ? `<span class="badge violet">${esc(link.campaign)}</span>` : ''}</div>
    </div>
    <div style="text-align:right"><b>${fmt(link.clickCount)}</b><br><span class="small muted">clicks</span></div>
    <div class="row" style="gap:6px">
      <button class="icon-btn" data-copy="${esc(link.shortUrl)}" aria-label="Copy short link">${icon('copy', 18)}</button>
      <button class="icon-btn" data-qr="${esc(link.id)}" aria-label="QR code">${icon('qr', 18)}</button>
      <button class="icon-btn" data-analytics="${esc(link.id)}" aria-label="Analytics">${icon('chart', 18)}</button>
      <button class="icon-btn" data-edit="${esc(link.id)}" aria-label="Edit link">${icon('edit', 18)}</button>
    </div>
  </article>`;
}
async function viewLinks() {
  const data = await api('GET', '/api/links');
  state.links = data.links;
  $('#main').innerHTML = `<div class="fade-up">
    <div class="row"><div class="grow"><h1>${t('links')}</h1><p class="muted">${fmt(data.links.length)} links · unlimited, forever yours.</p></div>
      <button class="btn" data-action="bulk">${icon('layers', 18)} Bulk</button>
      <button class="btn" data-action="import">${icon('upload', 18)} Import</button>
      <button class="btn primary" data-action="new-link">${icon('plus', 18)} ${t('create')}</button></div>
    <div class="toolbar">
      <div class="search"><input id="link-search" type="search" placeholder="Search title, slug, destination or tag" aria-label="Search links"></div>
      <select id="link-sort" aria-label="Sort links" style="width:auto"><option value="newest">Newest</option><option value="clicks">Most clicks</option><option value="title">Title A-Z</option></select>
      <select id="link-tag" aria-label="Filter by tag" style="width:auto"><option value="">All tags</option>${data.tags.map(tag => `<option>${esc(tag)}</option>`).join('')}</select>
    </div>
    <div class="stack" id="link-list">${data.links.map(linkRow).join('') || emptyState('link', 'No links yet', 'Create your first short link and share it anywhere.')}</div>
  </div>`;
  const refresh = async () => {
    const q = encodeURIComponent($('#link-search').value);
    const sort = $('#link-sort').value; const tag = encodeURIComponent($('#link-tag').value);
    const fresh = await api('GET', `/api/links?q=${q}&sort=${sort}&tag=${tag}`);
    state.links = fresh.links;
    $('#link-list').innerHTML = fresh.links.map(linkRow).join('') || emptyState('search', 'Nothing matches', 'Try a different search or tag.');
    bindLinkActions();
  };
  $('#link-search').addEventListener('input', () => refresh().catch(e => toast(e.message, true)));
  $('#link-sort').addEventListener('change', refresh);
  $('#link-tag').addEventListener('change', refresh);
  $('[data-action="bulk"]').onclick = bulkModal;
  $('[data-action="import"]').onclick = importModal;
  bindLinkActions();
}
function emptyState(ic, title, text) {
  return `<div class="card empty"><div class="feature-icon">${icon(ic, 30)}</div><h2>${esc(title)}</h2><p>${esc(text)}</p></div>`;
}
function bindLinkActions() {
  bindCopyButtons();
  const newBtn = $('[data-action="new-link"]'); if (newBtn) newBtn.onclick = () => linkModal();
  $$('[data-edit]').forEach(btn => btn.onclick = () => {
    const link = state.links.find(l => l.id === btn.dataset.edit) || (state.dashboard?.topLinks || []).find(l => l.id === btn.dataset.edit);
    if (link) linkModal(link);
  });
  $$('[data-qr]').forEach(btn => btn.onclick = () => {
    const link = state.links.find(l => l.id === btn.dataset.qr) || (state.dashboard?.topLinks || []).find(l => l.id === btn.dataset.qr);
    if (link) qrModal(link);
  });
  $$('[data-analytics]').forEach(btn => btn.onclick = () => analyticsModal(btn.dataset.analytics));
}
function linkModal(link = null) {
  const v = link || {};
  modal(`<div class="row"><h2 class="grow">${link ? 'Edit link' : 'Create short link'}</h2><button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
  <form id="link-form" class="stack">
    <label>Destination URL<input name="destination" required placeholder="https://example.com/your-long-page" value="${esc(v.destination || '')}"></label>
    <div class="grid cols2">
      <label>Custom slug <span class="hint">blank = random</span><input name="slug" placeholder="my-link" value="${esc(v.slug || '')}" pattern="[a-z0-9][a-z0-9_-]{1,63}"></label>
      <label>Title<input name="title" placeholder="Campaign landing page" value="${esc(v.title || '')}"></label>
    </div>
    <div class="grid cols2">
      <label>Tags <span class="hint">comma separated</span><input name="tags" value="${esc((v.tags || []).join(', '))}" placeholder="study, video"></label>
      <label>Campaign<input name="campaign" value="${esc(v.campaign || '')}" placeholder="winter-launch"></label>
    </div>
    <details><summary><b>UTM builder</b> <span class="muted small">tracking parameters added on redirect</span></summary>
      <div class="grid cols3" style="margin-top:12px">
        <label>Source<input name="utm_source" value="${esc(v.utm?.source || '')}" placeholder="youtube"></label>
        <label>Medium<input name="utm_medium" value="${esc(v.utm?.medium || '')}" placeholder="video"></label>
        <label>Campaign<input name="utm_campaign" value="${esc(v.utm?.campaign || '')}" placeholder="winter"></label>
      </div></details>
    <details><summary><b>Smart routing and limits</b></summary>
      <div class="stack" style="margin-top:12px">
        <div class="grid cols2">
          <label>iOS destination<input name="rule_ios" value="${esc(v.rules?.ios || '')}" placeholder="App Store URL"></label>
          <label>Android destination<input name="rule_android" value="${esc(v.rules?.android || '')}" placeholder="Play Store URL"></label>
        </div>
        <div class="grid cols3">
          <label>Expires at<input name="expiresAt" type="datetime-local" value="${v.expiresAt ? esc(v.expiresAt.slice(0, 16)) : ''}"></label>
          <label>Max clicks<input name="maxClicks" type="number" min="1" value="${esc(v.maxClicks || '')}"></label>
          <label>Password <span class="hint">${link?.hasPassword ? 'set; blank keeps it' : 'optional'}</span><input name="password" type="password" autocomplete="new-password"></label>
        </div>
        <label class="row" style="font-weight:600"><span class="switch"><input type="checkbox" name="oneTime" ${v.oneTime ? 'checked' : ''}><span></span></span> One-time link (burns after first click)</label>
        ${link ? `<label class="row" style="font-weight:600"><span class="switch"><input type="checkbox" name="disabled" ${v.disabled ? 'checked' : ''}><span></span></span> Disabled</label>` : ''}
      </div></details>
    <div class="row">
      ${link ? `<button class="btn danger" type="button" data-delete>${icon('trash', 17)} Delete</button><button class="btn" type="button" data-duplicate>Duplicate</button><button class="btn" type="button" data-health>Check destination</button>` : ''}
      <span class="grow"></span><button class="btn" type="button" data-close>Cancel</button>
      <button class="btn primary" type="submit">${link ? 'Save changes' : 'Create link'}</button>
    </div>
  </form>`);
  $$('[data-close]').forEach(b => b.onclick = closeModal);
  const del = $('[data-delete]'); if (del) del.onclick = async () => { if (confirm('Delete this link?')) { try { await api('DELETE', '/api/links/' + link.id); closeModal(); toast('Link deleted'); route(); } catch (err) { toast(err.message, true); } } };
  const dup = $('[data-duplicate]'); if (dup) dup.onclick = async () => { try { await api('POST', `/api/links/${link.id}/duplicate`); closeModal(); toast('Link duplicated'); route(); } catch (err) { toast(err.message, true); } };
  const health = $('[data-health]'); if (health) health.onclick = async () => { try { const r = await api('POST', `/api/links/${link.id}/health`); toast('Destination health: ' + r.link.healthLabel); } catch (err) { toast(err.message, true); } };
  $('#link-form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const payload = {
      destination: f.destination, slug: f.slug, title: f.title,
      tags: String(f.tags || '').split(',').map(s => s.trim()).filter(Boolean), campaign: f.campaign,
      utm: { source: f.utm_source, medium: f.utm_medium, campaign: f.utm_campaign },
      rules: { ios: f.rule_ios, android: f.rule_android },
      expiresAt: f.expiresAt ? new Date(f.expiresAt).toISOString() : null,
      maxClicks: f.maxClicks ? Number(f.maxClicks) : null,
      password: f.password || '', oneTime: !!f.oneTime, disabled: !!f.disabled,
      variants: v.variants || [],
    };
    try {
      const result = link ? await api('PATCH', '/api/links/' + link.id, payload) : await api('POST', '/api/links', payload);
      closeModal(); toast((link ? 'Saved: ' : 'Created: ') + result.link.shortUrl); route();
    } catch (err) { toast(err.message, true); }
  });
}
function bulkModal() {
  modal(`<div class="row"><h2 class="grow">Bulk create links</h2><button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
  <p class="muted">One per line: <code>destination | slug | title</code> (slug and title optional). Up to 500 at once.</p>
  <form id="bulk-form" class="stack"><label>Links<textarea name="text" rows="9" required placeholder="https://example.com/a | launch-a | Launch A&#10;https://example.com/b"></textarea></label>
  <div class="row"><span class="grow"></span><button class="btn" type="button" data-close>Cancel</button><button class="btn primary">Create all</button></div></form>`);
  $$('[data-close]').forEach(b => b.onclick = closeModal);
  $('#bulk-form').addEventListener('submit', async e => {
    e.preventDefault();
    try { const r = await api('POST', '/api/links/bulk', { text: new FormData(e.target).get('text') }); closeModal(); toast(`Created ${r.created?.length ?? r.created} links${r.errors?.length ? ', ' + r.errors.length + ' failed' : ''}`); route(); }
    catch (err) { toast(err.message, true); }
  });
}
function importModal() {
  modal(`<div class="row"><h2 class="grow">Import links</h2><button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
  <p class="muted">Paste CSV (with url/destination, slug, title columns) or JSON. Bitly-style exports work.</p>
  <form id="import-form" class="stack">
    <label>Format<select name="format"><option value="csv">CSV</option><option value="json">JSON</option></select></label>
    <label>Data<textarea name="text" rows="9" required placeholder="url,slug,title&#10;https://example.com,hello,Hello page"></textarea></label>
    <div class="row"><span class="grow"></span><button class="btn" type="button" data-close>Cancel</button><button class="btn primary">Import</button></div></form>`);
  $$('[data-close]').forEach(b => b.onclick = closeModal);
  $('#import-form').addEventListener('submit', async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    try { const r = await api('POST', '/api/links/import', f); closeModal(); toast(`Imported ${r.created} links`); route(); }
    catch (err) { toast(err.message, true); }
  });
}
function qrModal(link) {
  const target = link.shortUrl + (link.shortUrl.includes('?') ? '&' : '?') + 'src=qr';
  modal(`<div class="row"><h2 class="grow">QR code · /${esc(link.slug)}</h2><button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
  <div class="grid cols2">
    <div class="qr-preview" id="qr-preview"></div>
    <div class="stack">
      <p class="muted">This code points at your short link, so you can change the destination anytime — even after printing.</p>
      <label>Foreground<input type="color" id="qr-fg" value="#111827"></label>
      <label>Background<input type="color" id="qr-bg" value="#ffffff"></label>
      <label>Center letters <span class="hint">up to 2, optional</span><input id="qr-logo" maxlength="2" placeholder="LF"></label>
      <div class="row"><button class="btn primary" id="qr-download">${icon('download', 17)} Download SVG</button>
      <button class="btn" data-copy="${esc(link.shortUrl)}">${icon('copy', 17)} Copy link</button></div>
      <p class="small muted">Scans are counted separately in analytics.</p>
    </div>
  </div>`);
  const draw = () => { $('#qr-preview').innerHTML = window.LinkForgeQR.qrSvg(target, { size: 520, fg: $('#qr-fg').value, bg: $('#qr-bg').value, logoText: $('#qr-logo').value }); };
  ['qr-fg', 'qr-bg', 'qr-logo'].forEach(idName => $('#' + idName).addEventListener('input', draw));
  draw(); bindCopyButtons();
  $$('[data-close]').forEach(b => b.onclick = closeModal);
  $('#qr-download').onclick = () => {
    const svg = window.LinkForgeQR.qrSvg(target, { size: 1024, fg: $('#qr-fg').value, bg: $('#qr-bg').value, logoText: $('#qr-logo').value });
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' })); a.download = link.slug + '-qr.svg'; a.click();
  };
}
async function analyticsModal(linkId) {
  modal('<div class="skeleton" style="height:280px"></div>');
  try {
    const { link, analytics: a } = await api('GET', `/api/links/${linkId}/analytics?days=30`);
    modal(`<div class="row"><div class="grow"><h2>${esc(link.title)}</h2><p class="muted">/${esc(link.slug)} · ${fmt(a.total)} clicks · ${fmt(a.uniques)} uniques · ${fmt(a.qrScans)} QR scans (30 days)</p></div>
    <button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
    ${lineChart(a.series)}
    <div class="grid cols3" style="margin-top:14px">
      <div><h3>Referrers</h3>${barRows(a.referrers)}</div>
      <div><h3>Devices</h3>${barRows(a.devices)}</div>
      <div><h3>Browsers</h3>${barRows(a.browsers)}</div>
    </div>`);
    $$('[data-close]').forEach(b => b.onclick = closeModal);
  } catch (err) { closeModal(); toast(err.message, true); }
}

async function viewPages() {
  const data = await api('GET', '/api/pages');
  state.pages = data.pages;
  $('#main').innerHTML = `<div class="fade-up">
    <div class="row"><div class="grow"><h1>${t('pages')}</h1><p class="muted">One handle for everything you share. Themes, scheduled blocks, social icons.</p></div>
    <button class="btn primary" data-action="new-page">${icon('plus', 18)} New page</button></div>
    <div class="grid cols3">${data.pages.map(page => `<article class="card">
      <div class="bio-avatar" style="width:64px;height:64px;font-size:1.3rem;margin:0 0 12px;background:linear-gradient(135deg,${esc(page.accent)},#db2777)">${esc(page.avatarText || page.displayName.slice(0, 2).toUpperCase())}</div>
      <h3>${esc(page.displayName)}</h3><p class="muted small">@${esc(page.handle)} · ${esc(page.theme)} theme · ${(page.blocks || []).length} blocks</p>
      <p class="muted">${esc(page.bio || '')}</p>
      <div class="row"><a class="btn small" href="#/bio/${esc(page.handle)}" target="_blank" rel="noopener">${icon('eye', 15)} Preview</a>
      <button class="btn small" data-copy="${esc(location.origin + location.pathname + '#/bio/' + page.handle)}">${icon('copy', 15)} Copy</button>
      <button class="btn small" data-edit-page="${esc(page.id)}">${icon('edit', 15)} Edit</button></div>
    </article>`).join('') || emptyState('page', 'No bio pages yet', 'Create a page and put one link in every social profile.')}</div>
  </div>`;
  $('[data-action="new-page"]').onclick = () => pageModal();
  $$('[data-edit-page]').forEach(btn => btn.onclick = () => pageModal(state.pages.find(p => p.id === btn.dataset.editPage)));
  bindCopyButtons();
}
function pageModal(page = null) {
  const v = page || { blocks: [{ type: 'link', title: '', url: '', icon: 'link', enabled: true }] };
  modal(`<div class="row"><h2 class="grow">${page ? 'Edit bio page' : 'New bio page'}</h2><button class="icon-btn" data-close aria-label="Close">${icon('x')}</button></div>
  <form id="page-form" class="stack">
    <div class="grid cols2">
      <label>Handle<input name="handle" required placeholder="yourname" value="${esc(v.handle || '')}" pattern="[a-z0-9][a-z0-9_.-]{1,39}"></label>
      <label>Display name<input name="displayName" value="${esc(v.displayName || '')}" placeholder="Your Name"></label>
    </div>
    <label>Bio<textarea name="bio" rows="2" maxlength="280" placeholder="What you do, in one line">${esc(v.bio || '')}</textarea></label>
    <div class="grid cols3">
      <label>Theme<select name="theme">${['aurora', 'midnight', 'sunset', 'forest', 'mono', 'candy'].map(th => `<option ${v.theme === th ? 'selected' : ''}>${th}</option>`).join('')}</select></label>
      <label>Accent<input name="accent" type="color" value="${esc(v.accent || '#6d28d9')}"></label>
      <label>Avatar letters<input name="avatarText" maxlength="2" value="${esc(v.avatarText || '')}" placeholder="AB"></label>
    </div>
    <div><div class="row"><h3 class="grow">Blocks</h3><button class="btn small" type="button" id="add-block">${icon('plus', 15)} Add block</button></div>
    <div class="stack" id="blocks"></div></div>
    <div class="row">${page ? `<button class="btn danger" type="button" data-delete>${icon('trash', 17)} Delete page</button>` : ''}
      <span class="grow"></span><button class="btn" type="button" data-close>Cancel</button>
      <button class="btn primary">${page ? 'Save page' : 'Create page'}</button></div>
  </form>`);
  const blocksEl = $('#blocks');
  const blockRow = (b = {}) => {
    const row = document.createElement('div');
    row.className = 'card'; row.style.padding = '14px';
    row.innerHTML = `<div class="grid cols2">
      <label>Type<select data-f="type">${['link', 'featured', 'header', 'text', 'social', 'divider'].map(tp => `<option ${b.type === tp ? 'selected' : ''}>${tp}</option>`).join('')}</select></label>
      <label>Icon<select data-f="icon">${['link', 'play', 'book', 'video', 'send', 'youtube', 'heart', 'star', 'globe'].map(ic => `<option ${b.icon === ic ? 'selected' : ''}>${ic}</option>`).join('')}</select></label>
      <label>Title<input data-f="title" value="${esc(b.title || '')}" placeholder="Block title"></label>
      <label>URL<input data-f="url" value="${esc(b.url || '')}" placeholder="https://..."></label>
      <label>Subtitle <span class="hint">optional</span><input data-f="text" value="${esc(b.text || '')}" placeholder="Small line under the title"></label>
    </div>
    <div class="row" style="margin-top:8px"><label class="row" style="font-weight:600"><span class="switch"><input type="checkbox" data-f="enabled" ${b.enabled !== false ? 'checked' : ''}><span></span></span> Visible</label>
    <span class="grow"></span><button class="btn small" type="button" data-up>Move up</button><button class="btn small danger" type="button" data-remove>Remove</button></div>`;
    row.querySelector('[data-remove]').onclick = () => row.remove();
    row.querySelector('[data-up]').onclick = () => { if (row.previousElementSibling) blocksEl.insertBefore(row, row.previousElementSibling); };
    blocksEl.appendChild(row);
  };
  (v.blocks || []).forEach(blockRow);
  $('#add-block').onclick = () => blockRow({ type: 'link', enabled: true });
  $$('[data-close]').forEach(b => b.onclick = closeModal);
  const del = $('[data-delete]'); if (del) del.onclick = async () => { if (confirm('Delete this page?')) { await api('DELETE', '/api/pages/' + page.id); closeModal(); toast('Page deleted'); route(); } };
  $('#page-form').addEventListener('submit', async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    const blocks = $$('#blocks > .card').map(row => ({
      type: row.querySelector('[data-f="type"]').value,
      icon: row.querySelector('[data-f="icon"]').value,
      title: row.querySelector('[data-f="title"]').value,
      url: row.querySelector('[data-f="url"]').value,
      text: row.querySelector('[data-f="text"]').value,
      enabled: row.querySelector('[data-f="enabled"]').checked,
    })).filter(b => b.type === 'divider' || b.title || b.url);
    const payload = { handle: f.handle, displayName: f.displayName, bio: f.bio, theme: f.theme, accent: f.accent, avatarText: f.avatarText, blocks, published: true };
    try {
      if (page) await api('PATCH', '/api/pages/' + page.id, payload); else await api('POST', '/api/pages', payload);
      closeModal(); toast('Bio page saved: @' + payload.handle); route();
    } catch (err) { toast(err.message, true); }
  });
}
function viewQr() {
  $('#main').innerHTML = `<div class="fade-up">
    <h1>${t('qr')}</h1><p class="muted">Generate a QR code for any text or URL. For trackable codes, create a short link first and use its QR button — scans then appear in analytics.</p>
    <div class="grid cols2">
      <div class="card stack">
        <label>Text or URL<textarea id="qr-text" rows="3" placeholder="https://example.com">https://example.com</textarea></label>
        <div class="grid cols3">
          <label>Foreground<input type="color" id="qr-fg" value="#111827"></label>
          <label>Background<input type="color" id="qr-bg" value="#ffffff"></label>
          <label>Center letters<input id="qr-logo" maxlength="2" placeholder="LF"></label>
        </div>
        <div class="row"><button class="btn primary" id="qr-download">${icon('download', 17)} Download SVG</button>
        <button class="btn" id="qr-png">${icon('download', 17)} Download PNG</button></div>
        <p class="small muted">Generated locally in your browser. Nothing is uploaded.</p>
      </div>
      <div class="qr-preview" id="qr-preview"></div>
    </div></div>`;
  const draw = () => {
    try { $('#qr-preview').innerHTML = window.LinkForgeQR.qrSvg($('#qr-text').value || ' ', { size: 520, fg: $('#qr-fg').value, bg: $('#qr-bg').value, logoText: $('#qr-logo').value }); }
    catch (e) { $('#qr-preview').innerHTML = `<p class="muted">${esc(e.message)}</p>`; }
  };
  ['qr-text', 'qr-fg', 'qr-bg', 'qr-logo'].forEach(idName => $('#' + idName).addEventListener('input', draw));
  draw();
  const svgText = () => window.LinkForgeQR.qrSvg($('#qr-text').value, { size: 1024, fg: $('#qr-fg').value, bg: $('#qr-bg').value, logoText: $('#qr-logo').value });
  $('#qr-download').onclick = () => { try { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([svgText()], { type: 'image/svg+xml' })); a.download = 'linkforge-qr.svg'; a.click(); } catch (e) { toast(e.message, true); } };
  $('#qr-png').onclick = () => {
    try {
      const img = new Image();
      img.onload = () => { const c = document.createElement('canvas'); c.width = c.height = 1024; c.getContext('2d').drawImage(img, 0, 0, 1024, 1024); const a = document.createElement('a'); a.href = c.toDataURL('image/png'); a.download = 'linkforge-qr.png'; a.click(); };
      img.src = URL.createObjectURL(new Blob([svgText()], { type: 'image/svg+xml' }));
    } catch (e) { toast(e.message, true); }
  };
}
async function viewCampaigns() {
  const data = await api('GET', '/api/links');
  state.links = data.links;
  const groups = new Map();
  for (const link of data.links) {
    const key = link.campaign || '(no campaign)';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(link);
  }
  $('#main').innerHTML = `<div class="fade-up"><h1>${t('campaigns')}</h1>
  <p class="muted">Links grouped by campaign, with combined clicks. Tag links with a campaign when creating them.</p>
  <div class="stack">${[...groups.entries()].map(([name, links]) => `<section class="card">
    <div class="row"><h2 class="grow">${esc(name)}</h2><span class="badge violet">${links.length} links</span><b>${fmt(links.reduce((a, l) => a + (l.clickCount || 0), 0))} clicks</b></div>
    <div class="stack" style="margin-top:12px">${links.map(linkRow).join('')}</div></section>`).join('') || emptyState('target', 'No campaigns yet', 'Create links with a campaign name to group them here.')}</div></div>`;
  bindLinkActions();
}
async function viewSettings() {
  const [tokens, webhooks, domains] = await Promise.all([api('GET', '/api/tokens'), api('GET', '/api/webhooks'), api('GET', '/api/domains')]);
  let adminHtml = '';
  if (state.user.role === 'admin') {
    try {
      const [users, audit] = await Promise.all([api('GET', '/api/admin/users'), api('GET', '/api/admin/audit')]);
      adminHtml = `<div class="card"><h2>Admin</h2><h3>Users</h3>
        ${users.users.map(u => `<div class="row" style="padding:8px 0;border-bottom:1px solid var(--border)"><span class="grow"><b>${esc(u.name)}</b> <span class="muted">${esc(u.email)}</span></span><span class="badge ${u.role === 'admin' ? 'violet' : ''}">${esc(u.role)}</span></div>`).join('')}
        <h3 style="margin-top:18px">Audit log</h3>
        ${audit.audit.slice(0, 12).map(a => `<div class="small" style="padding:5px 0;border-bottom:1px solid var(--border)"><span class="muted">${esc(String(a.at).slice(0, 16).replace('T', ' '))}</span> <b>${esc(a.action)}</b> ${esc(a.detail || '')} <span class="muted">${esc(a.actor)}</span></div>`).join('') || '<p class="muted">No audit entries yet.</p>'}</div>`;
    } catch { /* member view */ }
  }
  $('#main').innerHTML = `<div class="fade-up"><h1>${t('settings')}</h1>
  <div class="grid cols2">
    <div class="card"><h2>API tokens</h2><p class="muted small">Use as <code>Authorization: Bearer &lt;token&gt;</code> with the REST API.</p>
      <form id="token-form" class="row"><input name="name" placeholder="Token name" required style="flex:1"><button class="btn primary">Create</button></form>
      <div id="token-result"></div>
      <div class="stack" style="margin-top:14px">${tokens.tokens.map(tk => `<div class="row"><span class="grow"><b>${esc(tk.name)}</b> <span class="muted small">${esc(tk.prefix)}…</span></span><button class="btn small danger" data-del-token="${esc(tk.id)}">Revoke</button></div>`).join('') || '<p class="muted">No tokens yet.</p>'}</div></div>
    <div class="card"><h2>Webhooks</h2><p class="muted small">Signed POST on click and link.created events.</p>
      <form id="webhook-form" class="stack"><input name="name" placeholder="Name" required><input name="url" placeholder="https://your-server.example/hook" required>
      <button class="btn primary">Add webhook</button></form>
      <div class="stack" style="margin-top:14px">${webhooks.webhooks.map(w => `<div class="row"><span class="grow"><b>${esc(w.name)}</b><br><span class="muted small">${esc(w.url)} · ${w.enabled ? 'enabled' : 'disabled'}${w.lastStatus ? ' · last ' + esc(w.lastStatus) : ''}</span></span><button class="btn small danger" data-del-webhook="${esc(w.id)}">Delete</button></div>`).join('') || '<p class="muted">No webhooks yet.</p>'}</div></div>
    <div class="card"><h2>Custom domains</h2><p class="muted small">Point your domain at this server, add it here, then set the TXT record shown.</p>
      <form id="domain-form" class="row"><input name="host" placeholder="links.yourdomain.com" required style="flex:1"><button class="btn primary">Add</button></form>
      <div class="stack" style="margin-top:14px">${domains.domains.map(d => `<div><b>${esc(d.host)}</b> <span class="badge ${d.verified ? 'green' : 'amber'}">${d.verified ? 'verified' : 'pending'}</span><br><span class="muted small">TXT: <code>${esc(d.txtRecord)}</code></span></div>`).join('') || '<p class="muted">No custom domains yet.</p>'}</div></div>
    <div class="card"><h2>Export your data</h2><p class="muted">Everything is yours. Download anytime, no plan required.</p>
      <div class="stack">
        ${DEMO ? `<button class="btn" data-export="links">${icon('download', 17)} Links CSV</button>
         <button class="btn" data-export="clicks">${icon('download', 17)} Clicks CSV</button>
         <button class="btn" data-export="backup">${icon('download', 17)} Full backup JSON</button>
         <p class="muted small">Demo exports download the data stored in your browser.</p>` :
        `<a class="btn" href="/api/export/links.csv">${icon('download', 17)} Links CSV</a>
         <a class="btn" href="/api/export/clicks.csv">${icon('download', 17)} Clicks CSV</a>
         <a class="btn" href="/api/export/backup.json">${icon('download', 17)} Full backup JSON</a>`}
      </div>
      <h3 style="margin-top:20px">Privacy</h3>
      <p class="muted small">Click analytics store a daily-salted hash of IP + browser, never the raw IP. No tracking cookies on bio pages or redirects. Data lives in one JSON file on your server.</p>
    </div>
    ${adminHtml}
  </div></div>`;
  $('#token-form').addEventListener('submit', async e => {
    e.preventDefault();
    try {
      const r = await api('POST', '/api/tokens', { name: new FormData(e.target).get('name') });
      await renderApp('settings');
      const slot = $('#token-result');
      if (slot) slot.innerHTML = `<div class="card" style="background:var(--green-soft);margin-top:12px"><b>Copy your token now</b><br><code style="word-break:break-all">${esc(r.token)}</code><br><button class="btn small" data-copy="${esc(r.token)}">Copy token</button></div>`;
      bindCopyButtons(); toast('Token created');
    } catch (err) { toast(err.message, true); }
  });
  $('#webhook-form').addEventListener('submit', async e => {
    e.preventDefault(); const f = Object.fromEntries(new FormData(e.target));
    try { await api('POST', '/api/webhooks', { ...f, events: ['click', 'link.created'] }); toast('Webhook added'); route(); } catch (err) { toast(err.message, true); }
  });
  $('#domain-form').addEventListener('submit', async e => {
    e.preventDefault();
    try { await api('POST', '/api/domains', { host: new FormData(e.target).get('host') }); toast('Domain added'); route(); } catch (err) { toast(err.message, true); }
  });
  $$('[data-export]').forEach(b => b.onclick = () => {
    const file = Demo.exportData(b.dataset.export);
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([file.content], { type: file.type }));
    a.download = file.filename; a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
    toast('Export downloaded: ' + file.filename);
  });
  $$('[data-del-token]').forEach(b => b.onclick = async () => { await api('DELETE', '/api/tokens/' + b.dataset.delToken); route(); });
  $$('[data-del-webhook]').forEach(b => b.onclick = async () => { await api('DELETE', '/api/webhooks/' + b.dataset.delWebhook); route(); });
}

/* ---------- Public bio page ---------- */
async function renderBio(handle) {
  try {
    const { page } = await api('GET', '/api/public/page?handle=' + encodeURIComponent(handle));
    if (!DEMO) api('POST', '/api/public/page-view', { handle }).catch(() => {});
    const blocks = (page.blocks || []).filter(b => b.enabled !== false);
    document.title = page.displayName + ' · LinkForge';
    $('#app').innerHTML = `<main class="bio-page bio-theme-${esc(page.theme)}"><div class="bio-inner fade-up">
      <div class="bio-avatar" style="background:linear-gradient(135deg,${esc(page.accent)},#db2777)">${esc(page.avatarText || page.displayName.slice(0, 2).toUpperCase())}</div>
      <h1 style="font-size:1.8rem">${esc(page.displayName)}</h1>
      <p style="opacity:.82">${esc(page.bio || '')}</p>
      ${blocks.map(b => {
        if (b.type === 'header') return `<h2 style="margin:26px 0 4px;font-size:1rem;text-transform:uppercase;letter-spacing:.08em;opacity:.75">${esc(b.title)}</h2>`;
        if (b.type === 'text') return `<p style="opacity:.85">${esc(b.text || b.title)}</p>`;
        if (b.type === 'divider') return '<hr style="border:none;border-top:1px solid currentColor;opacity:.2;margin:22px 0">';
        return `<a class="bio-block" href="${esc(b.url)}" target="_blank" rel="noopener">${icon(b.icon || 'link', 22)}<span class="grow">${esc(b.title)}${b.text ? `<br><span class="small" style="opacity:.75;font-weight:500">${esc(b.text)}</span>` : ''}</span>${b.type === 'featured' ? icon('star', 19) : ''}</a>`;
      }).join('')}
      <p class="small" style="margin-top:36px;opacity:.65">Made with <a href="#/" style="color:inherit;font-weight:800">LinkForge</a> · free and open source</p>
    </div></main>`;
  } catch {
    $('#app').innerHTML = `<main class="card narrow"><h1>Page not found</h1><p class="muted">No bio page exists for @${esc(handle)} yet.</p><a class="btn primary" href="#/">Create yours free</a></main>`;
  }
}


/* ---------- Short-link redirect (#/r/<slug>) ---------- */
async function renderRedirect(slug) {
  document.title = 'Redirecting · LinkForge';
  $('#app').innerHTML = `<main class="card narrow" style="margin:12vh auto;text-align:center"><h1>LinkForge</h1><p class="muted">Opening your link…</p></main>`;
  try {
    let destination = null;
    if (DEMO) {
      Demo.init();
      const link = Demo.data.links.find(l => l.slug === slug.toLowerCase());
      if (!link || Demo.linkState(link) !== 'active') throw new Error('not found');
      if (link.hasPassword) {
        const given = typeof prompt === 'function' ? prompt('This link is password protected. Enter the password:') : '';
        if (!given || (link.demoPassword && given !== link.demoPassword)) throw new Error('password required');
      }
      link.clickCount = (link.clickCount || 0) + 1;
      if (link.oneTime) link.burnedAt = new Date().toISOString();
      link.state = Demo.linkState(link);
      Demo.data.clicks.push({ linkId: link.id, slug: link.slug, at: new Date().toISOString(), visitor: 'demo-visitor', referrer: document.referrer || 'direct', device: /Mobi/.test(navigator.userAgent) ? 'mobile' : 'desktop', os: '', browser: '', country: '', source: location.hash.includes('src=qr') ? 'qr' : 'link', variant: '', bot: false });
      Demo.save();
      destination = link.destination;
    } else {
      destination = location.origin + '/' + encodeURIComponent(slug);
    }
    $('#app').innerHTML = `<main class="card narrow" style="margin:12vh auto;text-align:center"><h1>LinkForge</h1><p class="muted">Redirecting to</p><p style="word-break:break-all"><a href="${esc(destination)}">${esc(destination)}</a></p></main>`;
    setTimeout(() => location.replace(destination), 350);
  } catch (e) {
    $('#app').innerHTML = `<main class="card narrow" style="margin:12vh auto;text-align:center"><h1>Link not found</h1><p class="muted">This short link does not exist, expired, or reached its click limit.</p><a class="btn primary" href="#/">Create yours free</a></main>`;
  }
}

/* ---------- Router ---------- */
function route() {
  const hash = location.hash || '#/';
  if (hash === '#features' || hash === '#compare') {
    renderLanding();
    const target = document.getElementById(hash.slice(1));
    if (target && target.scrollIntoView) target.scrollIntoView({ behavior: 'smooth' });
    return;
  }
  const bioMatch = hash.match(/^#\/bio\/([a-z0-9_.-]+)/i) || location.pathname.match(/^\/@([a-z0-9_.-]+)/i);
  const redirMatch = hash.match(/^#\/r\/([a-z0-9_-]+)/i);
  if (redirMatch) return renderRedirect(redirMatch[1].toLowerCase());
  if (bioMatch) return renderBio(bioMatch[1].toLowerCase());
  if (hash.startsWith('#/login')) return renderAuth('login');
  if (hash.startsWith('#/register')) return renderAuth('register');
  if (hash.startsWith('#/app')) {
    const view = hash.split('/')[2] || 'dashboard';
    return renderApp(NAV.some(([v]) => v === view) ? view : 'dashboard');
  }
  return renderLanding();
}
document.documentElement.dataset.theme = localStorage.getItem('lf-theme') || (matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
window.addEventListener('hashchange', route);
if ('serviceWorker' in navigator && !DEMO) navigator.serviceWorker.register('/sw.js').catch(() => {});
route();
