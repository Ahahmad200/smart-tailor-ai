// Usage:  node scripts/bump-version.mjs 0.5.1
// Stamps ONE version number everywhere so browsers (and GitHub Pages' cache) can never mix old and new files:
//   • every relative import in every .js file gets ?v=<version>
//   • index.html (style.css and app.js) and package.json get the same version
// Run it before every push, then `npm test`.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ver = process.argv[2];
if (!/^\d+\.\d+\.\d+$/.test(ver || '')) { console.error('Give a version like 0.5.1'); process.exit(1); }
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SKIP = new Set(['node_modules', 'tests', 'scripts', '.git']);
let changed = 0;

const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    if (SKIP.has(f) || f.startsWith('.')) continue;
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p); else if (f.endsWith('.js')) files.push(p);
  }
})(ROOT);

for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  const out = src.replace(/(from\s*|import\s*\(?\s*)'(\.{1,2}\/[^']+?\.js)(\?v=[\d.]+)?'/g, `$1'$2?v=${ver}'`);
  if (out !== src) { fs.writeFileSync(f, out); changed++; }
}
const html = path.join(ROOT, 'index.html');
let h = fs.readFileSync(html, 'utf8');
h = h.replace(/(style\.css)(\?v=[\d.]+)?/g, `$1?v=${ver}`).replace(/(app\.js)(\?v=[\d.]+)?/g, `$1?v=${ver}`);
fs.writeFileSync(html, h);
const pj = path.join(ROOT, 'package.json');
fs.writeFileSync(pj, fs.readFileSync(pj, 'utf8').replace(/"version":\s*"[\d.]+"/, `"version": "${ver}"`));
console.log(`Stamped version ${ver}: ${changed} JS files, index.html, package.json.`);
