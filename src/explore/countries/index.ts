/**
 * Every country with a world. Each is a folder here, named after its slug: world.ts (the data)
 * and, if it draws things of its own, own.ts (which finds them in models/ and rides/). Adding the
 * folder is all it takes: the list, the page and the tests pick it up.
 */
import type { CountryModels } from '../engine/layout';
import type { CountryWorld } from '../types';

const load = {
  worlds: import.meta.glob<CountryWorld>('./*/world.ts', { import: 'default' }),
  // Through own.ts, not the model files themselves, so a country's models arrive as one download.
  own: import.meta.glob<CountryModels>('./*/own.ts', { import: 'default' }),
};

async function worldIn(folder: string): Promise<CountryWorld> {
  const world = await load.worlds[`./${folder}/world.ts`]?.();
  if (!world) throw new Error(`countries/${folder}/ has no world.ts with a default export (a country's folder is named after its slug)`);
  if (world.slug !== folder) throw new Error(`countries/${folder}/world.ts has the slug "${world.slug}": name the folder after the slug`);
  return world;
}

async function ownOf(slug: string): Promise<CountryModels> {
  try {
    return (await load.own[`./${slug}/own.ts`]?.()) ?? {};
  } catch (err) {
    // own.ts is the same everywhere, so its errors don't know which country they're in.
    throw new Error(`countries/${slug}: ${err instanceof Error ? err.message : err}`, { cause: err });
  }
}

/** One country's world and models, fetched only when it's opened. */
export async function loadCountry(slug: string): Promise<{ world: CountryWorld; own: CountryModels }> {
  const [world, own] = await Promise.all([worldIn(slug), ownOf(slug)]);
  return { world, own };
}

/** Every world's data, for building the pages (and tests). */
export async function allWorlds(): Promise<CountryWorld[]> {
  return Promise.all(Object.keys(load.worlds).map((path) => worldIn(path.split('/')[1])));
}
