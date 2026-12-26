import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

type Point = [number, number, number];
const bronze = '#a66138';
const crust = '#e7a34f';
const mozzarella = '#fff0c7';
const tomato = '#ba4434';

function point(r: number, y: number, angle: number): Point {
  return [Math.sin(angle) * r, y, Math.cos(angle) * r];
}

function pie(b: Builder, begin: number, end: number, steps: number) {
  const turns = Array.from({ length: steps + 1 }, (_, i) => begin + (end - begin) * i / steps);
  const plan = (r: number): [number, number][] => [[0, 0], ...turns.map((a): [number, number] => [Math.sin(a) * r, Math.cos(a) * r])];
  b.prism(plan(2.045), 0.23, '#c98748', { at: [0, 0.19, 0] });
  b.prism(plan(2.039), 0.32, mozzarella, { at: [0, 0.405, 0] });
  b.prism(plan(2.026), 0.128, tomato, { at: [0, 0.71, 0] });

  // Deep dish has a high bread wall around the filling, with a thin, fluted top.
  const edge = (r: number, y: number, a: number, wave: number) =>
    point(r + 0.026 * Math.sin(a * 21 + 0.4), y + wave * (0.035 * Math.sin(a * 19) + 0.022 * Math.cos(a * 8)), a);
  const wall = [[2.008, 0.19, 0], [2.113, 0.25, 0], [2.14, 0.45, 0], [2.168, 0.76, 0.35],
    [2.153, 0.977, 1], [2.109, 1.062, 1], [2.056, 1.061, 1], [2.015, 1.008, 1], [1.997, 0.822, 0.4]] as const;
  b.loft(wall.map(([r, y, wave]) => turns.map((a) => edge(r, y, a, wave))), crust, {}, bronze);
  for (const a of [begin, end]) {
    b.loft(wall.map(([r, y, wave]) => [edge(r, y, a, wave), edge(1.998, y, a, 0.4)]), '#db9a54', {}, undefined, true);

    // White cheese forms one thick layer right below the red sauce and droops over the cut edge.
    b.tube([point(0.05, 0.61, a), point(0.51, 0.565, a), point(0.88, 0.58, a),
      point(1.31, 0.56, a), point(1.61, 0.59, a), point(2.0, 0.604, a)],
    [0.041, 0.089, 0.07, 0.09, 0.081, 0.045], '#fff6da', {}, 7, 2);
    for (const [r, drift, low] of [[0.56, 0.01, 0.46], [0.91, -0.04, 0.4], [1.34, 0.07, 0.32], [1.75, -0.04, 0.44]] as const) {
      b.tube([point(r, 0.655, a), point(r + drift * 0.6, 0.513, a), point(r + drift, low, a)],
        [0.045, 0.046, 0.013], '#fff2cc', {}, 6, 2);
    }
  }

  // Tomato pulp lies in scraped, overlapping clumps, with a few browned spots on the rim.
  const count = Math.round(5.4 * (end - begin));
  for (let i = 0; i < count; i++) {
    const a = begin + (end - begin) * (i + 0.51) / count;
    const r = 0.39 + (i * 9 % 19) * 0.071;
    const size = 0.18 + (i % 5) * 0.032;
    b.blob(size, ['#c74f3a', '#cf5b40', '#b64133'][i % 3], {
      at: point(r, 0.827, a), rot: [0, a * 0.77, 0], scale: [1.32, 0.31, 0.85],
    }, { seed: i + 2, lump: 0.11, detail: i % 2 });
    if (i % 3 === 1) {
      b.blob(0.096, '#cb8245', { at: edge(2.166, 0.886, a, 0.8), rot: [0, a, 0.53], scale: [1.21, 0.43, 0.05] }, { detail: 0, seed: i });
    }
  }
}

export default {
  draw: (b) => {
    // The cast pan is displayed nose-down on a low, braced wooden serving stand.
    b.lathe([[0, 0], [1.48, 0], [1.61, 0.08], [1.54, 0.19], [0.91, 0.25],
      [0.62, 0.4], [0.64, 0.48], [2.4, 0.48], [2.53, 0.54], [2.53, 0.61], [2.42, 0.67], [0, 0.67]],
    '#c79169', {}, 32, '#96745f');
    for (const x of [-1.17, 1.17]) {
      b.box(0.35, 0.94, 0.39, '#889b91', { at: [x, 0.65, -0.72], rot: [0.16, 0, 0] }, 0.07);
    }

    b.group({ at: [0, 1.29, -0.04], rot: [0.35, 0, 0] }, () => {
      b.lathe([[0, 0], [2.084, 0], [2.213, 0.042], [2.29, 0.28], [2.332, 0.35],
        [2.314, 0.386], [2.225, 0.388], [2.175, 0.337], [2.095, 0.186], [0, 0.186]],
      '#454651', {}, 39, '#353641');
      b.lathe([[2.326, 0.345], [2.337, 0.36], [2.317, 0.389], [2.265, 0.39]], '#68636a', {}, 39);
      for (const s of [-1, 1]) {
        b.box(0.34, 0.1, 0.36, '#565763', { at: [s * 2.27, 0.267, -0.19] }, 0.04);
      }
      pie(b, 1.69, Math.PI * 2 + 0.15, 44);

      // Lift a real wedge along the cut, with the cheese side facing the player's approach.
      b.group({ at: [0.46, 0.235, 0.39], rot: [0.12, 1.11, 0], scale: 0.85 }, () => {
        pie(b, -0.415, 0.415, 14);
        b.prism([[0, 0.06], [0.66, 1.77], [0.57, 1.94], [-0.58, 1.94], [-0.67, 1.76]],
          0.065, C.rock, { at: [0, 0.13, 0] });
        b.tube([[0, 0.16, 1.81], [0.02, 0.145, 2.06], [0.06, 0.08, 2.23]], [0.053, 0.072, 0.061],
          '#8f6856', {}, 7, 2);
      });
      b.box(0.72, 0.18, 0.44, '#5d5c67', { at: [1.34, 0.193, 0.78], rot: [0, 0.44, 0] }, 0.063);
    });
  },
  solid: { r: 2.48 },
} satisfies Model;
