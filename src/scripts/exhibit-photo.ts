/** Load an exhibit photo on demand when there is no verified, pinned thumbnail in the world data. */
import type { Photo } from '../explore/types';

interface Reference {
  article: string;
  alt: string;
  file: string;
  width?: 500 | 960;
}

const china: Readonly<Record<string, Reference>> = {
  'great-wall': {
    article: 'Great Wall of China',
    file: 'Great Wall of China July 2006.JPG',
    alt: 'The Great Wall of China following a mountain ridge',
  },
  'forbidden-city': {
    article: 'Hall of Supreme Harmony',
    file: '2015-03-15 Hall of Supreme Harmony (Forbidden City).jpg',
    alt: 'The Hall of Supreme Harmony in the Forbidden City',
  },
  'peking-duck': {
    article: 'Peking duck',
    file: 'Sliced Peking Duck with traditional condiments.jpg',
    alt: 'Sliced Peking duck with its condiments',
  },
  'terracotta-army': {
    article: 'Terracotta Army',
    file: '51714-Terracota-Army.jpg',
    alt: 'The Terracotta Army at Xi’an',
  },
  'li-bai': {
    article: 'Li Bai',
    file: 'Liang Kai - Li Bai In Stroll.jpg',
    alt: 'Ink portrait of Li Bai walking, by the painter Liang Kai',
    width: 500,
  },
  'giant-panda': {
    article: 'Giant panda',
    file: 'Chengdu Sichuan China Panda-breeding-and-research-center-02.jpg',
    alt: 'A giant panda at the Chengdu Research Base in Sichuan',
  },
  'hot-pot': {
    article: 'Chongqing hot pot',
    file: 'Red House hot pot Chongqing.jpg',
    alt: 'Chongqing hot pot served at the table',
    width: 500,
  },
  'leshan-buddha': {
    article: 'Leshan Giant Buddha',
    file: 'Leshan Giant Buddha (1).jpg',
    alt: 'The seated Leshan Giant Buddha carved into a cliff',
  },
  'zhangjiajie-pillars': {
    article: 'Wulingyuan',
    file: '1 tianzishan wulingyuan zhangjiajie 2012.jpg',
    alt: 'Rock pillars and forest in the Wulingyuan landscape',
  },
  'dragon-boat': {
    article: 'Dragon boat',
    file: 'Dragon Boat Festival in Datang 002.jpg',
    alt: 'Teams paddling dragon boats during the Dragon Boat Festival in Datang',
  },
  'guilin-karst': {
    article: 'Li River',
    file: '1 li jiang guilin yangshuo 2011.jpg',
    alt: 'The Li River and the hills of the Guilin karst',
  },
  'longjing-tea': {
    article: 'Longjing tea',
    file: 'Longjing tea.jpg',
    alt: 'Longjing green tea',
  },
};

export function photoReference(country: string, id: string): Reference | undefined {
  return country === 'china' && Object.hasOwn(china, id) ? china[id] : undefined;
}

export function commonsLink(reference: Reference): string {
  return `https://commons.wikimedia.org/wiki/File:${encodeURIComponent(reference.file.replaceAll(' ', '_'))}`;
}

interface ImageInfo {
  thumburl?: string;
  thumbwidth?: number;
  thumbheight?: number;
  descriptionurl?: string;
  mime?: string;
  extmetadata?: Partial<Record<'Artist' | 'Attribution' | 'LicenseShortName' | 'LicenseUrl', { value: string }>>;
}
interface WikiResponse {
  error?: unknown;
  query?: { pages?: { pageimage?: string; imageinfo?: ImageInfo[] }[] };
}

async function wiki(host: 'en.wikipedia.org' | 'commons.wikimedia.org', params: Record<string, string>): Promise<WikiResponse> {
  const url = new URL(`https://${host}/w/api.php`);
  url.search = new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', origin: '*', ...params }).toString();
  const response = await fetch(url, { credentials: 'omit', referrerPolicy: 'no-referrer', signal: AbortSignal.timeout(6500) });
  if (!response.ok) throw new Error(`Wikimedia returned ${response.status}`);
  const metadata: WikiResponse = await response.json();
  if (metadata.error) throw new Error('Wikimedia did not return image metadata');
  return metadata;
}

function licenseOf(name: string, url: string, source: string): Photo['licence'] | null {
  if (name === 'Public domain') return { name, url: source };
  const uri = URL.parse(url.replace(/^http:/, 'https:'));
  if (uri?.origin !== 'https://creativecommons.org') return null;
  if (/^CC0(?: 1\.0)?$/.test(name) && /^\/publicdomain\/zero\/1\.0(?:\/|$)/.test(uri.pathname))
    return { name: 'CC0', url: uri.href };
  const [, kind, version] = name.match(/^CC (BY|BY-SA) (\d\.\d)(?: [A-Z]{2,})?$/) ?? [];
  if (!kind || !`${uri.pathname}/`.startsWith(`/licenses/${kind.toLowerCase()}/${version}/`)) return null;
  return { name, url: uri.href };
}

function credit(value = ''): string {
  if (!/[<&]/.test(value)) return value.trim();
  // API attribution may be HTML. A template keeps it inert while reading the display text.
  const template = document.createElement('template');
  template.innerHTML = value;
  return template.content.textContent?.replace(/\s+/g, ' ').trim() ?? '';
}

async function commonsPhoto(file: string, { alt, width = 960 }: Reference): Promise<Photo | null> {
  const res = await wiki('commons.wikimedia.org', {
    titles: `File:${file}`, prop: 'imageinfo',
    iiprop: 'url|size|mime|extmetadata', iiurlwidth: String(width),
    iiextmetadatafilter: 'Artist|Attribution|LicenseShortName|LicenseUrl',
  });
  const image = res.query?.pages?.[0]?.imageinfo?.[0];
  if (!image?.thumburl || !image.descriptionurl || !image.thumbheight || !image.mime) return null;
  const thumb = URL.parse(image.thumburl);
  const source = URL.parse(image.descriptionurl);
  if (!thumb || !['https://thumb.wikimedia.org', 'https://upload.wikimedia.org'].includes(thumb.origin) ||
      !thumb.pathname.startsWith('/wikipedia/commons/thumb/') || !thumb.pathname.includes(`/${width}px-`) ||
      image.thumbwidth !== width || !Number.isInteger(image.thumbheight) ||
      image.thumbheight < width / 2 || image.thumbheight > width * (width === 500 ? 2 : 1.5) ||
      source?.origin !== 'https://commons.wikimedia.org' || !source.pathname.startsWith('/wiki/File:') ||
      !['image/jpeg', 'image/png', 'image/webp'].includes(image.mime)) return null;

  const data = image.extmetadata;
  const licence = licenseOf(data?.LicenseShortName?.value ?? '', data?.LicenseUrl?.value ?? '', source.href);
  if (!licence) return null;
  const author = credit(data?.Attribution?.value) || credit(data?.Artist?.value);
  if (!author) return null;
  thumb.search = '';
  thumb.hash = '';
  return { src: thumb.href, source: source.href, width, height: image.thumbheight, alt, author, licence };
}

async function leadImage(reference: Reference): Promise<Photo | null> {
  const chosen = await commonsPhoto(reference.file, reference);
  if (chosen) return chosen;
  const article = await wiki('en.wikipedia.org', {
    titles: reference.article, redirects: '1', prop: 'pageimages', piprop: 'name', pilicense: 'free',
  });
  const file = article.query?.pages?.[0]?.pageimage;
  return file && file !== reference.file ? commonsPhoto(file, reference) : null;
}

const photos = new Map<Reference, Promise<Photo | null>>();

/** Share a request between the story and the things-to-find list. A network failure can retry. */
export function exhibitPhoto(reference: Reference): Promise<Photo | null> {
  const cached = photos.get(reference);
  if (cached) return cached;
  const pending = leadImage(reference).catch(() => {
    photos.delete(reference);
    return null;
  });
  photos.set(reference, pending);
  return pending;
}
