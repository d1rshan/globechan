import { afterEach, describe, expect, it, vi } from 'vitest';
import world from '../src/explore/countries/china/world';
import { exhibitCard } from '../src/scripts/exhibit-card';
import { commonsLink, exhibitPhoto, photoReference } from '../src/scripts/exhibit-photo';

const jpg = 'https://upload.wikimedia.org/wikipedia/commons/thumb/a/ab/Example.jpg/960px-Example.jpg';
const filePage = 'https://commons.wikimedia.org/wiki/File:Example.jpg';
const lead = { query: { pages: [{ pageimage: 'Example.jpg' }] } };
const licensed = {
  thumburl: `${jpg}?utm_source=test`,
  thumbwidth: 960,
  thumbheight: 640,
  descriptionurl: filePage,
  mime: 'image/jpeg',
  extmetadata: {
    Artist: { value: 'Photographer' },
    Attribution: { value: 'Photographer (specified credit)' },
    LicenseShortName: { value: 'CC BY-SA 4.0' },
    LicenseUrl: { value: 'http://creativecommons.org/licenses/by-sa/4.0/' },
  },
};

const result = (data: unknown) => new Response(JSON.stringify(data));

function metadata(info: Partial<typeof licensed> = {}) {
  return result({ query: { pages: [{ imageinfo: [{ ...licensed, ...info }] }] } });
}

afterEach(() => vi.unstubAllGlobals());

describe('China exhibit imagery', () => {
  it('links every card to a subject-specific Commons file', () => {
    const links = world.exhibits.map((exhibit) => {
      const reference = photoReference(world.slug, exhibit.id);
      expect(reference?.alt.trim(), exhibit.id).toBeTruthy();
      expect(reference?.article.trim(), exhibit.id).toBeTruthy();
      if (!exhibit.photo) expect(exhibitCard(exhibit, false, world.slug)).toContain('See image on Wikimedia Commons');
      return commonsLink(reference!);
    });
    expect(new Set(links).size).toBe(world.exhibits.length);
    for (const link of links) expect(link).toMatch(/^https:\/\/commons\.wikimedia\.org\/wiki\/File:/);
  });

  it('requests anonymous file metadata with a shared cache and displays the requested credit', async () => {
    const request = vi.fn<typeof fetch>().mockResolvedValueOnce(metadata());
    vi.stubGlobal('fetch', request);
    const reference = photoReference('china', 'great-wall')!;
    const picture = exhibitPhoto(reference);
    expect(exhibitPhoto(reference)).toBe(picture);
    expect(await picture).toMatchObject({
      src: jpg,
      author: 'Photographer (specified credit)',
      width: 960,
      height: 640,
      source: filePage,
      licence: { name: 'CC BY-SA 4.0', url: 'https://creativecommons.org/licenses/by-sa/4.0/' },
    });
    const [url, options] = request.mock.calls[0];
    expect(String(url)).toContain('origin=*');
    expect(String(url)).toContain('iiurlwidth=960');
    expect((url as URL).hostname).toBe('commons.wikimedia.org');
    expect(options).toMatchObject({ credentials: 'omit', referrerPolicy: 'no-referrer' });
    expect(request).toHaveBeenCalledTimes(1);
  });

  it('uses the article only to find a file name, then checks the Commons file licence', async () => {
    const request = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(result({ query: { pages: [] } }))
      .mockResolvedValueOnce(result(lead))
      .mockResolvedValueOnce(metadata({
        extmetadata: {
          ...licensed.extmetadata,
          LicenseShortName: { value: 'CC BY-NC 4.0' },
          LicenseUrl: { value: 'https://creativecommons.org/licenses/by-nc/4.0/' },
        },
      }));
    vi.stubGlobal('fetch', request);
    expect(await exhibitPhoto(photoReference('china', 'forbidden-city')!)).toBeNull();
    const [, article, commons] = request.mock.calls.map(([url]) => url as URL);
    expect(article.hostname).toBe('en.wikipedia.org');
    expect(article.searchParams.get('prop')).toBe('pageimages');
    expect(commons.hostname).toBe('commons.wikimedia.org');
    expect(commons.searchParams.get('titles')).toBe('File:Example.jpg');
  });

  it('refuses thumbnails outside Wikimedia and allows retry after a network error', async () => {
    const request = vi.fn<typeof fetch>()
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce(metadata({ thumburl: jpg.replace('upload.wikimedia.org', 'upload.wikimedia.org.example.com') }))
      .mockResolvedValueOnce(result({ query: { pages: [] } }));
    vi.stubGlobal('fetch', request);
    const reference = photoReference('china', 'dragon-boat')!;
    expect(await exhibitPhoto(reference)).toBeNull();
    expect(await exhibitPhoto(reference)).toBeNull();
    expect(request).toHaveBeenCalledTimes(3);
  });
});
