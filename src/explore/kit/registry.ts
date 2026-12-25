/**
 * Finds models and rides by their files, so adding one means adding a file and nothing else: no
 * list to edit. A file's default export is the thing itself, named after the file, or a few
 * variants with their names: `export default { tree: …, 'tree-deep': … }`.
 */
import type { Model } from './builder';
import type { Mover } from './mover';

interface Kinds {
  model: Model;
  ride: Mover;
}

const isOne = (e: unknown): e is Model | Mover => typeof (e as Model | undefined)?.draw === 'function';

/** What a drawable is not, if it isn't of the right kind. A model among the rides would only fail once a world starts. */
function wrong(kind: keyof Kinds, one: Model | Mover): string {
  const { handling, parts } = one as Partial<Mover>;
  if (kind === 'model') return handling || parts ? 'is a ride, not a model: it goes in rides/ (kit/movers/ in the kit)' : '';
  return handling && Array.isArray(parts) ? '' : 'is not a ride: a ride has handling and parts. A model goes in models/ (kit/props/ in the kit)';
}

/**
 * Everything of one kind in a folder, by name, from its import.meta.glob (eager, default exports).
 * `folder` is where the paths start, for the errors.
 */
export function collect<K extends keyof Kinds>(kind: K, files: Record<string, unknown>, folder = '.'): Record<string, Kinds[K]> {
  const all: Record<string, Kinds[K]> = {};
  const from = new Map<string, string>();
  for (const [key, entry] of Object.entries(files)) {
    const path = key.replace(/^\./, folder);
    const file = key.replace(/^.*\/|\.ts$/g, '');
    const found: [string, unknown][] = isOne(entry) ? [[file, entry]] : Object.entries(entry ?? {});
    if (!found.length) throw new Error(`${path}: export a model or a ride by default, or several by name`);
    for (const [name, one] of found) {
      if (!isOne(one)) throw new Error(`${path}: export a model or a ride by default, or several by name`);
      const problem = wrong(kind, one);
      if (problem) throw new Error(`${path}: "${name}" ${problem}`);
      if (from.has(name)) throw new Error(`Two files draw "${name}": ${from.get(name)} and ${path}`);
      from.set(name, path);
      all[name] = one as Kinds[K];
    }
  }
  return all;
}
