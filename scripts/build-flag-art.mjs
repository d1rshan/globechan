#!/usr/bin/env node
// Optional art bake. Set PLAYWRIGHT_MODULE and CHROMIUM as for build-traveller.mjs.
import { copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import sharp from 'sharp';

const { outputFiles: [bundle] } = await build({
  stdin: {
    contents: 'import { renderFlagHost } from "./scripts/traveller/flag-host.ts"; window.renderFlagHost = renderFlagHost;',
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
  const [rest, happy] = (await page.evaluate(() => window.renderFlagHost())).map(png => Buffer.from(png, 'base64'));
  const path = (file) => fileURLToPath(new URL(file, import.meta.url));
  copyFileSync(path('../node_modules/flag-icons/flags/1x1/ch.svg'), path('../public/flag-it/ch.svg'));
  const nepal = readFileSync(path('../public/flags/np.svg'), 'utf8');
  writeFileSync(path('../public/flag-it/np.svg'), nepal.replace('viewBox="0 0 640 480"', 'viewBox="0 0 372 480"'));
  await sharp(rest).webp({ quality: 92 }).toFile(path('../public/flag-it/host.webp'));
  await sharp(happy).webp({ quality: 92 }).toFile(path('../public/flag-it/host-happy.webp'));

  // A little pennant in the game's palette represents the category without spoiling a quiz flag.
  const pennant = Buffer.from(`<svg width="390" height="390" viewBox="0 0 390 390" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="pole"><stop stop-color="#f8dfb1"/><stop offset=".45" stop-color="#ffe9c2"/><stop offset="1" stop-color="#c68f5f"/></linearGradient>
      <linearGradient id="cloth" x2=".92" y2=".75"><stop stop-color="#73dfc4"/><stop offset=".55" stop-color="#38bca9"/><stop offset="1" stop-color="#2c8f94"/></linearGradient>
    </defs>
    <ellipse cx="186" cy="348" rx="135" ry="13" fill="#4c888e" opacity=".12"/>
    <rect x="169" y="65" width="19" height="247" rx="9.5" fill="url(#pole)"/>
    <circle cx="179" cy="64" r="13" fill="url(#pole)"/>
    <path d="M184 79c64-22 106 19 163-4l8 122c-58 26-109-15-171 10z" fill="url(#cloth)"/>
    <path d="M190 84c63-20 104 18 151-2" fill="none" stroke="#dcfff0" stroke-linecap="round" stroke-width="6" opacity=".63"/>
    <path d="M268 105c3 23 9 29 30 33-21 5-27 12-30 34-5-22-11-29-32-34 21-4 27-10 32-33z" fill="#fff6d7"/>
    <path d="M329 223c2 12 6 16 17 18-11 2-15 6-17 18-3-12-7-16-18-18 11-2 15-6 18-18z" fill="#fff"/>
  </svg>`);
  const mascot = await sharp(rest).resize(215).png().toBuffer();
  const art = await sharp(pennant).composite([{ input: mascot, left: 17, top: 135 }]).png().toBuffer();
  await sharp(art).toFile(path('./og/flag-it.png'));
  await sharp(art).resize(340, 210, { fit: 'contain', background: '#00000000' })
    .webp({ quality: 92 }).toFile(path('../public/flag-it.webp'));
} finally {
  await browser.close();
}
