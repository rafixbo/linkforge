'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const root = path.join(__dirname, '..');
const files = [];
function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    if (entry.name === 'node_modules' || entry.name === 'data' || entry.name === '.git') continue;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(full);
    else if (entry.name.endsWith('.js')) files.push(full);
  }
}
walk(root);
let failed = 0;
for (const file of files) {
  try { execFileSync(process.execPath, ['--check', file], { stdio: 'pipe' }); }
  catch (e) { failed++; console.error('Syntax error:', path.relative(root, file), String(e.stderr || e.message)); }
  const text = fs.readFileSync(file, 'utf8');
  const secretPattern = new RegExp(['gh' + 'p_', 'github' + '_pat_', 's' + 'k-[A-Za-z0-9]{20,}', 'AK' + 'IA[0-9A-Z]{16}', 'BEGIN [A-Z ]*PRIVATE ' + 'KEY'].join('|'));
  if (secretPattern.test(text)) {
    failed++; console.error('Possible secret in', path.relative(root, file));
  }
}
console.log(`Lint: ${files.length} JS files checked, secret scan ${failed ? 'FAILED' : 'clean'}`);
process.exitCode = failed ? 1 : 0;
