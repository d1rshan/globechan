// @ts-check
import { defineConfig } from 'astro/config';
import sitemap from '@astrojs/sitemap';
import modelPreview from './src/explore/preview/integration.mjs';

// Set SITE_URL to the production origin (e.g. https://globechan.lol) so canonical
// URLs, Open Graph tags, robots.txt and the sitemap use it.
const site = process.env.SITE_URL || 'https://globechan.lol';

/**
 * Dev only: serve every /u/<username> with the one profile page, as the Worker does in
 * production (worker/index.ts). Runs before Astro's own routing.
 * @returns {import('vite').Plugin}
 */
function profilePages() {
  return {
    name: 'globechan-profile-pages',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use((req, _res, next) => {
        if (req.url && /^\/u\/[^/?]+\/?(\?|$)/.test(req.url)) req.url = '/u/';
        next();
      });
    },
  };
}

export default defineConfig({
  site,
  output: 'static',
  trailingSlash: 'ignore',
  // Profiles, the friends page and the admin dashboard are per player, and explore is a prototype: not in the sitemap.
  integrations: [
    sitemap({ filter: (page) => !/\/(u|friends|admin|settings|explore(\/[^/]+)?)\/$/.test(new URL(page).pathname) }),
    modelPreview(),
  ],
  vite: {
    build: { chunkSizeWarningLimit: 800 },
    // `bun run dev` serves pages; the API comes from the Worker (`bun run dev:api`).
    server: { proxy: { '/api': 'http://127.0.0.1:8787' } },
    plugins: [profilePages()],
  },
});
