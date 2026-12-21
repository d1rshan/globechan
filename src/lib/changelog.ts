/**
 * The changelog: GitHub releases, fetched at build time (src/pages/changelog.astro).
 * Release notes are GitHub's generated ones, grouped by PR label (.github/release.yml).
 */

export const REPO = 'd1rshan/globechan';

export interface ChangeItem {
  title: string;
  pr?: number;
  url?: string;
}
export interface ChangeSection {
  title: string;
  items: ChangeItem[];
}
export interface Release {
  tag: string;
  date: string; // ISO
  url: string;
  sections: ChangeSection[];
}

// GitHub's generated lines: "* <PR title> by @<user> in https://github.com/<repo>/pull/<n>".
const ITEM = /^(.*?)(?: by @[\w.-]+(?:\[bot\])?)? in (https:\/\/github\.com\/[^\s]+\/pull\/(\d+))\s*$/;
// Not changes: the contributors list GitHub adds for first-time authors.
const SKIP_SECTIONS = new Set(['New Contributors']);

/** Release notes markdown → sections of changes. Bullets before any `###` heading go under "Changes". */
export function parseNotes(body: string): ChangeSection[] {
  const sections: ChangeSection[] = [];
  let current: ChangeSection | null = null;
  let skipping = false;
  for (const raw of body.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = /^(#{2,3})\s+(.+)$/.exec(line);
    if (heading) {
      const title = heading[2].trim();
      skipping = SKIP_SECTIONS.has(title);
      // "## What's Changed" only wraps the "###" sections.
      current = skipping || heading[1] === '##' ? null : { title, items: [] };
      if (current) sections.push(current);
      continue;
    }
    const bullet = /^[*-]\s+(.+)$/.exec(line);
    if (!bullet || skipping) continue;
    if (!current) {
      current = { title: 'Changes', items: [] };
      sections.push(current);
    }
    const m = ITEM.exec(bullet[1]);
    current.items.push(m ? { title: m[1].trim(), pr: Number(m[3]), url: m[2] } : { title: bullet[1].trim() });
  }
  return sections.filter((s) => s.items.length);
}

interface GhRelease {
  tag_name: string;
  html_url: string;
  published_at: string | null;
  body: string | null;
  draft: boolean;
  prerelease: boolean;
}

/** Published releases, newest first. */
export async function fetchReleases(token?: string): Promise<Release[]> {
  const headers: Record<string, string> = { Accept: 'application/vnd.github+json', 'User-Agent': 'globechan-build' };
  // A token lifts the 60-requests-an-hour limit GitHub puts on anonymous calls.
  if (token) headers.Authorization = `Bearer ${token}`;
  const all: GhRelease[] = [];
  for (let page = 1; ; page++) {
    const res = await fetch(`https://api.github.com/repos/${REPO}/releases?per_page=100&page=${page}`, { headers });
    if (!res.ok) throw new Error(`GitHub releases: HTTP ${res.status}`);
    const batch = (await res.json()) as GhRelease[];
    all.push(...batch);
    if (batch.length < 100) break;
  }
  return all
    .filter((r) => !r.draft && !r.prerelease && r.published_at)
    .map((r) => ({ tag: r.tag_name, date: r.published_at!, url: r.html_url, sections: parseNotes(r.body ?? '') }))
    .sort((a, b) => b.date.localeCompare(a.date));
}

let cached: Promise<Release[]> | null = null;

/**
 * This build's releases, fetched once and shared by every page that needs them (the
 * changelog page, the what's-new dialog in the layout). The workflows pass GITHUB_TOKEN,
 * and there a failed fetch fails the build rather than shipping an empty changelog.
 * Without one (local builds, offline) it warns and there are none.
 */
export function buildReleases(token = process.env.GITHUB_TOKEN): Promise<Release[]> {
  cached ??= fetchReleases(token).catch((err: Error) => {
    if (token) throw err;
    console.warn(`changelog: no releases (${err.message})`);
    return [];
  });
  return cached;
}

export interface WhatsNew {
  tag: string;
  items: ChangeItem[];
}

/** The newest release with features, and its feature PR titles: what the what's-new dialog shows. */
export function whatsNew(releases: Release[]): WhatsNew | null {
  for (const r of releases) {
    const items = r.sections.find((s) => s.title === 'Features')?.items ?? [];
    if (items.length) return { tag: r.tag, items };
  }
  return null;
}
