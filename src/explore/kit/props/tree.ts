import type { Model } from '../builder';
import { DEEP, FRESH, GREEN, puffs, type Puff, type Tone } from '../parts/nature';

const BARK = '#b98d6c';
const BARK_FOOT = '#8f6a55';

interface Look {
  tone: Tone;
  crown: Puff[];
  /** Small paler puffs on the sunny side, or blossom. */
  light?: { tone: Tone; at: Puff[] };
  /** Fruit hanging from the crown: [x, y, z]. */
  fruit?: { color: string; at: [number, number, number][] };
  lean?: number;
}

const tree = ({ tone, crown, light, fruit, lean = 0.12 }: Look): Model => ({
  draw: (b) => {
    b.tube([[0, -0.05, 0], [lean * 0.3, 0.55, 0], [-lean, 1.15, 0.04], [0, 2, 0]], [0.38, 0.22, 0.18, 0.12], BARK, {}, 6, 1, BARK_FOOT);
    b.tube([[-lean * 0.7, 1, 0], [0.4, 1.45, 0.1], [0.66, 2, 0.16]], [0.12, 0.1, 0.06], BARK, {}, 4, 1);
    puffs(b, tone, crown);
    if (light) puffs(b, light.tone, light.at, 0.8);
    for (const at of fruit?.at ?? []) b.blob(0.15, fruit!.color, { at, scale: [0.9, 1.15, 0.9] }, { lump: 0, detail: 0, foot: '#ee9150' });
    b.sway(0.007);
  },
  solid: { r: 0.45 },
});

export default {
  tree: tree({
    tone: FRESH,
    crown: [[0, 2.4, 0, 1.18, 2], [0.86, 2.1, 0.3, 0.72], [-0.84, 2.25, -0.15, 0.74], [-0.1, 3.2, 0.1, 0.78]],
  }),
  // Taller, a little darker: woods.
  'tree-deep': tree({
    tone: DEEP,
    crown: [[0, 2.15, 0, 1.14, 2], [-0.6, 2.05, 0.45, 0.68], [0.1, 3.1, 0, 0.88], [-0.05, 3.95, 0.05, 0.56]],
    lean: 0.06,
  }),
  // Jacarandas line Indian streets in spring, and flame trees in summer.
  'tree-lilac': tree({
    tone: ['#d9cbf7', '#a893e2'],
    crown: [[0, 2.6, 0, 1.02, 2], [0.98, 2.35, 0.25, 0.74], [-0.95, 2.4, -0.1, 0.76], [0.3, 3.2, 0.1, 0.7]],
    lean: 0.22,
  }),
  'tree-flame': tree({
    tone: ['#ffb27a', '#ee7f66'],
    crown: [[0, 2.75, 0, 1.05, 2], [1.12, 2.55, 0.2, 0.7], [-1.12, 2.6, 0.1, 0.72], [0.1, 2.5, 0.95, 0.62], [-0.1, 2.5, -0.95, 0.66]],
    light: { tone: GREEN, at: [[0.5, 2.15, -0.35, 0.62], [-0.55, 2.15, 0.3, 0.6]] },
    lean: 0.2,
  }),
  'tree-fruit': tree({
    tone: GREEN,
    crown: [[0, 2.35, 0, 1.2, 2], [0.8, 2.2, 0.35, 0.72], [-0.82, 2.2, 0.25, 0.74], [0, 3.1, -0.1, 0.78]],
    fruit: { color: '#ffc45e', at: [[0.35, 1.62, 1.08], [-0.5, 1.75, 1.05], [1.22, 1.6, 0.62], [-1.25, 1.7, 0.66], [0.8, 1.5, -0.6], [-0.4, 1.5, -0.85], [0.02, 2.35, 1.3]] },
  }),
};
