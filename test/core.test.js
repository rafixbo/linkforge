'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core');
const util = require('../src/util');

test('normalizeUrl adds https and rejects dangerous schemes', () => {
  assert.equal(core.normalizeUrl('example.com/page'), 'https://example.com/page');
  assert.throws(() => core.normalizeUrl('javascript:alert(1)'), /not allowed/);
  assert.throws(() => core.normalizeUrl('data:text/html,hi'), /not allowed/);
  assert.throws(() => core.normalizeUrl(''), /required/);
  assert.equal(core.normalizeUrl('mailto:hi@example.com'), 'mailto:hi@example.com');
});
test('isPrivateHost blocks loopback and LAN ranges', () => {
  for (const h of ['localhost', '127.0.0.1', '10.0.0.5', '172.16.1.1', '192.168.1.1', '169.254.1.1', 'foo.local']) assert.equal(core.isPrivateHost(h), true, h);
  for (const h of ['example.com', '8.8.8.8', '172.32.0.1']) assert.equal(core.isPrivateHost(h), false, h);
});
test('applyUtm sets only provided params', () => {
  const out = core.applyUtm('https://example.com/?a=1', { source: 'youtube', campaign: 'winter' });
  assert.match(out, /utm_source=youtube/); assert.match(out, /utm_campaign=winter/); assert.doesNotMatch(out, /utm_medium/);
});
test('slug validation and reserved words', () => {
  assert.equal(util.validSlug('my-link_1'), true);
  assert.equal(util.validSlug('api'), false);
  assert.equal(util.validSlug('Bad Slug'), false);
  assert.equal(util.validSlug('-lead'), false);
  assert.equal(util.slugify('HSC Physics: Chapter 3!'), 'hsc-physics-chapter-3');
});
test('validateLinkInput cleans tags, variants, rules', () => {
  const clean = core.validateLinkInput({ destination: 'example.com', slug: 'abc', tags: 'Study, study, Video!', variants: [{ url: 'example.com/a', weight: 70, label: 'A' }], rules: { ios: 'example.com/ios' } });
  assert.deepEqual(clean.tags, ['study', 'video']);
  assert.equal(clean.variants[0].weight, 70);
  assert.equal(clean.rules.ios, 'https://example.com/ios');
  assert.throws(() => core.validateLinkInput({ destination: 'example.com', slug: 'abc' }, new Set(['abc'])), /already taken/);
});
test('linkState covers lifecycle', () => {
  const now = new Date('2026-12-17T12:00:00Z');
  assert.equal(core.linkState({}, now), 'active');
  assert.equal(core.linkState({ disabled: true }, now), 'disabled');
  assert.equal(core.linkState({ expiresAt: '2026-12-01T00:00:00Z' }, now), 'expired');
  assert.equal(core.linkState({ startsAt: '2027-01-01T00:00:00Z' }, now), 'scheduled');
  assert.equal(core.linkState({ maxClicks: 5, clickCount: 5 }, now), 'exhausted');
  assert.equal(core.linkState({ oneTime: true, burnedAt: '2026-12-17T00:00:00Z' }, now), 'burned');
});
test('parseUserAgent detects device, os, browser, bots', () => {
  const mobile = core.parseUserAgent('Mozilla/5.0 (Linux; Android 14; Pixel) AppleWebKit Chrome/120 Mobile Safari');
  assert.deepEqual([mobile.device, mobile.os, mobile.browser, mobile.bot], ['Mobile', 'Android', 'Chrome', false]);
  assert.equal(core.parseUserAgent('Googlebot/2.1').bot, true);
  assert.equal(core.parseUserAgent('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0) Safari/604').os, 'iOS');
});
test('pickDestination honors device rules before variants', () => {
  const link = { destination: 'https://example.com', rules: { ios: 'https://example.com/ios', android: 'https://example.com/android' }, variants: [{ url: 'https://example.com/a', weight: 100, label: 'A' }] };
  assert.equal(core.pickDestination(link, { userAgent: 'iPhone Safari' }).url, 'https://example.com/ios');
  assert.equal(core.pickDestination(link, { userAgent: 'Android Chrome Mobile' }).url, 'https://example.com/android');
  assert.equal(core.pickDestination(link, { userAgent: 'Windows Chrome', seed: 0.1 }).via, 'ab-variant');
});
test('pickDestination A/B weights are respected at boundaries', () => {
  const link = { destination: 'https://example.com', variants: [{ url: 'https://example.com/a', weight: 60, label: 'A' }, { url: 'https://example.com/b', weight: 40, label: 'B' }] };
  assert.equal(core.pickDestination(link, { seed: 0.59 }).variant, 'A');
  assert.equal(core.pickDestination(link, { seed: 0.61 }).variant, 'B');
});
test('pickDestination language rules and UTM fallback', () => {
  const link = { destination: 'https://example.com', utm: { source: 'fb' }, rules: { languages: { bn: 'https://example.com/bn' } } };
  assert.equal(core.pickDestination(link, { language: 'bn-BD,bn;q=0.9' }).url, 'https://example.com/bn');
  assert.match(core.pickDestination(link, { language: 'en' }).url, /utm_source=fb/);
});
test('aggregateClicks builds series and tallies', () => {
  const now = new Date('2026-12-17T12:00:00Z');
  const clicks = [
    { at: '2026-12-17T01:00:00Z', visitor: 'a', referrer: 'youtube.com', device: 'Mobile', browser: 'Chrome', os: 'Android', country: 'BD', source: 'qr' },
    { at: '2026-12-17T02:00:00Z', visitor: 'a', referrer: 'youtube.com', device: 'Mobile', browser: 'Chrome', os: 'Android', country: 'BD', source: 'link' },
    { at: '2026-12-16T02:00:00Z', visitor: 'b', referrer: 'Direct', device: 'Desktop', browser: 'Safari', os: 'macOS', country: 'US', source: 'link' },
  ];
  const agg = core.aggregateClicks(clicks, { days: 7, now });
  assert.equal(agg.total, 3); assert.equal(agg.uniques, 2); assert.equal(agg.qrScans, 1);
  assert.equal(agg.series.length, 7); assert.equal(agg.series[6].clicks, 2);
  assert.equal(agg.referrers[0].name, 'youtube.com');
});
test('validatePageInput and visibleBlocks scheduling', () => {
  const page = core.validatePageInput({ handle: 'demo', theme: 'nope', blocks: [
    { type: 'link', title: 'A', url: 'example.com' },
    { type: 'link', title: 'Later', url: 'example.com', startsAt: '2999-01-01' },
    { type: 'header', title: 'Head' },
  ] });
  assert.equal(page.theme, 'aurora');
  assert.equal(core.visibleBlocks(page).length, 2);
  assert.throws(() => core.validatePageInput({ handle: 'Bad Handle!' }), /Handle/);
});
test('importRows parses CSV with header and Bitly-style columns', () => {
  const rows = core.importRows('url,slug,title\nhttps://example.com/a,hello,Hello\nhttps://example.com/b,,B', 'csv');
  assert.equal(rows.length, 2); assert.equal(rows[0].slug, 'hello');
  const json = core.importRows(JSON.stringify([{ long_url: 'https://example.com/x', title: 'X' }]), 'json');
  assert.equal(json[0].destination, 'https://example.com/x');
});
test('bulkParse handles pipe format', () => {
  const rows = core.bulkParse('https://example.com/a | slug-a | Title A\nhttps://example.com/b');
  assert.deepEqual(rows[0], { destination: 'https://example.com/a', slug: 'slug-a', title: 'Title A' });
  assert.equal(rows[1].slug, '');
});
test('csv round trip with quotes', () => {
  const text = util.toCsv([['a', 'b,c'], ['"q"', 'line\nbreak']]);
  assert.deepEqual(util.parseCsv(text), [['a', 'b,c'], ['"q"', 'line\nbreak']]);
});
test('password hashing verifies and rejects', () => {
  const { salt, hash } = util.hashPassword('correct horse');
  assert.equal(util.verifyPassword('correct horse', salt, hash), true);
  assert.equal(util.verifyPassword('wrong', salt, hash), false);
});
test('visitorHash is stable per day and changes across days', () => {
  assert.equal(core.visitorHash('1.2.3.4', 'ua', '2026-12-17', 's'), core.visitorHash('1.2.3.4', 'ua', '2026-12-17', 's'));
  assert.notEqual(core.visitorHash('1.2.3.4', 'ua', '2026-12-17', 's'), core.visitorHash('1.2.3.4', 'ua', '2026-12-18', 's'));
});
