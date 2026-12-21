#!/usr/bin/env node
/**
 * Copies the flag of every pool country (the 195 that can be an answer) from the flag-icons
 * package (MIT, https://github.com/lipis/flag-icons) into public/flags/:
 *
 *   npm run build:flags
 *
 * Output: public/flags/<iso2>.svg (lowercase, 4:3), used by learn mode and the passport
 * (src/lib/flags.ts). Committed, so a build never needs the package.
 */
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules/flag-icons/flags/4x3');
const out = join(root, 'public/flags');
const pool = JSON.parse(readFileSync(join(root, 'src/data/countries.json'), 'utf8')).filter((c) => c.inPool);

rmSync(out, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const have = new Set(readdirSync(src));
const missing = [];
for (const c of pool) {
  const file = `${c.iso2.toLowerCase()}.svg`;
  if (have.has(file)) copyFileSync(join(src, file), join(out, file));
  else missing.push(c.id);
}
if (missing.length) throw new Error(`No flag for ${missing.join(', ')}`);
console.log(`${pool.length} flags in public/flags/`);
