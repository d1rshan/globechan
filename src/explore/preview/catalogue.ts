/** Every model and mover there is, and where each comes from: what the previewer can show. */
import { getCountry } from '../../lib/countries';
import { allWorlds, loadCountry } from '../countries';
import { join } from '../engine/layout';
import type { Model } from '../kit/builder';
import { RIDES, TRAVELLER, type Mover } from '../kit/movers';
import { C } from '../kit/palette';
import { PROPS } from '../kit/props';
import type { CountryWorld } from '../types';

export type Item = {
  name: string;
  /** The country it belongs to; null for the kit's. */
  country: string | null;
  /** Where it's from, to read: "Kit", "India". */
  from: string;
  /** The land it's shown on. */
  ground: string;
  /** Why no world can use it: the kit has something by the same name. */
  clash?: string;
} & ({ model: Model } | { mover: Mover });

export interface Catalogue {
  items: Item[];
  /** Every country's land, by slug: also of those that draw nothing of their own. */
  grounds: Map<string, string>;
  /** Countries whose own files don't load, by slug, and why; under `countries` if no world.ts does. */
  broken: Map<string, string>;
}

export interface Query {
  model: string;
  country?: string | null;
  /** A ride and a model may share a name: this asks for the ride. */
  ride?: boolean;
}

const messageOf = (err: unknown) => (err instanceof Error ? err.message : String(err));

/** What a world would say about this name, if the kit has it too. */
function clashOf<T>(slug: string, kit: Record<string, T>, name: string, one: T): string | undefined {
  try {
    join(slug, kit, { [name]: one });
  } catch (err) {
    return messageOf(err);
  }
}

export async function catalogue(load = { allWorlds, loadCountry }): Promise<Catalogue> {
  const kit = { country: null, from: 'Kit', ground: C.mint };
  const items: Item[] = [
    ...Object.entries(PROPS).map(([name, model]) => ({ ...kit, name, model })),
    ...Object.entries({ traveller: TRAVELLER, ...RIDES }).map(([name, mover]) => ({ ...kit, name, mover })),
  ];
  const broken = new Map<string, string>();
  const worlds = await load.allWorlds().catch((err): CountryWorld[] => {
    broken.set('countries', messageOf(err));
    return [];
  });
  const own = await Promise.all(
    worlds.map(async (w): Promise<Item[]> => {
      try {
        const { models = {}, rides = {} } = (await load.loadCountry(w.slug)).own;
        const at = { country: w.slug, from: getCountry(w.id).name, ground: w.ground.base };
        return [
          ...Object.entries(models).map(([name, model]) => ({ ...at, name, model, clash: clashOf(w.slug, PROPS, name, model) })),
          ...Object.entries(rides).map(([name, mover]) => ({ ...at, name, mover, clash: clashOf(w.slug, RIDES, name, mover) })),
        ];
      } catch (err) {
        broken.set(w.slug, messageOf(err));
        return [];
      }
    })
  );
  return { items: [...items, ...own.flat()], grounds: new Map(worlds.map((w) => [w.slug, w.ground.base])), broken };
}

/**
 * The item asked for, or a message saying why not: never a guess between two that share a name,
 * or the wrong one gets judged. With a country: its own, or the kit's on its land.
 */
export function find({ items, grounds, broken }: Catalogue, { model, country, ride }: Query): Item | string {
  const why = country && (broken.get(country) ?? broken.get('countries'));
  if (why) return why;
  if (country && !grounds.has(country)) return `No country called “${country}”. There are: ${[...grounds.keys()].join(', ') || 'none'}.`;
  const named = items.filter((i) => i.name === model && (!country || !i.country || i.country === country) && (!ride || 'mover' in i));
  const clash = named.find((i) => i.clash);
  if (clash) return clash.clash!;
  const own = [...new Set(named.flatMap((i) => i.country ?? []))];
  if (own.length > 1) return `More than one country has a “${model}”: add &country= and one of ${own.join(', ')}.`;
  const item = named[0];
  if (!item) return `No ${ride ? 'ride' : 'model or ride'} called “${model}”${country ? ` in ${country} or the kit` : ''}. Pick one of these:`;
  return country && !item.country ? { ...item, ground: grounds.get(country)! } : item;
}

export const urlOf = (item: Item) =>
  `/explore/preview/?model=${item.name}${item.country ? `&country=${item.country}` : ''}${'mover' in item ? '&ride=1' : ''}`;
