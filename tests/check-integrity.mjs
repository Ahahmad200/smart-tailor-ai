// Run with:  node tests/check-integrity.mjs      (also runs first in `npm test`)
// Catches the mistakes that blank the whole website on GitHub Pages BEFORE you push:
//   • an empty or missing .js file (e.g. a file created on GitHub but never filled in)
//   • an import of a name that the other file does not export
//   • a garment marked "available" that has no engine registered in app.js
// Uses no project code, so it works even when a module is broken.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rel = (f) => path.relative(ROOT, f);
const problems = [];

const files = [];
(function walk(dir) {
  for (const f of fs.readdirSync(dir)) {
    if (f === 'node_modules' || f.startsWith('.')) continue;
    const p = path.join(dir, f);
    if (fs.statSync(p).isDirectory()) walk(p); else if (/\.(js|mjs)$/.test(f)) files.push(p);
  }
})(ROOT);

for (const f of files) if (fs.readFileSync(f, 'utf8').trim() === '') problems.push(`EMPTY FILE: ${rel(f)} — paste its contents in, or the website will not load.`);

for (const f of files) {
  const src = fs.readFileSync(f, 'utf8');
  for (const m of src.matchAll(/import\s*\{([^}]+)\}\s*from\s*'(\.[^']+)'/g)) {
    const target = path.resolve(path.dirname(f), m[2]);
    if (!fs.existsSync(target)) { problems.push(`MISSING FILE: ${rel(f)} imports ${m[2]} but that file does not exist (check the name and folder).`); continue; }
    const tsrc = fs.readFileSync(target, 'utf8');
    for (const raw of m[1].split(',')) {
      const name = raw.trim().split(/\s+as\s+/)[0];
      if (!name) continue;
      const re = new RegExp(`export\\s+(?:async\\s+)?(?:const|let|function|class)\\s+${name}\\b|export\\s*\\{[^}]*\\b${name}\\b[^}]*\\}`);
      if (!re.test(tsrc)) problems.push(`MISSING EXPORT: ${rel(f)} imports '${name}' but ${rel(target)} does not export it.`);
    }
  }
}

try {
  const me = fs.readFileSync(path.join(ROOT, 'engines/measurement-engine.js'), 'utf8');
  const app = fs.readFileSync(path.join(ROOT, 'app.js'), 'utf8');
  for (const m of me.matchAll(/'([a-z-]+)':\s*\{[^}]*?available:\s*true/g)) {
    if (!new RegExp(`'${m[1]}'\\s*:\\s*draft`).test(app)) problems.push(`NO ENGINE: garment '${m[1]}' is marked available but is not registered in the ENGINES map in app.js.`);
  }
} catch (e) { problems.push('Could not check garment registration: ' + e.message); }

if (problems.length) {
  console.log('\nPROJECT CHECK FAILED — do not push yet:\n');
  problems.forEach((p) => console.log('  ✗ ' + p));
  process.exit(1);
}
console.log(`Project check passed: ${files.length} source files, all non-empty, all imports resolve.`);
