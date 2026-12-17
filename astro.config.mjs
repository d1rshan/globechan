// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';

// Set SITE_URL to the production origin (e.g. https://globechan.example.com) so canonical
// URLs, Open Graph tags, robots.txt and the sitemap use it.
const site = process.env.SITE_URL || 'https://globechan.d1rshan.workers.dev';

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'ignore',
  integrations: [sitemap()],
  vite: {
    build: { chunkSizeWarningLimit: 800 },
    // `npm run dev` serves pages; the API comes from the Worker (`npm run dev:api`).
    server: { proxy: { '/api': 'http://127.0.0.1:8787' } },
  },
});
