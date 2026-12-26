import { describe, expect, it } from 'vitest';
import { parseNotes } from '../src/lib/changelog';

describe('parseNotes', () => {
  it('reads labelled sections and keeps each pull request author', () => {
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
        items: [{ title: 'profiles and friends', author: 'd1rshan', pr: 11, url: 'https://github.com/d1rshan/globechan/pull/11' }],
      },
      {
        title: 'Nerd stuff',
        items: [{ title: 'chore: bump the npm group', author: 'dependabot[bot]', pr: 20, url: 'https://github.com/d1rshan/globechan/pull/20' }],
      },
    ]);
  });

  it('puts unsectioned bullets under Changes and keeps plain bullets', () => {
    const body = "## What's Changed\r\n* rename to globechan in https://github.com/d1rshan/globechan/pull/2\r\n- a hand-written note";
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
