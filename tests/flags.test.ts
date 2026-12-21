import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import sprite from '../src/data/flag-sprite.json';
import { COUNTRIES } from '../src/lib/countries';
import { flagCell, flagUrl } from '../src/lib/flags';

const pool = COUNTRIES.filter((c) => c.inPool);

describe('flags', () => {
  it('every pool country has an SVG and a sprite cell', () => {
    for (const c of pool) {
      expect(existsSync(`public${flagUrl(c.id)}`), c.id).toBe(true);
      expect(sprite.codes, c.id).toContain(c.iso2?.toLowerCase());
    }
    expect(sprite.codes.length).toBe(pool.length);
    expect(sprite.cols * sprite.rows).toBeGreaterThanOrEqual(pool.length);
  });

  it('the sprite sheets named in flag-sprite.json exist', () => {
    expect(existsSync(`public${sprite.colour}`)).toBe(true);
    expect(existsSync(`public${sprite.grey}`)).toBe(true);
  });

  it('places a cell by its row and column', () => {
    const first = sprite.codes[0];
    const id = pool.find((c) => c.iso2?.toLowerCase() === first)!.id;
    expect(flagCell(id)).toContain(`${sprite.colour}) 0% 0%/${sprite.cols * 100}% ${sprite.rows * 100}%`);
    const last = pool.find((c) => c.iso2?.toLowerCase() === sprite.codes[sprite.cols - 1])!.id;
    expect(flagCell(last, true)).toContain(`${sprite.grey}) 100% 0%`);
  });
});
