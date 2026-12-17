'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const { qrMatrix, qrSvg, byteCapacity, _internals } = require('../src/qr');

test('format bits match the QR specification table for level M', () => {
  const expected = ['101010000010010','101000100100101','101111001111100','101101101001011','100010111111001','100000011001110','100111110010111','100101010100000'];
  for (let mask = 0; mask < 8; mask++) assert.equal(_internals.formatBits(mask).toString(2).padStart(15, '0'), expected[mask]);
});
test('byte capacities match level M table', () => {
  assert.deepEqual([1,2,3,4,5,6,7,8,9,10].map(byteCapacity), [14,26,42,62,84,106,122,152,180,213]);
});
test('matrix has finder patterns, timing and dark module', () => {
  const { modules, size } = qrMatrix('https://example.com');
  assert.equal(size, modules.length);
  assert.equal(modules[0][0], true); assert.equal(modules[0][6], true); assert.equal(modules[1][1], false);
  assert.equal(modules[6][8], true); assert.equal(modules[8][6], true);
  assert.equal(modules[size - 8][8], true);
});
test('version grows with payload and rejects oversize', () => {
  assert.equal(qrMatrix('hi').version, 1);
  assert.ok(qrMatrix('x'.repeat(100)).version >= 6);
  assert.throws(() => qrMatrix('x'.repeat(214)), /too long/);
});
test('reed-solomon remainder makes syndromes zero', () => {
  const data = [0x40, 0x16, 0x86, 0x56, 0xc6, 0xc6, 0xf2, 0x05, 0x74, 0xf5, 0x24, 0xc4, 0x40, 0xec, 0x11, 0xec];
  const ec = _internals.rsRemainder(data, 10);
  assert.equal(ec.length, 10);
  assert.deepEqual(_internals.rsRemainder([...data, ...ec], 10), new Array(10).fill(0));
});
test('data codewords start with byte mode and length', () => {
  const cw = _internals.encodeDataCodewords([...Buffer.from('HELLO')], 1);
  assert.equal(cw.length, 16);
  assert.equal(cw[0] >> 4, 0b0100);
  assert.equal(((cw[0] & 0x0f) << 4) | (cw[1] >> 4), 5);
});
test('svg output is self-contained with quiet zone', () => {
  const svg = qrSvg('https://example.com', { logoText: 'LF' });
  assert.match(svg, /^<svg/); assert.match(svg, /viewBox="0 0 33 33"/); assert.match(svg, />LF</);
});
test('same input produces identical matrix (deterministic mask choice)', () => {
  assert.deepEqual(qrMatrix('https://example.com/abc').modules, qrMatrix('https://example.com/abc').modules);
});
