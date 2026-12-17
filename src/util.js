'use strict';
const crypto = require('node:crypto');

const SLUG_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
const RESERVED = new Set(['api','app','assets','admin','login','logout','register','health','docs','r','s','qr','favicon.ico','manifest.json','sw.js','robots.txt','styles.css','app.js','icon.svg','icon-192.png','icon-512.png','apple-touch-icon.png','og.png','linkforge','settings','analytics','links','pages','campaigns','webhooks','tokens','users','audit','import','export','preview','unlock','go','bio','u','p','static','public']);

function id(prefix = '') { return prefix + crypto.randomBytes(9).toString('base64url'); }
function token(bytes = 24) { return crypto.randomBytes(bytes).toString('base64url'); }
function nowIso(d = new Date()) { return d.toISOString(); }
function sha256(s) { return crypto.createHash('sha256').update(String(s)).digest('hex'); }
function hmac(secret, s) { return crypto.createHmac('sha256', String(secret)).update(String(s)).digest('base64url'); }
function timingEq(a, b) { const x = Buffer.from(String(a)); const y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); }

function randomSlug(len = 6) {
  let out = '';
  const bytes = crypto.randomBytes(len);
  for (let i = 0; i < len; i++) out += SLUG_ALPHABET[bytes[i] % SLUG_ALPHABET.length];
  return out;
}
function slugify(input, max = 48) {
  return String(input || '').toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, max).replace(/-+$/g, '');
}
function validSlug(slug) {
  return typeof slug === 'string' && /^[a-z0-9][a-z0-9_-]{1,63}$/.test(slug) && !RESERVED.has(slug);
}
function validHandle(h) { return typeof h === 'string' && /^[a-z0-9][a-z0-9_.-]{1,39}$/.test(h) && !RESERVED.has(h); }

function hashPassword(password, salt = crypto.randomBytes(16).toString('hex')) {
  const hash = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return { salt, hash };
}
function verifyPassword(password, salt, expected) {
  if (!salt || !expected) return false;
  return timingEq(hashPassword(password, salt).hash, expected);
}

function escapeHtml(s) {
  return String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function clamp(n, lo, hi, fallback) { const v = Number(n); return Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : fallback; }
function dayKey(iso) { return String(iso).slice(0, 10); }
function addDays(date, days) { const d = new Date(date); d.setUTCDate(d.getUTCDate() + days); return d; }

function parseCsv(text) {
  const rows = []; let row = [], field = '', quoted = false;
  const s = String(text || '').replace(/^\uFEFF/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (quoted) {
      if (c === '"') { if (s[i + 1] === '"') { field += '"'; i++; } else quoted = false; }
      else field += c;
    } else if (c === '"') quoted = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n') { row.push(field); rows.push(row); row = []; field = ''; }
    else if (c !== '\r') field += c;
  }
  if (field.length || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(v => String(v).trim() !== ''));
}
function csvCell(v) { const s = String(v ?? ''); return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s; }
function toCsv(rows) { return rows.map(r => r.map(csvCell).join(',')).join('\n') + '\n'; }

module.exports = { RESERVED, id, token, nowIso, sha256, hmac, timingEq, randomSlug, slugify, validSlug, validHandle, hashPassword, verifyPassword, escapeHtml, clamp, dayKey, addDays, parseCsv, toCsv };
