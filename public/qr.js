'use strict';
// Minimal QR Code encoder (byte mode, error-correction level M, versions 1-10).
// Implemented from the QR specification structure: GF(256) Reed-Solomon,
// block interleaving, mask evaluation by penalty score. Zero dependencies.

const EXP = new Array(512); const LOG = new Array(256);
{ let x = 1; for (let i = 0; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; } for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255]; }
function gfMul(a, b) { return a && b ? EXP[LOG[a] + LOG[b]] : 0; }
function rsGenerator(deg) {
  let poly = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(poly.length + 1).fill(0);
    for (let j = 0; j < poly.length; j++) { next[j] ^= gfMul(poly[j], EXP[i]); next[j + 1] ^= poly[j]; }
    poly = next;
  }
  return poly; // coefficients highest-first excluding leading 1 handled by caller order below
}
function rsRemainder(data, deg) {
  const gen = rsGenerator(deg); // length deg+1, gen[deg] === 1
  const res = new Array(deg).fill(0);
  for (const byte of data) {
    const factor = byte ^ res.shift(); res.push(0);
    if (factor) for (let i = 0; i < deg; i++) res[i] ^= gfMul(gen[deg - 1 - i], factor);
  }
  return res;
}

// version: [totalCodewords, ecPerBlock, numBlocks, alignmentCenters, remainderBits]
const VERSIONS = {
  1: [26, 10, 1, [], 0], 2: [44, 16, 1, [6, 18], 7], 3: [70, 26, 1, [6, 22], 7],
  4: [100, 18, 2, [6, 26], 7], 5: [134, 24, 2, [6, 30], 7], 6: [172, 16, 4, [6, 34], 7],
  7: [196, 18, 4, [6, 22, 38], 0], 8: [242, 22, 4, [6, 24, 42], 0],
  9: [292, 22, 5, [6, 26, 46], 0], 10: [346, 26, 5, [6, 28, 50], 0],
};
function dataCapacity(version) { const [total, ec, blocks] = VERSIONS[version]; return total - ec * blocks; }
function byteCapacity(version) { return dataCapacity(version) - (version >= 10 ? 3 : 2); }

function encodeDataCodewords(bytes, version) {
  const cap = dataCapacity(version) * 8;
  const bits = [];
  const push = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >>> i) & 1); };
  push(0b0100, 4); push(bytes.length, version >= 10 ? 16 : 8);
  for (const b of bytes) push(b, 8);
  const term = Math.min(4, cap - bits.length); for (let i = 0; i < term; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const pads = [0xec, 0x11]; let p = 0;
  while (bits.length < cap) { push(pads[p++ % 2], 8); }
  const out = [];
  for (let i = 0; i < bits.length; i += 8) { let v = 0; for (let j = 0; j < 8; j++) v = (v << 1) | bits[i + j]; out.push(v); }
  return out;
}
function interleave(data, version) {
  const [total, ecLen, blocks] = VERSIONS[version];
  const shortLen = Math.floor(data.length / blocks);
  const longCount = data.length % blocks;
  const dataBlocks = []; const ecBlocks = []; let offset = 0;
  for (let i = 0; i < blocks; i++) {
    const len = shortLen + (i >= blocks - longCount ? 1 : 0);
    const block = data.slice(offset, offset + len); offset += len;
    dataBlocks.push(block); ecBlocks.push(rsRemainder(block, ecLen));
  }
  const out = [];
  const maxLen = Math.max(...dataBlocks.map(b => b.length));
  for (let i = 0; i < maxLen; i++) for (const b of dataBlocks) if (i < b.length) out.push(b[i]);
  for (let i = 0; i < ecLen; i++) for (const b of ecBlocks) out.push(b[i]);
  if (out.length !== total) throw new Error('QR interleave size mismatch');
  return out;
}

function makeMatrix(version) {
  const size = version * 4 + 17;
  const modules = Array.from({ length: size }, () => new Array(size).fill(null));
  const set = (x, y, v) => { if (x >= 0 && x < size && y >= 0 && y < size) modules[y][x] = v; };
  const finder = (cx, cy) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      set(cx + dx, cy + dy, d !== 2 && d !== 4);
    }
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  for (let i = 0; i < size; i++) {
    if (modules[6][i] === null) modules[6][i] = i % 2 === 0;
    if (modules[i][6] === null) modules[i][6] = i % 2 === 0;
  }
  const centers = VERSIONS[version][3];
  for (const cy of centers) for (const cx of centers) {
    if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++)
      set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  // Reserve format information areas.
  for (let i = 0; i < 9; i++) { if (modules[8][i] === null) modules[8][i] = false; if (modules[i][8] === null) modules[i][8] = false; }
  for (let i = 0; i < 8; i++) { modules[8][size - 1 - i] = false; modules[size - 1 - i][8] = false; }
  modules[size - 8][8] = true; // dark module
  if (version >= 7) {
    for (let i = 0; i < 18; i++) {
      const bit = versionInfoBit(version, i);
      modules[Math.floor(i / 3)][size - 11 + (i % 3)] = bit;
      modules[size - 11 + (i % 3)][Math.floor(i / 3)] = bit;
    }
  }
  return modules;
}
function versionInfoBit(version, i) {
  let rem = version;
  for (let k = 0; k < 12; k++) rem = (rem << 1) ^ ((rem >>> 11) * 0x1f25);
  const bits = (version << 12) | (rem & 0xfff);
  return ((bits >>> i) & 1) === 1;
}
function formatBits(mask) {
  const data = (0b00 << 3) | mask; // EC level M = 00
  let rem = data;
  for (let i = 0; i < 10; i++) rem = (rem << 1) ^ ((rem >>> 9) * 0x537);
  return ((data << 10) | (rem & 0x3ff)) ^ 0x5412;
}
function drawFormat(modules, mask) {
  const size = modules.length; const bits = formatBits(mask);
  const get = i => ((bits >>> i) & 1) === 1;
  for (let i = 0; i <= 5; i++) modules[8][i] = get(i);
  modules[8][7] = get(6); modules[8][8] = get(7); modules[7][8] = get(8);
  for (let i = 9; i < 15; i++) modules[14 - i][8] = get(i);
  for (let i = 0; i < 8; i++) modules[size - 1 - i][8] = get(i);
  for (let i = 8; i < 15; i++) modules[8][size - 15 + i] = get(i);
  modules[size - 8][8] = true;
}
const MASKS = [
  (x, y) => (x + y) % 2 === 0, (x, y) => y % 2 === 0, (x) => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0, (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];
function penalty(m) {
  const size = m.length; let score = 0;
  const runPenalty = line => {
    let s = 0, run = 1;
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && line[i] === line[i - 1]) run++;
      else { if (run >= 5) s += 3 + (run - 5); run = 1; }
    }
    return s;
  };
  for (let y = 0; y < size; y++) { score += runPenalty(m[y]); score += runPenalty(m.map(r => r[y])); }
  for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++)
    if (m[y][x] === m[y][x + 1] && m[y][x] === m[y + 1][x] && m[y][x] === m[y + 1][x + 1]) score += 3;
  const pattern = [true, false, true, true, true, false, true, false, false, false, false];
  const pattern2 = [false, false, false, false, true, false, true, true, true, false, true];
  const matchAt = (line, i, pat) => pat.every((v, k) => line[i + k] === v);
  for (let y = 0; y < size; y++) {
    const col = m.map(r => r[y]);
    for (let i = 0; i + 11 <= size; i++) {
      if (matchAt(m[y], i, pattern) || matchAt(m[y], i, pattern2)) score += 40;
      if (matchAt(col, i, pattern) || matchAt(col, i, pattern2)) score += 40;
    }
  }
  let dark = 0; for (const row of m) for (const v of row) if (v) dark++;
  const percent = dark * 100 / (size * size);
  score += Math.floor(Math.abs(percent - 50) / 5) * 10;
  return score;
}

function qrMatrix(text) {
  const bytes = typeof Buffer !== 'undefined' ? [...Buffer.from(String(text), 'utf8')] : [...new TextEncoder().encode(String(text))];
  let version = 0;
  for (let v = 1; v <= 10; v++) if (bytes.length <= byteCapacity(v)) { version = v; break; }
  if (!version) throw new Error('Text too long for QR code (max 213 bytes at level M)');
  const codewords = interleave(encodeDataCodewords(bytes, version), version);
  const bits = [];
  for (const cw of codewords) for (let i = 7; i >= 0; i--) bits.push((cw >>> i) & 1);
  for (let i = 0; i < VERSIONS[version][4]; i++) bits.push(0);
  const base = makeMatrix(version); const size = base.length;
  let best = null;
  for (let mask = 0; mask < 8; mask++) {
    const m = base.map(row => row.slice());
    let bitIndex = 0; let upward = true;
    for (let right = size - 1; right >= 1; right -= 2) {
      if (right === 6) right = 5;
      for (let vert = 0; vert < size; vert++) {
        const y = upward ? size - 1 - vert : vert;
        for (const x of [right, right - 1]) {
          if (m[y][x] === null) {
            let bit = bitIndex < bits.length ? bits[bitIndex++] === 1 : false;
            if (MASKS[mask](x, y)) bit = !bit;
            m[y][x] = bit;
          }
        }
      }
      upward = !upward;
    }
    drawFormat(m, mask);
    const score = penalty(m);
    if (!best || score < best.score) best = { modules: m, mask, score, version, size };
  }
  return best;
}
function qrSvg(text, { size = 256, fg = '#111827', bg = '#ffffff', margin = 4, logoText = '' } = {}) {
  const { modules } = qrMatrix(text); const n = modules.length; const total = n + margin * 2;
  let path = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++)
    if (modules[y][x]) path += `M${x + margin} ${y + margin}h1v1h-1z`;
  const logo = logoText ? `<rect x="${total / 2 - 3.2}" y="${total / 2 - 3.2}" width="6.4" height="6.4" rx="1.4" fill="${bg}"/><text x="${total / 2}" y="${total / 2 + 1.1}" text-anchor="middle" font-family="Inter,system-ui,sans-serif" font-size="3.2" font-weight="800" fill="${fg}">${String(logoText).replace(/[<>&"]/g, '').slice(0, 2)}</text>` : '';
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${total} ${total}" role="img" aria-label="QR code"><rect width="${total}" height="${total}" fill="${bg}"/><path d="${path}" fill="${fg}"/>${logo}</svg>`;
}
const QR_EXPORTS = { qrMatrix, qrSvg, byteCapacity, _internals: { rsRemainder, formatBits, encodeDataCodewords, interleave } };
if (typeof module !== 'undefined' && module.exports) module.exports = QR_EXPORTS;
if (typeof window !== 'undefined') window.LinkForgeQR = QR_EXPORTS;
