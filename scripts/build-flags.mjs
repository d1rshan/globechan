#!/usr/bin/env node
/**
 * Copies the flag of every pool country (the 195 that can be an answer) from the flag-icons
 * package (MIT, https://github.com/lipis/flag-icons) into public/flags/, and draws them all
 * into two sprite sheets:
 *
 *   bun run build:flags
 *
 * Output (committed, so a build never needs the package):
 * - public/flags/<iso2>.svg (lowercase, 4:3): the big flags (a new country's card, the detail).
 * - public/flags/sprite-<hash>.webp and sprite-grey-<hash>.webp: every flag at 156×117 in a grid,
 *   in colour and greyed. The passport grid, the big moments and the summary use these: one
 *   image decoded once, where 195 SVG <img>s each cost the main thread a whole SVG document
 *   (measured: over a second at 4× CPU throttling; see docs/learn.md#performance).
 * - src/data/flag-sprite.json: the sheet's file names, size and the iso2 order.
 */
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const src = join(root, 'node_modules/flag-icons/flags/4x3');
const out = join(root, 'public/flags');
const pool = JSON.parse(readFileSync(join(root, 'src/data/countries.json'), 'utf8')).filter((c) => c.inPool);

/** One cell: the 52 × 39 px grid flag at 3× pixel density, so it stays sharp on phones. */
const W = 156;
const H = 117;
const COLS = 15;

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

const codes = pool.map((c) => c.iso2.toLowerCase()).sort();
const rows = Math.ceil(codes.length / COLS);
const cells = await Promise.all(
  codes.map(async (code, i) => ({
    input: await sharp(join(out, `${code}.svg`), { density: 300 }).resize(W, H, { fit: 'fill' }).png().toBuffer(),
    left: (i % COLS) * W,
    top: Math.floor(i / COLS) * H,
  }))
);
const sheet = await sharp({ create: { width: COLS * W, height: rows * H, channels: 4, background: '#00000000' } })
  .composite(cells)
  .png()
  .toBuffer();
const write = async (name, img) => {
  const buf = await img.webp({ quality: 82, effort: 6 }).toBuffer();
  const file = `${name}-${createHash('sha256').update(buf).digest('hex').slice(0, 8)}.webp`;
  writeFileSync(join(out, file), buf);
  return { file, kb: Math.round(buf.length / 1024) };
};
const colour = await write('sprite', sharp(sheet));
// Grey and a little lighter, as a flag not unlocked yet; the card fades it further with opacity.
const grey = await write('sprite-grey', sharp(sheet).grayscale().linear(0.75, 60));
writeFileSync(
  join(root, 'src/data/flag-sprite.json'),
  JSON.stringify({ colour: `/flags/${colour.file}`, grey: `/flags/${grey.file}`, cols: COLS, rows, codes }) + '\n'
);
console.log(`${pool.length} flags in public/flags/, sprites ${colour.kb} KB + ${grey.kb} KB`);
