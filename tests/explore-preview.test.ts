import { describe, expect, it } from 'vitest';
import { Mesh, Vector3 } from 'three';
import { allWorlds, loadCountry } from '../src/explore/countries';
import { Builder, type Model } from '../src/explore/kit/builder';
import { PROPS } from '../src/explore/kit/props';
import { catalogue, find, urlOf } from '../src/explore/preview/catalogue';
import modelPreview from '../src/explore/preview/integration.mjs';
import { floats } from '../src/explore/preview/stage';

describe('the model previewer', async () => {
  const all = await catalogue();
  const { items } = all;
  const [india] = (await allWorlds()).filter((w) => w.slug === 'india');
  /** The catalogue if these were the countries, each with these models of its own. */
  const withOwn = (own: Record<string, () => Record<string, Model>>) =>
    catalogue({
      allWorlds: async () => Object.keys(own).map((slug) => ({ ...india, slug, ground: { ...india.ground, base: '#123456' } })),
      loadCountry: async (slug) => ({ world: india, own: { models: own[slug]() } }),
    });

  it('finds every model and ride by its link', () => {
    for (const item of items) {
      const q = new URL(urlOf(item), 'http://localhost').searchParams;
      expect(find(all, { model: q.get('model')!, country: q.get('country'), ride: q.get('ride') === '1' })).toBe(item);
    }
  });

  it('says so when there is no such model or country', () => {
    expect(find(all, { model: 'nope' })).toMatch(/No model or ride called “nope”/);
    expect(find(all, { model: 'tree', country: 'nowhere' })).toMatch(/No country called “nowhere”/);
  });

  it('never guesses between two of the same name', async () => {
    const tiger = { tiger: PROPS.rock };
    const c = await withOwn({ usa: () => ({ ...tiger, temple: PROPS.rock }), japan: () => ({ temple: PROPS.house }), peru: () => ({}) });
    for (const country of [null, 'usa']) expect(find(c, { model: 'tiger', country })).toMatch(/usa: the kit already has a "tiger"/);
    expect(find(c, { model: 'temple' })).toMatch(/one of usa, japan/);
    expect(find(c, { model: 'temple', country: 'japan' })).toMatchObject({ country: 'japan', model: PROPS.house });
    // The kit's, on the land of a country that draws nothing itself.
    expect(find(c, { model: 'tiger', country: 'peru' })).toMatchObject({ country: null, ground: '#123456' });
  });

  it('shows the rest when one country is broken', async () => {
    const c = await withOwn({
      usa: () => {
        throw new Error('oops');
      },
      japan: () => ({ temple: PROPS.house }),
    });
    expect(find(c, { model: 'tiger', country: 'usa' })).toBe('oops');
    expect(find(c, { model: 'temple' })).toMatchObject({ country: 'japan' });
    expect(find(c, { model: 'tiger' })).toMatchObject({ country: null });
  });

  it('puts boats on water, and dunes and rocks on land', async () => {
    const wet = (m: Model) => {
      const b = new Builder();
      m.draw(b);
      const pos = new Mesh(b.build()).geometry.getAttribute('position');
      return floats(Array.from({ length: pos.count }, (_, i) => new Vector3().fromBufferAttribute(pos, i)));
    };
    expect(wet((await loadCountry('india')).own.models!.houseboat)).toBe(true);
    for (const name of ['dune', 'rock', 'house', 'mountain']) expect(wet(PROPS[name]), name).toBe(false);
  });

  it('adds its page in dev only, and a guard to every build', () => {
    const setUp = (command: string) => {
      const routes: unknown[] = [];
      const plugins: { transform(code: string, id: string): void }[] = [];
      const hook = modelPreview().hooks['astro:config:setup'] as unknown as (o: object) => void;
      hook({
        command,
        injectRoute: (r: unknown) => routes.push(r),
        updateConfig: (c: { vite: { plugins: typeof plugins } }) => plugins.push(...c.vite.plugins),
      });
      return { routes, plugins };
    };
    expect(setUp('dev').routes).toHaveLength(1);
    const { routes, plugins } = setUp('build');
    expect(routes).toHaveLength(0);
    expect(() => plugins[0].transform('', '/x/src/explore/preview/stage.ts')).toThrow(/dev only/);
    expect(() => plugins[0].transform('', '/x/src/explore/engine/world.ts')).not.toThrow();
  });
});
