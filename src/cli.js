#!/usr/bin/env node
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { Store, seedDemo } = require('./store');
const core = require('./core');
const { qrSvg } = require('./qr');
const { id, randomSlug, nowIso, toCsv } = require('./util');

const DATA = process.env.LINKFORGE_DATA || path.join(__dirname, '..', 'data', 'linkforge.json');
const [cmd, ...args] = process.argv.slice(2);
function flag(name, fallback = '') { const i = args.indexOf('--' + name); return i >= 0 ? args[i + 1] || fallback : fallback; }
function load() { const store = new Store(DATA); if (seedDemo(store.db)) store.save(); return store; }
function owner(store) { return store.db.users[0]; }

const commands = {
  version() { console.log('linkforge 1.0.0'); },
  doctor() {
    const store = load();
    console.log(JSON.stringify({ ok: true, node: process.version, dataFile: DATA, users: store.db.users.length, links: store.db.links.filter(l => !l.deletedAt).length, pages: store.db.pages.length, clicks: store.db.clicks.length }, null, 2));
  },
  demo() {
    const { createApp } = require('./server');
    const port = Number(flag('port', '4322'));
    createApp({ dataFile: DATA }).server.listen(port, () => console.log(`LinkForge demo at http://127.0.0.1:${port}/?demo=1 (demo@linkforge.local / demo1234)`));
  },
  serve() {
    const { createApp } = require('./server');
    const port = Number(flag('port', process.env.PORT || '4322'));
    createApp({ dataFile: DATA }).server.listen(port, () => console.log(`LinkForge listening on http://127.0.0.1:${port}`));
  },
  create() {
    const destination = args[0]; if (!destination) throw new Error('Usage: linkforge create <url> [--slug name] [--title text] [--tags a,b]');
    const store = load(); const user = owner(store);
    const existing = new Set(store.db.links.filter(l => !l.deletedAt).map(l => l.slug));
    const clean = core.validateLinkInput({ destination, slug: flag('slug'), title: flag('title'), tags: flag('tags'), campaign: flag('campaign') }, existing);
    if (!clean.slug) { do { clean.slug = randomSlug(6); } while (existing.has(clean.slug)); }
    const { password, ...rest } = clean;
    const link = { id: id('lnk_'), ownerId: user.id, ...rest, passwordSalt: '', passwordHash: '', disabled: false, clickCount: 0, health: null, createdAt: nowIso(), updatedAt: nowIso() };
    store.db.links.unshift(link); store.save();
    console.log(JSON.stringify({ slug: link.slug, destination: link.destination, title: link.title }, null, 2));
  },
  list() {
    const store = load();
    for (const l of store.db.links.filter(l => !l.deletedAt))
      console.log(`${l.slug}\t${l.clickCount || 0} clicks\t${core.linkState(l)}\t${l.destination}`);
  },
  stats() {
    const store = load(); const slug = args[0];
    const links = store.db.links.filter(l => !l.deletedAt && (!slug || l.slug === slug));
    const ids = new Set(links.map(l => l.id));
    console.log(JSON.stringify(core.aggregateClicks(store.db.clicks.filter(c => ids.has(c.linkId)), { days: Number(flag('days', '30')) }), null, 2));
  },
  import() {
    const file = args[0]; if (!file) throw new Error('Usage: linkforge import <file.csv|file.json>');
    const store = load(); const user = owner(store);
    const rows = core.importRows(fs.readFileSync(file, 'utf8'), file.endsWith('.json') ? 'json' : 'csv');
    let created = 0; const errors = [];
    for (const row of rows) {
      try {
        const existing = new Set(store.db.links.filter(l => !l.deletedAt).map(l => l.slug));
        const clean = core.validateLinkInput(row, existing);
        if (!clean.slug) { do { clean.slug = randomSlug(6); } while (existing.has(clean.slug)); }
        const { password, ...rest } = clean;
        store.db.links.unshift({ id: id('lnk_'), ownerId: user.id, ...rest, passwordSalt: '', passwordHash: '', disabled: false, clickCount: 0, health: null, createdAt: nowIso(), updatedAt: nowIso() });
        created++;
      } catch (e) { errors.push(e.message); }
    }
    store.save(); console.log(JSON.stringify({ created, errors }, null, 2));
  },
  export() {
    const store = load();
    const rows = [['slug', 'title', 'destination', 'tags', 'campaign', 'clicks'], ...store.db.links.filter(l => !l.deletedAt).map(l => [l.slug, l.title, l.destination, (l.tags || []).join(' '), l.campaign, l.clickCount || 0])];
    process.stdout.write(toCsv(rows));
  },
  qr() {
    const text = args[0]; if (!text) throw new Error('Usage: linkforge qr <text> [--out file.svg]');
    const svg = qrSvg(text, { fg: flag('fg', '#111827'), bg: flag('bg', '#ffffff'), logoText: flag('logo') });
    if (flag('out')) { fs.writeFileSync(flag('out'), svg); console.log('Wrote ' + flag('out')); } else console.log(svg);
  },
  help() {
    console.log(`LinkForge CLI
  linkforge serve [--port 4322]     Start the server
  linkforge demo                    Start with demo data
  linkforge create <url> [--slug]   Create a short link
  linkforge list                    List links
  linkforge stats [slug] [--days]   Click analytics as JSON
  linkforge import <file>           Import CSV/JSON links
  linkforge export                  Export links as CSV
  linkforge qr <text> [--out f]     Generate a QR code SVG
  linkforge doctor                  Check data + runtime
  linkforge version`);
  },
};
try {
  if (!cmd || cmd === 'help' || cmd === '--help') commands.help();
  else if (commands[cmd]) commands[cmd]();
  else { console.error('Unknown command: ' + cmd); commands.help(); process.exitCode = 1; }
} catch (e) { console.error('Error: ' + e.message); process.exitCode = 1; }
