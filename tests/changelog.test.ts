import { describe, expect, it } from 'vitest';
import { parseNotes, whatsNew, type Release } from '../src/lib/changelog';
import { shouldShow } from '../src/scripts/whats-new';

describe('parseNotes', () => {
  it('reads labelled sections, dropping the author', () => {
    const body = [
      "## What's Changed",
      '### Features',
      '* profiles and friends by @d1rshan in https://github.com/d1rshan/globechan/pull/11',
      '### Nerd stuff',
      '* chore: bump the npm group by @dependabot[bot] in https://github.com/d1rshan/globechan/pull/20',
      '',
      '## New Contributors',
      '* @someone made their first contribution in https://github.com/d1rshan/globechan/pull/21',
      '',
      '**Full Changelog**: https://github.com/d1rshan/globechan/compare/v0.1.0...v0.2.0',
    ].join('\n');
    expect(parseNotes(body)).toEqual([
      {
        title: 'Features',
        items: [{ title: 'profiles and friends', pr: 11, url: 'https://github.com/d1rshan/globechan/pull/11' }],
      },
      {
        title: 'Nerd stuff',
        items: [{ title: 'chore: bump the npm group', pr: 20, url: 'https://github.com/d1rshan/globechan/pull/20' }],
      },
    ]);
  });

  it('puts unsectioned bullets under Changes and keeps plain bullets', () => {
    const body = "## What's Changed\r\n* rename to globechan by @d1rshan in https://github.com/d1rshan/globechan/pull/2\r\n- a hand-written note";
    expect(parseNotes(body)).toEqual([
      {
        title: 'Changes',
        items: [
          { title: 'rename to globechan', pr: 2, url: 'https://github.com/d1rshan/globechan/pull/2' },
          { title: 'a hand-written note' },
        ],
      },
    ]);
  });

  it('skips the New Contributors section and empty sections', () => {
    expect(parseNotes('### Fixes\n### New Contributors\n* @a made their first contribution in https://github.com/x/y/pull/1')).toEqual([]);
  });
});

describe("what's new", () => {
  const release = (tag: string, sections: Release['sections']): Release => ({ tag, date: '2026-12-01T00:00:00Z', url: '', sections });
  const feat = (title: string) => ({ title: 'Features', items: [{ title }] });
  const fix = { title: 'Fixes', items: [{ title: 'a fix' }] };

  it('picks the newest release with features, skipping fix-only ones', () => {
    const releases = [release('v1.4.1', [fix]), release('v1.4.0', [feat('og cards'), fix]), release('v1.3.0', [feat('older')])];
    expect(whatsNew(releases)).toEqual({ tag: 'v1.4.0', items: [{ title: 'og cards' }] });
  });

  it('is null with no feature releases', () => {
    expect(whatsNew([release('v0.1.1', [fix])])).toBeNull();
    expect(whatsNew([])).toBeNull();
  });

  it('shows once per tag', () => {
    expect(shouldShow(null, 'v1.4.0')).toBe(true);
    expect(shouldShow('v1.3.0', 'v1.4.0')).toBe(true);
    expect(shouldShow('v1.4.0', 'v1.4.0')).toBe(false);
  });
});
