'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { createApp } = require('../src/server');

async function withServer(fn) {
  const { server, db } = createApp({ dataFile: ':memory:' });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  const base = `http://127.0.0.1:${server.address().port}`;
  try { await fn(base, db); } finally { await new Promise(r => server.close(r)); }
}
async function login(base) {
  const res = await fetch(base + '/api/auth/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: 'demo@linkforge.local', password: 'demo1234' }) });
  assert.equal(res.status, 200);
  return res.headers.get('set-cookie').split(';')[0];
}
const json = (cookie, body) => ({ method: 'POST', headers: { 'Content-Type': 'application/json', Cookie: cookie }, body: JSON.stringify(body) });

test('health and seeded demo login', async () => withServer(async base => {
  const health = await (await fetch(base + '/api/health')).json();
  assert.equal(health.ok, true); assert.ok(health.links >= 5);
  const cookie = await login(base);
  const me = await (await fetch(base + '/api/me', { headers: { Cookie: cookie } })).json();
  assert.equal(me.user.role, 'admin');
}));
test('unauthenticated API is rejected', async () => withServer(async base => {
  assert.equal((await fetch(base + '/api/links')).status, 401);
}));
test('create link, redirect records click, preview does not', async () => withServer(async base => {
  const cookie = await login(base);
  const created = await (await fetch(base + '/api/links', json(cookie, { destination: 'example.com/landing', slug: 'landing-test', title: 'Landing' }))).json();
  assert.equal(created.link.slug, 'landing-test');
  const preview = await fetch(base + '/landing-test+');
  assert.equal(preview.status, 200); assert.match(await preview.text(), /example\.com\/landing/);
  const redirect = await fetch(base + '/landing-test', { redirect: 'manual', headers: { 'User-Agent': 'Mozilla/5.0 (Linux; Android 14) Chrome/120 Mobile', Referer: 'https://youtube.com/watch' } });
  assert.equal(redirect.status, 302);
  assert.equal(redirect.headers.get('location'), 'https://example.com/landing');
  const analytics = await (await fetch(`${base}/api/links/${created.link.id}/analytics`, { headers: { Cookie: cookie } })).json();
  assert.equal(analytics.analytics.total, 1);
  assert.equal(analytics.analytics.referrers[0].name, 'youtube.com');
  assert.equal(analytics.analytics.devices[0].name, 'Mobile');
}));
test('duplicate slug and reserved slug are rejected', async () => withServer(async base => {
  const cookie = await login(base);
  await fetch(base + '/api/links', json(cookie, { destination: 'example.com', slug: 'taken-one' }));
  const dup = await fetch(base + '/api/links', json(cookie, { destination: 'example.com', slug: 'taken-one' }));
  assert.equal(dup.status, 400);
  const reserved = await fetch(base + '/api/links', json(cookie, { destination: 'example.com', slug: 'api' }));
  assert.equal(reserved.status, 400);
}));
test('password link requires unlock', async () => withServer(async base => {
  const cookie = await login(base);
  await fetch(base + '/api/links', json(cookie, { destination: 'example.com/secret', slug: 'secret-one', password: 'open-sesame' }));
  const locked = await fetch(base + '/secret-one', { redirect: 'manual' });
  assert.equal(locked.status, 200); assert.match(await locked.text(), /password protected/i);
  const wrong = await fetch(base + '/secret-one?pw=nope', { redirect: 'manual' });
  assert.equal(wrong.status, 401);
  const open = await fetch(base + '/secret-one?pw=open-sesame', { redirect: 'manual' });
  assert.equal(open.status, 302);
}));
test('one-time link burns after first click', async () => withServer(async base => {
  const cookie = await login(base);
  await fetch(base + '/api/links', json(cookie, { destination: 'example.com/once', slug: 'once-only', oneTime: true }));
  assert.equal((await fetch(base + '/once-only', { redirect: 'manual' })).status, 302);
  assert.equal((await fetch(base + '/once-only', { redirect: 'manual' })).status, 410);
}));
test('expired and unknown links return honest statuses', async () => withServer(async base => {
  const cookie = await login(base);
  await fetch(base + '/api/links', json(cookie, { destination: 'example.com/old', slug: 'old-link', expiresAt: '2020-01-01T00:00:00Z' }));
  assert.equal((await fetch(base + '/old-link', { redirect: 'manual' })).status, 410);
  assert.equal((await fetch(base + '/no-such-link', { redirect: 'manual' })).status, 404);
}));
test('device routing sends Android to Play Store rule', async () => withServer(async base => {
  const cookie = await login(base);
  await fetch(base + '/api/links', json(cookie, { destination: 'example.com/app', slug: 'get-app', rules: { android: 'example.com/play', ios: 'example.com/appstore' } }));
  const android = await fetch(base + '/get-app', { redirect: 'manual', headers: { 'User-Agent': 'Android Chrome Mobile' } });
  assert.equal(android.headers.get('location'), 'https://example.com/play');
  const ios = await fetch(base + '/get-app', { redirect: 'manual', headers: { 'User-Agent': 'iPhone Safari' } });
  assert.equal(ios.headers.get('location'), 'https://example.com/appstore');
}));
test('bulk create and CSV import', async () => withServer(async base => {
  const cookie = await login(base);
  const bulk = await (await fetch(base + '/api/links/bulk', json(cookie, { text: 'https://example.com/a | bulk-a | A\nhttps://example.com/b' }))).json();
  assert.equal(bulk.created.length, 2);
  const imported = await (await fetch(base + '/api/links/import', json(cookie, { format: 'csv', text: 'url,slug,title\nhttps://example.com/c,imported-c,C' }))).json();
  assert.equal(imported.created, 1);
}));
test('bio page create, public fetch and view count', async () => withServer(async base => {
  const cookie = await login(base);
  const created = await (await fetch(base + '/api/pages', json(cookie, { handle: 'teacher', displayName: 'Teacher', bio: 'Notes and classes', theme: 'midnight', blocks: [{ type: 'link', title: 'Notes', url: 'example.com/notes', icon: 'book', enabled: true }] }))).json();
  assert.equal(created.page.handle, 'teacher');
  const pub = await (await fetch(base + '/api/public/page?handle=teacher')).json();
  assert.equal(pub.page.blocks.length, 1);
  await fetch(base + '/api/public/page-view', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ handle: 'teacher' }) });
  const stats = await (await fetch(base + '/api/pages/' + created.page.id, { headers: { Cookie: cookie } })).json();
  assert.equal(stats.stats.views, 1);
}));
test('API token authenticates and can be revoked', async () => withServer(async base => {
  const cookie = await login(base);
  const { token, record } = await (await fetch(base + '/api/tokens', json(cookie, { name: 'CI' }))).json();
  assert.match(token, /^lf_/);
  const links = await fetch(base + '/api/links', { headers: { Authorization: 'Bearer ' + token } });
  assert.equal(links.status, 200);
  await fetch(base + '/api/tokens/' + record.id, { method: 'DELETE', headers: { Cookie: cookie } });
  assert.equal((await fetch(base + '/api/links', { headers: { Authorization: 'Bearer ' + token } })).status, 401);
}));
test('webhook to private host is rejected', async () => withServer(async base => {
  const cookie = await login(base);
  const res = await fetch(base + '/api/webhooks', json(cookie, { name: 'bad', url: 'http://127.0.0.1:9999/hook' }));
  assert.equal(res.status, 400);
}));
test('exports return CSV and backup JSON', async () => withServer(async base => {
  const cookie = await login(base);
  const csv = await (await fetch(base + '/api/export/links.csv', { headers: { Cookie: cookie } })).text();
  assert.match(csv, /^slug,title,destination/);
  const backup = await (await fetch(base + '/api/export/backup.json', { headers: { Cookie: cookie } })).json();
  assert.ok(backup.links.length >= 5);
}));
test('QR endpoint returns SVG and dashboard aggregates', async () => withServer(async base => {
  const cookie = await login(base);
  const svg = await (await fetch(base + '/api/qr.svg?text=https://example.com', { headers: { Cookie: cookie } })).text();
  assert.match(svg, /^<svg/);
  const dash = await (await fetch(base + '/api/dashboard', { headers: { Cookie: cookie } })).json();
  assert.ok(dash.analytics.total > 100);
  assert.ok(dash.topLinks.length > 0);
}));
test('register creates member, admin endpoints stay admin-only', async () => withServer(async base => {
  const reg = await fetch(base + '/api/auth/register', json('', { name: 'New User', email: 'new@example.com', password: 'password123' }));
  assert.equal(reg.status, 201);
  const loginRes = await fetch(base + '/api/auth/login', json('', { email: 'new@example.com', password: 'password123' }));
  const cookie = loginRes.headers.get('set-cookie').split(';')[0];
  assert.equal((await fetch(base + '/api/admin/users', { headers: { Cookie: cookie } })).status, 403);
}));
test('static app shell and manifest are served', async () => withServer(async base => {
  const home = await (await fetch(base + '/')).text();
  assert.match(home, /LinkForge/); assert.match(home, /manifest\.json/);
  const manifest = await (await fetch(base + '/manifest.json')).json();
  assert.equal(manifest.icons.length, 2);
}));
