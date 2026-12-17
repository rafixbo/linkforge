'use strict';
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const { Store, createUser, publicUser, seedDemo } = require('./store');
const core = require('./core');
const { qrSvg } = require('./qr');
const util = require('./util');
const { id, token, nowIso, sha256, hmac, timingEq, randomSlug, verifyPassword, hashPassword, escapeHtml, clamp, dayKey, toCsv } = util;

const PUBLIC_DIR = path.join(__dirname, '..', 'public');
const MIME = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.ico': 'image/x-icon', '.webmanifest': 'application/manifest+json', '.txt': 'text/plain; charset=utf-8' };

function createApp({ dataFile = process.env.LINKFORGE_DATA || path.join(__dirname, '..', 'data', 'linkforge.json'), seed = process.env.LINKFORGE_SEED !== '0' } = {}) {
  const store = new Store(dataFile === ':memory:' ? null : dataFile);
  if (seed && seedDemo(store.db)) store.save();
  const db = store.db;
  const rate = new Map();

  function send(res, status, body, type = 'application/json; charset=utf-8', headers = {}) {
    const payload = type.startsWith('application/json') && body !== null && typeof body === 'object' && !Buffer.isBuffer(body) ? JSON.stringify(body) : body;
    res.writeHead(status, { 'Content-Type': type, 'X-Content-Type-Options': 'nosniff', 'Referrer-Policy': 'strict-origin-when-cross-origin', ...headers });
    res.end(payload);
  }
  const ok = (res, body, status = 200) => send(res, status, body);
  const fail = (res, status, message) => send(res, status, { error: message });
  function readBody(req) {
    return new Promise((resolve, reject) => {
      let size = 0; const chunks = [];
      req.on('data', c => { size += c.length; if (size > 2_000_000) { reject(new Error('Request body too large')); req.destroy(); } else chunks.push(c); });
      req.on('end', () => {
        const raw = Buffer.concat(chunks).toString('utf8');
        if (!raw) return resolve({});
        if ((req.headers['content-type'] || '').includes('application/json')) {
          try { resolve(JSON.parse(raw)); } catch { reject(new Error('Invalid JSON body')); }
        } else resolve({ _raw: raw });
      });
      req.on('error', reject);
    });
  }
  function cookies(req) {
    const out = {};
    for (const part of String(req.headers.cookie || '').split(';')) {
      const i = part.indexOf('='); if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
    }
    return out;
  }
  function currentUser(req) {
    const auth = String(req.headers.authorization || '');
    if (auth.startsWith('Bearer ')) {
      const presented = sha256(auth.slice(7));
      const record = db.apiTokens.find(t => timingEq(t.hash, presented));
      if (record) { record.lastUsedAt = nowIso(); return db.users.find(u => u.id === record.ownerId) || null; }
      return null;
    }
    const sid = cookies(req).lf_session;
    if (!sid) return null;
    const session = db.sessions.find(s => timingEq(s.idHash, sha256(sid)) && new Date(s.expiresAt) > new Date());
    return session ? db.users.find(u => u.id === session.userId) || null : null;
  }
  function requireUser(req, res) { const u = currentUser(req); if (!u) fail(res, 401, 'Sign in required'); return u; }
  function requireAdmin(req, res) { const u = requireUser(req, res); if (u && u.role !== 'admin') { fail(res, 403, 'Admin role required'); return null; } return u; }
  function rateLimit(req, key, limit = 120, windowMs = 60000) {
    const ip = clientIp(req); const bucket = `${key}:${ip}`; const now = Date.now();
    const entry = rate.get(bucket) || { count: 0, reset: now + windowMs };
    if (now > entry.reset) { entry.count = 0; entry.reset = now + windowMs; }
    entry.count++; rate.set(bucket, entry);
    return entry.count <= limit;
  }
  function clientIp(req) {
    return String(req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  }
  function baseUrl(req) {
    const proto = String(req.headers['x-forwarded-proto'] || 'http').split(',')[0];
    return `${proto}://${req.headers.host || 'localhost'}`;
  }
  function publicLink(link, req) {
    const { passwordHash, passwordSalt, ...rest } = link;
    return { ...rest, hasPassword: !!passwordHash, state: core.linkState(link), shortUrl: `${baseUrl(req)}/${link.slug}`, healthLabel: core.healthLabel(link) };
  }
  async function fireWebhooks(ownerId, event, payload) {
    for (const hook of db.webhooks.filter(w => w.ownerId === ownerId && w.enabled && w.events.includes(event))) {
      try {
        const body = JSON.stringify({ event, at: nowIso(), data: payload });
        const target = new URL(hook.url);
        if (core.isPrivateHost(target.hostname)) { hook.lastStatus = 'blocked-private-host'; continue; }
        const res = await fetch(hook.url, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-LinkForge-Event': event, 'X-LinkForge-Signature': hmac(hook.secret, body) }, body, signal: AbortSignal.timeout(4000), redirect: 'manual' });
        hook.lastStatus = res.status;
      } catch { hook.lastStatus = 'error'; }
    }
  }
  function recordClick(req, link, via, variant, source) {
    const ua = req.headers['user-agent'] || '';
    const parsed = core.parseUserAgent(ua);
    const click = {
      id: id('clk_'), linkId: link.id, slug: link.slug, at: nowIso(),
      visitor: core.visitorHash(clientIp(req), ua, dayKey(nowIso()), db.secret),
      referrer: core.referrerHost(req.headers.referer || req.headers.referrer),
      country: String(req.headers['cf-ipcountry'] || req.headers['x-country'] || 'Unknown').slice(0, 8),
      device: parsed.device, os: parsed.os, browser: parsed.browser, bot: parsed.bot,
      source: source || 'link', via, variant: variant || '',
    };
    db.clicks.push(click); link.clickCount = (link.clickCount || 0) + 1;
    if (link.oneTime) link.burnedAt = nowIso();
    store.save();
    if (!parsed.bot) fireWebhooks(link.ownerId, 'click', { slug: link.slug, referrer: click.referrer, device: click.device, country: click.country }).then(() => store.save()).catch(() => {});
    return click;
  }
  function findLink(slug, req) {
    const host = String(req.headers.host || '').split(':')[0].toLowerCase();
    return db.links.find(l => l.slug === slug && !l.deletedAt && (!l.domain || l.domain === host))
      || db.links.find(l => l.slug === slug && !l.deletedAt);
  }
  function interstitial(res, { title, heading, message, actionHtml = '', status = 200 }) {
    send(res, status, `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(title)} · LinkForge</title><link rel="stylesheet" href="/styles.css"></head><body class="interstitial"><main class="card narrow"><div class="brand"><span class="logo-mark">L</span><strong>LinkForge</strong></div><h1>${escapeHtml(heading)}</h1><p>${escapeHtml(message)}</p>${actionHtml}</main></body></html>`, 'text/html; charset=utf-8');
  }
  async function handleRedirect(req, res, slug, { preview = false, source = 'link' } = {}) {
    const link = findLink(slug, req);
    if (!link) return interstitial(res, { title: 'Link not found', heading: 'This link does not exist', message: 'It may have been deleted or the address is mistyped.', status: 404 });
    const state = core.linkState(link);
    if (state !== 'active') return interstitial(res, { title: 'Link unavailable', heading: 'This link is unavailable', message: `Status: ${state}. Contact the link owner if you expected it to work.`, status: 410 });
    const picked = core.pickDestination(link, { userAgent: req.headers['user-agent'], language: req.headers['accept-language'] });
    if (preview) {
      return interstitial(res, { title: 'Link preview', heading: link.title, message: `This short link goes to ${picked.url}`, actionHtml: `<p><a class="btn primary" href="/${escapeHtml(slug)}">Continue to destination</a></p><p class="muted">Created ${escapeHtml(link.createdAt.slice(0, 10))} · ${link.clickCount || 0} clicks · Safety preview by LinkForge</p>` });
    }
    if (link.passwordHash) {
      const given = new URL(req.url, 'http://x').searchParams.get('pw') || '';
      if (!given || !verifyPassword(given, link.passwordSalt, link.passwordHash)) {
        return interstitial(res, { title: 'Password required', heading: 'This link is password protected', message: 'Enter the password shared by the link owner.', actionHtml: `<form method="get" action="/${escapeHtml(slug)}" class="stack"><label>Password<input type="password" name="pw" autocomplete="current-password" required></label><button class="btn primary" type="submit">Unlock link</button></form>`, status: given ? 401 : 200 });
      }
    }
    recordClick(req, link, picked.via, picked.variant, source);
    res.writeHead(302, { Location: picked.url, 'Cache-Control': 'no-store' });
    res.end();
  }
  function serveStatic(req, res, pathname) {
    const file = pathname === '/' ? 'index.html' : pathname.replace(/^\//, '');
    const full = path.normalize(path.join(PUBLIC_DIR, file));
    if (!full.startsWith(PUBLIC_DIR) || !fs.existsSync(full) || fs.statSync(full).isDirectory()) return false;
    const ext = path.extname(full);
    send(res, 200, fs.readFileSync(full), MIME[ext] || 'application/octet-stream', { 'Cache-Control': ext === '.html' ? 'no-cache' : 'public, max-age=3600' });
    return true;
  }
  function ownLink(user, linkId) { return db.links.find(l => l.id === linkId && !l.deletedAt && (user.role === 'admin' || l.ownerId === user.id)); }
  function createLink(user, input) {
    const existing = new Set(db.links.filter(l => !l.deletedAt).map(l => l.slug));
    const clean = core.validateLinkInput(input, existing);
    if (!clean.slug) { do { clean.slug = randomSlug(6); } while (existing.has(clean.slug)); }
    const { password, ...rest } = clean;
    const pw = password ? hashPassword(password) : { salt: '', hash: '' };
    const link = { id: id('lnk_'), ownerId: user.id, ...rest, passwordSalt: pw.salt, passwordHash: pw.hash, disabled: false, clickCount: 0, health: null, createdAt: nowIso(), updatedAt: nowIso() };
    db.links.unshift(link);
    store.audit(user.email, 'link.created', link.slug);
    return link;
  }

  const server = http.createServer(async (req, res) => {
    try {
      const url = new URL(req.url, 'http://localhost');
      const pathname = decodeURIComponent(url.pathname);
      const method = req.method;

      if (pathname === '/api/health') return ok(res, { ok: true, name: 'LinkForge', version: '1.0.2', links: db.links.filter(l => !l.deletedAt).length, pages: db.pages.length });
      if (pathname.startsWith('/api/')) {
        if (!rateLimit(req, 'api', 600)) return fail(res, 429, 'Too many requests');
        const body = ['POST', 'PUT', 'PATCH'].includes(method) ? await readBody(req) : {};
        const seg = pathname.split('/').filter(Boolean); // api, ...

        if (pathname === '/api/auth/register' && method === 'POST') {
          if (!rateLimit(req, 'auth', 20)) return fail(res, 429, 'Too many attempts');
          const email = String(body.email || '').toLowerCase().trim();
          if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return fail(res, 400, 'Valid email required');
          if (String(body.password || '').length < 8) return fail(res, 400, 'Password must be at least 8 characters');
          if (db.users.some(u => u.email === email)) return fail(res, 409, 'Account already exists');
          const user = createUser(db, { name: body.name, email, password: body.password, role: db.users.length === 0 ? 'admin' : 'member' });
          store.audit(email, 'user.registered'); store.save();
          return ok(res, { user: publicUser(user) }, 201);
        }
        if (pathname === '/api/auth/login' && method === 'POST') {
          if (!rateLimit(req, 'auth', 30)) return fail(res, 429, 'Too many attempts');
          const user = db.users.find(u => u.email === String(body.email || '').toLowerCase().trim());
          if (!user || !verifyPassword(body.password || '', user.salt, user.passwordHash)) return fail(res, 401, 'Invalid email or password');
          const sid = token(32);
          db.sessions.push({ idHash: sha256(sid), userId: user.id, expiresAt: new Date(Date.now() + 30 * 864e5).toISOString() });
          store.save();
          return send(res, 200, { user: publicUser(user) }, 'application/json; charset=utf-8', { 'Set-Cookie': `lf_session=${sid}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${30 * 86400}` });
        }
        if (pathname === '/api/auth/logout' && method === 'POST') {
          const sid = cookies(req).lf_session;
          db.sessions = db.sessions.filter(s => !sid || !timingEq(s.idHash, sha256(sid)));
          store.save();
          return send(res, 200, { ok: true }, 'application/json; charset=utf-8', { 'Set-Cookie': 'lf_session=; HttpOnly; Path=/; Max-Age=0' });
        }
        if (pathname === '/api/me' && method === 'GET') { const u = requireUser(req, res); if (u) return ok(res, { user: publicUser(u) }); return; }
        if (pathname === '/api/public/page' && method === 'GET') {
          const page = db.pages.find(p => p.handle === String(url.searchParams.get('handle') || '').toLowerCase() && p.published);
          if (!page) return fail(res, 404, 'Page not found');
          return ok(res, { page: { ...page, blocks: core.visibleBlocks(page) } });
        }
        if (pathname === '/api/public/page-view' && method === 'POST') {
          const page = db.pages.find(p => p.handle === String(body.handle || '').toLowerCase() && p.published);
          if (!page) return fail(res, 404, 'Page not found');
          db.pageViews.push({ id: id('pv_'), handle: page.handle, at: nowIso(), visitor: core.visitorHash(clientIp(req), req.headers['user-agent'] || '', dayKey(nowIso()), db.secret), referrer: core.referrerHost(req.headers.referer) });
          store.save(); return ok(res, { ok: true });
        }

        const user = requireUser(req, res); if (!user) return;
        const mine = l => user.role === 'admin' || l.ownerId === user.id;

        if (pathname === '/api/dashboard' && method === 'GET') {
          const links = db.links.filter(l => !l.deletedAt && mine(l));
          const clicks = db.clicks.filter(c => links.some(l => l.id === c.linkId));
          const days = clamp(url.searchParams.get('days'), 1, 365, 30);
          return ok(res, { totals: { links: links.length, pages: db.pages.filter(mine).length, clicks: clicks.length, active: links.filter(l => core.linkState(l) === 'active').length }, analytics: core.aggregateClicks(clicks, { days }), topLinks: links.slice().sort((a, b) => (b.clickCount || 0) - (a.clickCount || 0)).slice(0, 8).map(l => publicLink(l, req)) });
        }
        if (pathname === '/api/links' && method === 'GET') {
          const q = String(url.searchParams.get('q') || '').toLowerCase();
          const tag = url.searchParams.get('tag') || ''; const campaign = url.searchParams.get('campaign') || '';
          const sort = url.searchParams.get('sort') || 'newest';
          let links = db.links.filter(l => !l.deletedAt && mine(l));
          if (q) links = links.filter(l => [l.title, l.slug, l.destination, ...(l.tags || [])].join(' ').toLowerCase().includes(q));
          if (tag) links = links.filter(l => (l.tags || []).includes(tag));
          if (campaign) links = links.filter(l => l.campaign === campaign);
          if (sort === 'clicks') links.sort((a, b) => (b.clickCount || 0) - (a.clickCount || 0));
          else if (sort === 'title') links.sort((a, b) => a.title.localeCompare(b.title));
          else links.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
          return ok(res, { links: links.map(l => publicLink(l, req)), tags: [...new Set(db.links.filter(mine).flatMap(l => l.tags || []))], campaigns: [...new Set(db.links.filter(mine).map(l => l.campaign).filter(Boolean))] });
        }
        if (pathname === '/api/links' && method === 'POST') {
          try { const link = createLink(user, body); store.save(); fireWebhooks(user.id, 'link.created', { slug: link.slug }).catch(() => {}); return ok(res, { link: publicLink(link, req) }, 201); }
          catch (e) { return fail(res, 400, e.message); }
        }
        if (pathname === '/api/links/bulk' && method === 'POST') {
          const rows = core.bulkParse(body.text || ''); const created = []; const errors = [];
          for (const row of rows) { try { created.push(publicLink(createLink(user, row), req)); } catch (e) { errors.push({ row, error: e.message }); } }
          store.save(); return ok(res, { created, errors }, created.length ? 201 : 400);
        }
        if (pathname === '/api/links/import' && method === 'POST') {
          try {
            const rows = core.importRows(body.text || '', body.format || 'csv');
            const created = []; const errors = [];
            for (const row of rows.slice(0, 1000)) { try { created.push(publicLink(createLink(user, row), req)); } catch (e) { errors.push({ row, error: e.message }); } }
            store.save(); return ok(res, { created: created.length, errors: errors.slice(0, 20), links: created });
          } catch (e) { return fail(res, 400, e.message); }
        }
        if (seg[1] === 'links' && seg[2]) {
          const link = ownLink(user, seg[2]);
          if (!link) return fail(res, 404, 'Link not found');
          if (method === 'GET' && seg.length === 3) return ok(res, { link: publicLink(link, req) });
          if (method === 'PATCH' && seg.length === 3) {
            try {
              const existing = new Set(db.links.filter(l => !l.deletedAt && l.id !== link.id).map(l => l.slug));
              const clean = core.validateLinkInput({ ...link, ...body, slug: body.slug ?? link.slug }, existing);
              const { password, ...rest } = clean;
              Object.assign(link, rest, { disabled: body.disabled ?? link.disabled, updatedAt: nowIso() });
              if (password) { const pw = hashPassword(password); link.passwordSalt = pw.salt; link.passwordHash = pw.hash; }
              if (body.clearPassword) { link.passwordSalt = ''; link.passwordHash = ''; }
              store.audit(user.email, 'link.updated', link.slug); store.save();
              return ok(res, { link: publicLink(link, req) });
            } catch (e) { return fail(res, 400, e.message); }
          }
          if (method === 'DELETE' && seg.length === 3) { link.deletedAt = nowIso(); store.audit(user.email, 'link.deleted', link.slug); store.save(); return ok(res, { ok: true }); }
          if (method === 'POST' && seg[3] === 'duplicate') {
            try { const copy = createLink(user, { ...link, slug: '', title: link.title + ' copy' }); store.save(); return ok(res, { link: publicLink(copy, req) }, 201); }
            catch (e) { return fail(res, 400, e.message); }
          }
          if (method === 'GET' && seg[3] === 'analytics') {
            const days = clamp(url.searchParams.get('days'), 1, 365, 30);
            return ok(res, { link: publicLink(link, req), analytics: core.aggregateClicks(db.clicks.filter(c => c.linkId === link.id), { days }) });
          }
          if (method === 'GET' && seg[3] === 'qr.svg') {
            const target = `${baseUrl(req)}/${link.slug}?src=qr`;
            return send(res, 200, qrSvg(target, { size: clamp(url.searchParams.get('size'), 128, 1024, 512), fg: url.searchParams.get('fg') || '#111827', bg: url.searchParams.get('bg') || '#ffffff', logoText: url.searchParams.get('logo') || '' }), 'image/svg+xml', { 'Content-Disposition': `attachment; filename="${link.slug}-qr.svg"` });
          }
          if (method === 'POST' && seg[3] === 'health') {
            const target = new URL(link.destination);
            if (core.isPrivateHost(target.hostname)) { link.health = { ok: false, status: 0, checkedAt: nowIso(), error: 'private-host-blocked' }; store.save(); return ok(res, { link: publicLink(link, req) }); }
            try {
              const r = await fetch(link.destination, { method: 'HEAD', redirect: 'manual', signal: AbortSignal.timeout(5000) });
              link.health = { ok: r.status < 400, status: r.status, checkedAt: nowIso() };
            } catch (e) { link.health = { ok: false, status: 0, checkedAt: nowIso(), error: String(e.name || 'error') }; }
            store.save(); return ok(res, { link: publicLink(link, req) });
          }
        }
        if (pathname === '/api/pages' && method === 'GET') return ok(res, { pages: db.pages.filter(mine) });
        if (pathname === '/api/pages' && method === 'POST') {
          try {
            const clean = core.validatePageInput(body);
            if (db.pages.some(p => p.handle === clean.handle)) return fail(res, 409, 'That handle is already taken');
            const page = { id: id('pg_'), ownerId: user.id, ...clean, createdAt: nowIso(), updatedAt: nowIso() };
            db.pages.unshift(page); store.audit(user.email, 'page.created', page.handle); store.save();
            return ok(res, { page }, 201);
          } catch (e) { return fail(res, 400, e.message); }
        }
        if (seg[1] === 'pages' && seg[2]) {
          const page = db.pages.find(p => p.id === seg[2] && mine(p));
          if (!page) return fail(res, 404, 'Page not found');
          if (method === 'GET' && seg.length === 3) {
            const views = db.pageViews.filter(v => v.handle === page.handle);
            return ok(res, { page, stats: { views: views.length, uniques: new Set(views.map(v => v.visitor)).size, referrers: core.aggregateClicks(views.map(v => ({ ...v, device: '', browser: '', os: '', country: '' })), { days: 30 }).referrers } });
          }
          if (method === 'PATCH') {
            try {
              const clean = core.validatePageInput({ ...page, ...body });
              if (db.pages.some(p => p.id !== page.id && p.handle === clean.handle)) return fail(res, 409, 'That handle is already taken');
              Object.assign(page, clean, { updatedAt: nowIso() }); store.save(); return ok(res, { page });
            } catch (e) { return fail(res, 400, e.message); }
          }
          if (method === 'DELETE') { db.pages = db.pages.filter(p => p.id !== page.id); store.save(); return ok(res, { ok: true }); }
        }
        if (pathname === '/api/tokens' && method === 'GET') return ok(res, { tokens: db.apiTokens.filter(t => t.ownerId === user.id).map(({ hash, ...t }) => t) });
        if (pathname === '/api/tokens' && method === 'POST') {
          const raw = 'lf_' + token(28);
          const record = { id: id('tok_'), ownerId: user.id, name: String(body.name || 'API token').slice(0, 60), hash: sha256(raw), prefix: raw.slice(0, 10), createdAt: nowIso(), lastUsedAt: null };
          db.apiTokens.unshift(record); store.audit(user.email, 'token.created', record.name); store.save();
          return ok(res, { token: raw, record: { ...record, hash: undefined } }, 201);
        }
        if (seg[1] === 'tokens' && seg[2] && method === 'DELETE') {
          db.apiTokens = db.apiTokens.filter(t => !(t.id === seg[2] && t.ownerId === user.id)); store.save(); return ok(res, { ok: true });
        }
        if (pathname === '/api/webhooks' && method === 'GET') return ok(res, { webhooks: db.webhooks.filter(w => w.ownerId === user.id) });
        if (pathname === '/api/webhooks' && method === 'POST') {
          try {
            const target = new URL(core.normalizeUrl(body.url));
            if (core.isPrivateHost(target.hostname)) return fail(res, 400, 'Webhook URL must be a public host');
            const hook = { id: id('wh_'), ownerId: user.id, name: String(body.name || 'Webhook').slice(0, 60), url: target.toString(), events: (body.events || ['click']).filter(e => ['click', 'link.created'].includes(e)), secret: token(18), enabled: body.enabled !== false, createdAt: nowIso(), lastStatus: null };
            db.webhooks.unshift(hook); store.save(); return ok(res, { webhook: hook }, 201);
          } catch (e) { return fail(res, 400, e.message); }
        }
        if (seg[1] === 'webhooks' && seg[2] && method === 'DELETE') {
          db.webhooks = db.webhooks.filter(w => !(w.id === seg[2] && w.ownerId === user.id)); store.save(); return ok(res, { ok: true });
        }
        if (pathname === '/api/domains' && method === 'GET') return ok(res, { domains: db.domains.filter(d => d.ownerId === user.id) });
        if (pathname === '/api/domains' && method === 'POST') {
          const host = String(body.host || '').trim().toLowerCase().replace(/^https?:\/\//, '').replace(/\/.*$/, '');
          if (!/^[a-z0-9.-]+\.[a-z]{2,}$/.test(host)) return fail(res, 400, 'Valid domain required');
          const domain = { id: id('dom_'), ownerId: user.id, host, verified: false, txtRecord: 'linkforge-verify=' + token(12), createdAt: nowIso() };
          db.domains.unshift(domain); store.save(); return ok(res, { domain }, 201);
        }
        if (pathname === '/api/export/links.csv' && method === 'GET') {
          const rows = [['slug', 'title', 'destination', 'tags', 'campaign', 'clicks', 'created_at'], ...db.links.filter(l => !l.deletedAt && mine(l)).map(l => [l.slug, l.title, l.destination, (l.tags || []).join(' '), l.campaign, l.clickCount || 0, l.createdAt])];
          return send(res, 200, toCsv(rows), 'text/csv; charset=utf-8', { 'Content-Disposition': 'attachment; filename="linkforge-links.csv"' });
        }
        if (pathname === '/api/export/clicks.csv' && method === 'GET') {
          const ids = new Set(db.links.filter(mine).map(l => l.id));
          const rows = [['at', 'slug', 'referrer', 'device', 'os', 'browser', 'country', 'source', 'variant'], ...db.clicks.filter(c => ids.has(c.linkId)).map(c => [c.at, c.slug, c.referrer, c.device, c.os, c.browser, c.country, c.source, c.variant])];
          return send(res, 200, toCsv(rows), 'text/csv; charset=utf-8', { 'Content-Disposition': 'attachment; filename="linkforge-clicks.csv"' });
        }
        if (pathname === '/api/export/backup.json' && method === 'GET') {
          const ids = new Set(db.links.filter(mine).map(l => l.id));
          return send(res, 200, JSON.stringify({ exportedAt: nowIso(), links: db.links.filter(l => ids.has(l.id)).map(l => publicLink(l, req)), pages: db.pages.filter(mine), clicks: db.clicks.filter(c => ids.has(c.linkId)) }, null, 2), 'application/json', { 'Content-Disposition': 'attachment; filename="linkforge-backup.json"' });
        }
        if (pathname === '/api/admin/users' && method === 'GET') { const a = requireAdmin(req, res); if (!a) return; return ok(res, { users: db.users.map(publicUser) }); }
        if (pathname === '/api/admin/audit' && method === 'GET') { const a = requireAdmin(req, res); if (!a) return; return ok(res, { audit: db.audit.slice(0, 200) }); }
        if (pathname === '/api/qr.svg' && method === 'GET') {
          const text = String(url.searchParams.get('text') || '').slice(0, 213);
          if (!text) return fail(res, 400, 'text query parameter required');
          try { return send(res, 200, qrSvg(text, { size: clamp(url.searchParams.get('size'), 128, 1024, 512), fg: url.searchParams.get('fg') || '#111827', bg: url.searchParams.get('bg') || '#ffffff', logoText: url.searchParams.get('logo') || '' }), 'image/svg+xml'); }
          catch (e) { return fail(res, 400, e.message); }
        }
        return fail(res, 404, 'API route not found');
      }

      if (method === 'GET' && pathname.startsWith('/@')) {
        if (serveStatic(req, res, '/index.html')) return;
      }
      if (method === 'GET' && serveStatic(req, res, pathname)) return;
      const slugMatch = pathname.match(/^\/(?:s\/)?([a-z0-9][a-z0-9_-]{1,63})(\+)?$/i);
      if (method === 'GET' && slugMatch && !util.RESERVED.has(slugMatch[1].toLowerCase())) {
        return handleRedirect(req, res, slugMatch[1].toLowerCase(), { preview: !!slugMatch[2] || url.searchParams.has('preview'), source: url.searchParams.get('src') === 'qr' ? 'qr' : 'link' });
      }
      if (method === 'GET') { if (serveStatic(req, res, '/index.html')) return; }
      return fail(res, 404, 'Not found');
    } catch (e) {
      return fail(res, 500, e.message || 'Server error');
    }
  });
  return { server, store, db };
}
if (require.main === module) {
  const port = Number(process.env.PORT || 4322);
  const { server } = createApp();
  server.listen(port, () => console.log(`LinkForge listening on http://127.0.0.1:${port}`));
}
module.exports = { createApp };
