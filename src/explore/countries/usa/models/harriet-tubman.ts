import type { Builder } from '../../../kit/builder';
import { statue } from '../../../kit/parts/statue';

type Point = [number, number, number];
const bodice = '#57444b';
const collar = '#eee3d1';
const skin = '#a47760';
const folds = [0, 0.14, 0.37, 0.62, 0.83, 0.9, 0.955];
const skirtRadius = [0.99, 1.0, 0.9, 0.72, 0.536, 0.437, 0.385];

function skirt(b: Builder) {
  function at(turn: number, y: number, radius: number, out = 0): Point {
    const r = radius + out + (1 - y) * (0.027 * Math.cos(11 * turn + 0.9) + 0.012 * Math.sin(17 * turn));
    return [Math.sin(turn) * r, y, Math.cos(turn) * r * 0.91];
  }

  const turns = Array.from({ length: 43 }, (_, i) => i / 42 * Math.PI * 2);
  b.loft(folds.map((y, i) => turns.map((turn) => at(turn, y, skirtRadius[i]))), '#eddbbf', {}, '#c9ad98');

  // Square, faded checks on the skirt in the seated Powelson portrait, following the folds.
  for (const [row, n] of [25, 23, 20, 16, 13, 10].entries()) {
    const start = folds[row];
    const end = folds[row + 1];
    const low = start + (end - start) * 0.15;
    const high = start + (end - start) * 0.45;
    const lowR = skirtRadius[row] * 0.85 + skirtRadius[row + 1] * 0.15;
    const highR = skirtRadius[row] * 0.55 + skirtRadius[row + 1] * 0.45;
    for (let i = 0; i < n; i++) {
      const turn = (i + row * 0.1) / n * Math.PI * 2;
      const step = 0.027 + (i % 3) * 0.007;
      b.sheet([at(turn - step, low, lowR, 0.006), at(turn + step, low, lowR, 0.006),
        at(turn + step, high, highR, 0.006), at(turn - step, high, highR, 0.006)],
      i % 4 === 0 ? '#b69080' : '#c4a591', [Math.sin(turn), 0, Math.cos(turn)]);
    }
  }
  b.torus(0.388, 0.043, bodice, { at: [0, 0.947, 0], rot: [Math.PI / 2, 0, 0], scale: [1, 0.88, 1] });
}

function blouse(b: Builder) {
  // High white day collar and the lighter checked band over her shoulders.
  for (const s of [-1, 1]) {
    b.tube([[0, 1.47, 0.225], [s * 0.115, 1.43, 0.303], [s * 0.2, 1.35, 0.352]],
      [0.047, 0.059, 0.035], collar, {}, 6, 2);
    b.tube([[s * 0.14, 1.29, 0.407], [s * 0.29, 1.31, 0.363], [s * 0.429, 1.36, 0.251], [s * 0.449, 1.39, 0.075]],
      [0.026, 0.038, 0.053, 0.041], '#bda28d', {}, 7, 2);
    b.tube([[s * 0.32, 1.34, -0.2], [s * 0.21, 1.29, -0.34], [0, 1.28, -0.395]],
      [0.027, 0.027, 0.022], '#92776d', {}, 6, 2);
  }
  for (const [y, z] of [[1.31, 0.402], [1.23, 0.418], [1.15, 0.402], [1.07, 0.389], [0.992, 0.37]] as const) {
    b.ball(0.026, '#a48982', { at: [0, y, z], scale: [1, 1, 0.66] }, 5);
  }
}

/** The dress and middle part in her 1868–69 portrait, adapted to a standing commemorative figure. */
export default statue({
  skin,
  hair: { style: 'bun', color: '#4a3734' },
  dress: { kind: 'gown', color: bodice, under: collar },
  hands: { left: [0.53, 0.63, 0.525], right: [-0.27, 0.79, 0.52] },
  holds: (b) => {
    skirt(b);
    blouse(b);
  },
});
