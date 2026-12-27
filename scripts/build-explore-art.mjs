#!/usr/bin/env node
// Bake the transparent island art for build:og. Requires optional Playwright and Chromium.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import sharp from 'sharp';

const { outputFiles: [bundle] } = await build({
  stdin: {
    contents: 'import { renderIslands } from "./scripts/og/countries/scene.ts"; window.renderIslands = renderIslands;',
    resolveDir: fileURLToPath(new URL('..', import.meta.url)),
  },
  bundle: true, write: false, minify: true, format: 'iife',
});
const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
const browser = await chromium.launch({
  executablePath: process.env.CHROMIUM || undefined,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-angle=swiftshader'],
});
try {
  const page = await browser.newPage();
  await page.addScriptTag({ content: bundle.text });
  const islands = await page.evaluate(() => window.renderIslands());
  for (const [slug, png] of Object.entries(islands)) {
    const art = await sharp(Buffer.from(png, 'base64')).resize(620).webp({ quality: 93 }).toBuffer();
    writeFileSync(new URL(`./og/countries/${slug}.webp`, import.meta.url), art);
  }
} finally {
  await browser.close();
}
