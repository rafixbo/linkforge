'use strict';
/* Regression tests for the static (GitHub Pages) demo data layer in
   public/app.js. The browser shell is stubbed just enough to load the
   script and drive its demo API + hash router. */
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function loadDemo() {
  const els = {};
  const el = (sel) => {
    if (!els[sel]) {
      els[sel] = {
        innerHTML: '', textContent: '', dataset: {}, style: {}, value: '',
        classList: { add() {}, toggle() {} },
        addEventListener() {}, appendChild() {}, remove() {}, focus() {},
        querySelector: () => el(sel + '-child'),
        querySelectorAll: () => [],
        scrollIntoView() {},
      };
    }
    return els[sel];
  };
  const store = {};
  const ctx = {
    console, URL, URLSearchParams, TextEncoder, Blob,
    navigator: { userAgent: 'node-test', clipboard: { writeText: async () => {} } },
    location: {
      hostname: 'rafixbo.github.io', origin: 'https://rafixbo.github.io',
      pathname: '/linkforge/', search: '', hash: '#/',
      replace(url) { ctx.__replaced = url; },
    },
    localStorage: {
      getItem: (k) => store[k] || null,
      setItem: (k, v) => { store[k] = v; },
      removeItem: (k) => { delete store[k]; },
    },
    document: {
      title: '', referrer: '', documentElement: { dataset: {} },
      querySelector: (s) => el(s), querySelectorAll: () => [],
      getElementById: (id) => el('#' + id),
      createElement: () => el('created-' + Math.random()),
      body: el('body'),
    },
    window: { addEventListener() {} },
    matchMedia: () => ({ matches: false }),
    setTimeout: () => 0,
    confirm: () => true,
    prompt: () => 'secret1',
    fetch: async () => { throw new Error('no network in demo test'); },
  };
  ctx.window.location = ctx.location;
  ctx.globalThis = ctx;
  vm.createContext(ctx);
  const root = path.join(__dirname, '..');
  const src = fs.readFileSync(path.join(root, 'public/qr.js'), 'utf8') + '\n'
    + fs.readFileSync(path.join(root, 'public/app.js'), 'utf8')
    + '\n;globalThis.__x = { Demo, route, state, api };';
  vm.runInContext(src, ctx);
  return { ctx, els, ...ctx.__x };
}

test('demo bulk create and CSV/JSON import create links', async () => {
  const { api } = loadDemo();
  const bulk = await api('POST', '/api/links/bulk', { text: 'https://example.com/a | bulk-a | Bulk A\nexample.com/b' });
  assert.equal(bulk.created.length, 2);
  assert.equal(bulk.errors.length, 0);
  const csv = await api('POST', '/api/links/import', {
    format: 'csv',
    text: 'url,slug,title\nhttps://example.com/c,imp-c,"Imp, C"',
  });
  assert.equal(csv.created, 1);
  const json = await api('POST', '/api/links/import', {
    format: 'json',
    text: '[{"url":"https://example.com/d","slug":"imp-d"}]',
  });
  assert.equal(json.created, 1);
  const { links } = await api('GET', '/api/links');
  assert.ok(links.some((l) => l.slug === 'bulk-a'));
  assert.ok(links.some((l) => l.slug === 'imp-c' && l.title === 'Imp, C'));
  assert.ok(links.some((l) => l.slug === 'imp-d'));
});

test('demo create validates destination and slug, normalizes scheme', async () => {
  const { api } = loadDemo();
  await assert.rejects(() => api('POST', '/api/links', { destination: 'not a url', slug: 'bad-dest' }), /valid URL|incomplete/);
  await assert.rejects(() => api('POST', '/api/links', { destination: 'javascript:alert(1)', slug: 'evil-link' }), /not allowed/);
  await assert.rejects(() => api('POST', '/api/links', { destination: 'https://example.com', slug: 'bio' }), /reserved/);
  const { link } = await api('POST', '/api/links', { destination: 'example.com/x', slug: 'no-scheme' });
  assert.equal(link.destination, 'https://example.com/x');
  assert.equal(link.shortUrl, 'https://rafixbo.github.io/linkforge/#/r/no-scheme');
});

test('demo link list honors tag filter and sort', async () => {
  const { api } = loadDemo();
  const shop = await api('GET', '/api/links?q=&sort=title&tag=shop');
  assert.ok(shop.links.length >= 1);
  assert.ok(shop.links.every((l) => l.tags.includes('shop')));
  const byTitle = await api('GET', '/api/links?sort=title');
  const titles = byTitle.links.map((l) => l.title);
  assert.equal(JSON.stringify(titles), JSON.stringify([...titles].sort((a, b) => a.localeCompare(b))));
});

test('demo edit slug updates shortUrl and rejects duplicates', async () => {
  const { api, Demo } = loadDemo();
  Demo.init();
  const course = Demo.data.links.find((l) => l.slug === 'course');
  const { link } = await api('PATCH', '/api/links/' + course.id, { slug: 'course2' });
  assert.equal(link.shortUrl, 'https://rafixbo.github.io/linkforge/#/r/course2');
  const notes = Demo.data.links.find((l) => l.slug === 'notes');
  await assert.rejects(() => api('PATCH', '/api/links/' + notes.id, { slug: 'shop' }), /already taken/);
});

test('demo bio handle uniqueness, bio route and redirect route', async () => {
  const { api, ctx, els, route } = loadDemo();
  await assert.rejects(() => api('POST', '/api/pages', { handle: 'demo', displayName: 'Copy', blocks: [] }), /already taken/);
  ctx.location.hash = '#/bio/demo';
  route();
  await new Promise((r) => setImmediate(r));
  assert.match(els['#app'].innerHTML, /Demo Creator/);
  ctx.location.hash = '#/r/course';
  route();
  await new Promise((r) => setImmediate(r));
  assert.match(els['#app'].innerHTML, /Redirecting to/);
  ctx.location.hash = '#/r/does-not-exist';
  route();
  await new Promise((r) => setImmediate(r));
  assert.match(els['#app'].innerHTML, /Link not found/);
});

test('demo exports produce CSV and backup JSON without passwords', async () => {
  const { api, Demo } = loadDemo();
  await api('POST', '/api/links', { destination: 'https://example.com/secret', slug: 'secret-link', password: 'secret1' });
  const links = Demo.exportData('links');
  assert.equal(links.filename, 'linkforge-links.csv');
  assert.match(links.content, /secret-link/);
  const clicks = Demo.exportData('clicks');
  assert.match(clicks.content, /^"at","slug"/);
  const backup = JSON.parse(Demo.exportData('backup').content);
  assert.ok(backup.links.some((l) => l.slug === 'secret-link'));
  assert.ok(!JSON.stringify(backup).includes('secret1'));
  const qr = await api('GET', '/api/links/lnk-course/analytics?days=30');
  assert.equal(qr.analytics.series.length, 30);
});
