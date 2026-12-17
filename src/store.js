'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { id, token, hashPassword, nowIso, addDays, dayKey } = require('./util');

function emptyDb() {
  return { version: 1, secret: token(32), users: [], sessions: [], links: [], pages: [], clicks: [], pageViews: [], apiTokens: [], webhooks: [], audit: [], domains: [] };
}
class Store {
  constructor(file) {
    this.file = file;
    this.db = emptyDb();
    if (file && fs.existsSync(file)) {
      try { this.db = { ...emptyDb(), ...JSON.parse(fs.readFileSync(file, 'utf8')) }; }
      catch { this.db = emptyDb(); }
    }
  }
  save() {
    if (!this.file) return;
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.db, null, 2));
    fs.renameSync(tmp, this.file);
  }
  audit(actor, action, detail = '') {
    this.db.audit.unshift({ id: id('aud_'), at: nowIso(), actor: actor || 'system', action, detail: String(detail).slice(0, 300) });
    this.db.audit = this.db.audit.slice(0, 500);
  }
}
function createUser(db, { name, email, password, role = 'member' }) {
  const { salt, hash } = hashPassword(password);
  const user = { id: id('usr_'), name: String(name || email).slice(0, 80), email: String(email).toLowerCase().trim(), role, salt, passwordHash: hash, createdAt: nowIso() };
  db.users.push(user); return user;
}
function publicUser(u) { return u ? { id: u.id, name: u.name, email: u.email, role: u.role, createdAt: u.createdAt } : null; }

function seedDemo(db) {
  if (db.users.length) return false;
  const admin = createUser(db, { name: 'Demo Creator', email: 'demo@linkforge.local', password: 'demo1234', role: 'admin' });
  const now = new Date();
  const mk = (slug, title, destination, tags, campaign, extra = {}) => {
    const link = { id: id('lnk_'), ownerId: admin.id, slug, title, destination, tags, campaign, utm: {}, variants: [], rules: {}, domain: '', notes: '', disabled: false, oneTime: false, passwordHash: '', passwordSalt: '', clickCount: 0, createdAt: addDays(now, -21).toISOString(), updatedAt: nowIso(), ...extra };
    db.links.push(link); return link;
  };
  const links = [
    mk('course', 'HSC Physics full course', 'https://example.com/courses/physics', ['study', 'video'], 'winter-launch'),
    mk('notes', 'Free chapter notes PDF', 'https://example.com/notes/physics-chapter-3.pdf', ['study', 'pdf'], 'winter-launch'),
    mk('shop', 'Notebook shop', 'https://example.com/shop', ['shop'], 'store'),
    mk('live', 'Weekly live class', 'https://example.com/live', ['study', 'live'], 'weekly'),
    mk('app', 'Get the app', 'https://example.com/app', ['app'], 'store', { rules: { ios: 'https://example.com/app/ios', android: 'https://example.com/app/android' } }),
    mk('offer', 'Eid offer landing', 'https://example.com/offer', ['shop', 'promo'], 'eid', { variants: [{ url: 'https://example.com/offer-a', weight: 60, label: 'A' }, { url: 'https://example.com/offer-b', weight: 40, label: 'B' }] }),
  ];
  const referrers = ['youtube.com', 'facebook.com', 'instagram.com', 'Direct', 'google.com', 't.me'];
  const devices = [['Mobile', 'Android', 'Chrome'], ['Mobile', 'iOS', 'Safari'], ['Desktop', 'Windows', 'Chrome'], ['Desktop', 'macOS', 'Safari'], ['Tablet', 'Android', 'Chrome']];
  const countries = ['BD', 'BD', 'BD', 'IN', 'US', 'GB'];
  let seed = 42; const rand = () => { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; };
  for (const link of links) {
    const base = 14 + Math.floor(rand() * 30);
    for (let d = 29; d >= 0; d--) {
      const count = Math.max(0, Math.round(base * (0.5 + rand()) * (1 + (29 - d) / 45)));
      for (let i = 0; i < count; i++) {
        const at = addDays(now, -d); at.setUTCHours(Math.floor(rand() * 24), Math.floor(rand() * 60));
        const [device, os, browser] = devices[Math.floor(rand() * devices.length)];
        db.clicks.push({ id: id('clk_'), linkId: link.id, slug: link.slug, at: at.toISOString(), visitor: 'demo-' + Math.floor(rand() * 900), referrer: referrers[Math.floor(rand() * referrers.length)], device, os, browser, country: countries[Math.floor(rand() * countries.length)], source: rand() > 0.82 ? 'qr' : 'link', variant: link.variants.length ? (rand() > 0.4 ? 'A' : 'B') : '', bot: false });
        link.clickCount++;
      }
    }
  }
  db.pages.push({
    id: id('pg_'), ownerId: admin.id, handle: 'demo', displayName: 'Demo Creator', bio: 'Physics teacher. Free notes, live classes and courses for HSC students.',
    theme: 'aurora', accent: '#6d28d9', avatarText: 'DC', published: true, createdAt: nowIso(), updatedAt: nowIso(),
    blocks: [
      { id: 'b1', type: 'featured', title: 'HSC Physics full course', url: 'https://example.com/courses/physics', text: 'New batch starts this month', icon: 'play', enabled: true },
      { id: 'b2', type: 'link', title: 'Free chapter notes', url: 'https://example.com/notes', text: '', icon: 'book', enabled: true },
      { id: 'b3', type: 'link', title: 'Weekly live class', url: 'https://example.com/live', text: '', icon: 'video', enabled: true },
      { id: 'b4', type: 'header', title: 'Follow along', url: '', text: '', icon: '', enabled: true },
      { id: 'b5', type: 'social', title: 'YouTube', url: 'https://youtube.com', text: '', icon: 'youtube', enabled: true },
      { id: 'b6', type: 'social', title: 'Telegram', url: 'https://t.me', text: '', icon: 'send', enabled: true },
    ],
  });
  for (let d = 29; d >= 0; d--) {
    const count = 20 + Math.floor(rand() * 60);
    for (let i = 0; i < count; i++) db.pageViews.push({ id: id('pv_'), handle: 'demo', at: addDays(now, -d).toISOString(), visitor: 'demo-' + Math.floor(rand() * 700), referrer: referrers[Math.floor(rand() * referrers.length)] });
  }
  db.webhooks.push({ id: id('wh_'), ownerId: admin.id, name: 'Demo click logger', url: 'https://example.com/webhook', events: ['click', 'link.created'], secret: token(18), enabled: false, createdAt: nowIso(), lastStatus: null });
  return true;
}
module.exports = { Store, emptyDb, createUser, publicUser, seedDemo };
