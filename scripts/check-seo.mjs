// Check the static output that crawlers receive, including builds for a custom SITE_URL.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';

const site = new URL(process.env.SITE_URL || 'https://globechan.lol');
const absolute = (path) => new URL(path, site).href;
const read = (path) => readFileSync('dist/' + path, 'utf8');
const locations = (file) => [...read(file).matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);

assert.ok(read('robots.txt').includes('Sitemap: ' + absolute('/sitemap-index.xml')));
const sitemap = locations('sitemap-index.xml').flatMap((url) => {
  assert.equal(new URL(url).origin, site.origin);
  return locations(new URL(url).pathname);
});
const excluded = new Set(['/404.html', '/u/', '/friends/', '/settings/', '/admin/']);
// Explore, every country of it, stays out while it's a prototype.
const isExcluded = (path) => excluded.has(path) || path.startsWith('/explore/');
const pages = [];
const titles = new Set();
const descriptions = new Set();
for (const file of readdirSync('dist', { recursive: true }).filter((f) => f.endsWith('.html'))) {
  const path = '/' + file.replaceAll('\\', '/').replace(/index\.html$/, '');
  const html = read(file);
  const head = html.split('</head>')[0];
  const canonical = head.match(/<link rel="canonical" href="([^"]+)"/)?.[1];
  assert.equal(head.includes('name="robots" content="noindex"'), isExcluded(path), path);
  if (isExcluded(path)) {
    assert.equal(canonical, undefined, path);
    continue;
  }
  pages.push(absolute(path));
  assert.equal(canonical, absolute(path), path);
  assert.equal(html.match(/<h1[ >]/g)?.length, 1, path);
  const title = head.match(/<title>([^<]+)<\/title>/)?.[1];
  const description = head.match(/name="description" content="([^"]+)"/)?.[1];
  assert.ok(title && !titles.has(title), `Missing or duplicate title on ${path}`);
  assert.ok(description && !descriptions.has(description), `Missing or duplicate description on ${path}`);
  titles.add(title);
  descriptions.add(description);
  const image = new URL(head.match(/property="og:image" content="([^"]+)"/)?.[1]);
  assert.equal(image.origin, site.origin);
  assert.ok(existsSync('dist' + image.pathname), image.href);
  if (['/', '/learn/', '/daily/', '/name-it/', '/find-it/'].includes(path)) {
    const app = JSON.parse(head.match(/type="application\/ld\+json">([^<]+)/)?.[1]);
    assert.equal(app.url, canonical);
    assert.equal(app.image, image.href);
  }
}
assert.ok(pages.includes(absolute('/')));
assert.deepEqual(sitemap.sort(), pages.sort());
console.log(`Verified search metadata and sitemap for ${pages.length} public pages.`);
