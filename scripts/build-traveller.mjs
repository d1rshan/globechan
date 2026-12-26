#!/usr/bin/env node
/**
 * Bake the Explore catalogue traveller. Optional art tool, not part of a website build.
 * Requires Playwright, Chromium and FFmpeg with libwebp; no runtime dependencies in the catalogue.
 * Run: node scripts/build-traveller.mjs (after installing optional Playwright tooling)
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { createRequire } from 'node:module';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const temp = mkdtempSync(join(tmpdir(), 'globechan-traveller-'));
try {
  const { outputFiles: [bundle] } = await build({
    stdin: {
      contents: 'import { renderTraveller } from "./scripts/traveller/model.ts"; window.renderTraveller = renderTraveller;',
      resolveDir: root,
    },
    bundle: true, write: false, minify: true, format: 'iife',
  });
  // Playwright is an optional local art tool, not a project/production dependency.
  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || 'playwright');
  const browser = await chromium.launch({
    executablePath: process.env.CHROMIUM || undefined,
    args: ['--no-sandbox', '--disable-dev-shm-usage', '--enable-unsafe-swiftshader', '--use-gl=angle', '--use-angle=swiftshader'],
  });
  let frames;
  try {
    const page = await browser.newPage();
    await page.addScriptTag({ content: bundle.text });
    frames = await page.evaluate(() => window.renderTraveller());
  } finally {
    await browser.close();
  }
  if (frames?.length !== 48) throw new Error('Chromium did not render all 48 frames');
  for (const [i, png] of frames.entries()) writeFileSync(join(temp, `frame-${String(i).padStart(2, '0')}.png`), Buffer.from(png, 'base64'));
  const encode = (args) => execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], { stdio: 'inherit' });
  encode(['-i', join(temp, 'frame-00.png'), '-c:v', 'libwebp', '-quality', '80', join(root, 'public/explore-traveller.webp')]);
  encode(['-framerate', '12', '-i', join(temp, 'frame-%02d.png'), '-c:v', 'libwebp_anim', '-quality', '55', '-compression_level', '3', '-loop', '0', join(root, 'public/explore-traveller-idle.webp')]);
} finally {
  rmSync(temp, { recursive: true, force: true });
}
