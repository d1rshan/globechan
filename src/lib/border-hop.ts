import borders from '../data/borders.json';

/** Shared land-border arcs in the committed Natural Earth topology. */
export const BORDER_GRAPH: Readonly<Record<string, readonly string[]>> = borders;

/** Reuse one search for every destination reachable from this start. */
export function shortestRoutesFrom(start: string, graph = BORDER_GRAPH): (destination: string) => string[] | null {
  if (!Object.hasOwn(graph, start)) return () => null;
  const previous = new Map<string, string | null>([[start, null]]);
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    const current = queue[i];
    for (const next of graph[current] ?? []) {
      if (!previous.has(next)) {
        previous.set(next, current);
        queue.push(next);
      }
    }
  }

  return destination => {
    if (!previous.has(destination) || !Object.hasOwn(graph, destination)) return null;
    const route: string[] = [];
    for (let step: string | null = destination; step !== null; step = previous.get(step) ?? null) route.push(step);
    return route.reverse();
  };
}

export type Difficulty = 'easy' | 'medium' | 'hard';
export function difficulty(crossings: number): Difficulty | null {
  if (crossings >= 2 && crossings <= 3) return 'easy';
  if (crossings >= 4 && crossings <= 5) return 'medium';
  if (crossings >= 6) return 'hard';
  return null;
}
