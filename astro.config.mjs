// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Set SITE_URL to the production origin (e.g. https://geo-game.example.com) so canonical
// URLs, Open Graph tags, robots.txt and the sitemap use it. On Vercel the production
// domain is picked up automatically if SITE_URL is not set.
const site = process.env.SITE_URL || (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : 'https://geo-game.pages.dev');

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [sitemap()],
  vite: {
    build: { chunkSizeWarningLimit: 800 },
  },
});
