#!/usr/bin/env node
// Pass the svg/ directory of https://github.com/hampusborgos/country-flags/tree/c09927e63705529bbf59ca6684cd9b23225dddad.
import { mkdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const source = process.argv[2];
if (!source) throw new Error('Pass the country-flags svg/ directory as the first argument');
const countries = JSON.parse(await readFile(new URL('../src/data/countries.json', import.meta.url), 'utf8'));
const output = new URL('../public/flag-it/flags/', import.meta.url);
await mkdir(output, { recursive: true });
for (const { iso2 } of countries.filter(country => country.inPool)) {
  const code = iso2.toLowerCase();
  const svg = await readFile(join(source, `${code}.svg`), 'utf8');
  const { width, height } = await sharp(Buffer.from(svg), { limitInputPixels: false }).metadata();
  const scale = Math.min(690 / width, 400 / height);
  // Set raster dimensions on the root so unusually large SVG coordinate systems never
  // make the renderer allocate the full coordinate space before downscaling.
  const sized = svg.replace(/<svg\b[^>]*>/, tag => {
    const root = tag.replace(/\s(?:width|height)\s*=\s*(?:"[^"]*"|'[^']*')/g, '');
    const view = /\sviewBox\s*=/.test(root) ? '' : ` viewBox="0 0 ${width} ${height}"`;
    return `${root.slice(0, -1)}${view} width="${Math.round(width * scale)}" height="${Math.round(height * scale)}">`;
  });
  await sharp(Buffer.from(sized))
    .resize(690, 400, { fit: 'inside' })
    .webp({ lossless: true })
    .toFile(new URL(`${code}.webp`, output).pathname);
}
