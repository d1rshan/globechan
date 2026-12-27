import type { Builder, Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const ceramic = '#fff6e8';
const glaze = '#43796b';
const stock = '#744732';
const rice = '#fff7e5';

function shrimp(b: Builder, x: number, z: number, turn: number, size: number) {
  b.group({ at: [x, 0.739, z], rot: [0, turn, 0], scale: size }, () => {
    b.tube([[-0.236, 0.02, -0.105], [-0.18, 0.093, 0.11], [-0.008, 0.12, 0.183],
      [0.166, 0.06, 0.109], [0.208, -0.017, -0.021]], [0.093, 0.125, 0.128, 0.096, 0.036],
    '#ecaa87', {}, 8, 2, '#b86a4f');
    b.tube([[-0.158, 0.12, 0.174], [-0.077, 0.185, 0.194], [0.005, 0.182, 0.234]], [0.021, 0.03, 0.017],
      '#f7ba95', {}, 5, 2);
    b.blob(0.081, '#cb7c5b', { at: [0.215, 0.004, -0.04], scale: [0.99, 0.42, 0.58], rot: [0, 0.32, 0] },
      { detail: 0, seed: x });
  });
}

function roux(b: Builder) {
  b.mound(1.62, (x, z) => {
    const edge = Math.hypot(x, z) / 1.62;
    return 0.747 + 0.008 * Math.sin(4.2 * x - 3.1 * z) + 0.009 * Math.cos(3.1 * x + 4.5 * z) - 0.033 * edge ** 8;
  }, stock, {}, { rings: 7, around: 42, foot: '#9d653f' });

  // Ribbons of darker roux and submerged onion, celery and seafood give the stock its body.
  for (const [x, z, turn, size] of [[-0.86, 0.36, 0.4, 0.25], [0.67, 0.99, 1.22, 0.25],
    [-0.18, 1.31, 2.28, 0.15], [0.85, -0.24, 1.9, 0.25], [-0.74, -0.71, 0.48, 0.27],
    [0.21, -1.33, 2.74, 0.13]] as const) {
    b.blob(size, '#91603d', { at: [x, 0.749, z], rot: [0, turn, 0], scale: [1.37, 0.12, 0.71] },
      { detail: 1, seed: x, lump: 0.16 });
  }

  shrimp(b, -0.98, 0.2, -0.32, 1.1);
  shrimp(b, 0.75, 0.68, 2.23, 1.16);
  shrimp(b, 0.83, -0.67, 1.42, 1.01);

  const ingredients = ['#cc9a66', '#8c814d', '#ab7850', '#a68f57', '#925b3f'] as const;
  for (let i = 0; i < 28; i++) {
    const a = i * 2.39996;
    const r = 0.71 + (i * 11 % 23) * 0.035;
    const x = Math.sin(a) * r;
    const z = Math.cos(a) * r;
    const chunk = 0.063 + (i % 4) * 0.024;
    b.blob(chunk, ingredients[i % ingredients.length], { at: [x, 0.745, z], rot: [0, a, 0], scale: [1.24, 0.75, 0.73] },
      { seed: i, detail: 0, lump: 0.14 });
    if (i % 7 === 2) b.tube([[x - 0.12, 0.75, z + 0.06], [x - 0.02, 0.775, z], [x + 0.09, 0.746, z - 0.025]],
      [0.014, 0.021, 0.012], '#ba9466', {}, 5, 2);
  }
}

function dressedRice(b: Builder) {
  const scoop = (x: number, z: number) => {
    const r = Math.min(1, Math.hypot(x, z) / 0.63);
    return 0.735 + 0.405 * (1 - r * r) ** 1.31 + 0.019 * Math.sin(8 * x - 3 * z) * Math.sin(Math.PI * r);
  };
  b.group({ at: [-0.12, 0, -0.29], scale: [1.05, 1, 0.93] }, () => {
    b.mound(0.635, scoop, rice, {}, { rings: 6, around: 23, foot: '#e7d6bb' });
    for (let i = 0; i < 48; i++) {
      const turn = i * 2.39996;
      const r = 0.636 * Math.sqrt((i + 0.3) / 48);
      const x = Math.sin(turn) * r;
      const z = Math.cos(turn) * r;
      b.ball(0.075 + Math.sin(i * 3.4) * 0.012, i % 4 === 0 ? '#fffcee' : rice, {
        at: [x, scoop(x, z) - 0.007, z], rot: [Math.sin(i) * 0.47, turn, 0], scale: [0.53, 0.41, 1.2],
      }, 5);
    }
    for (const [x, z, turn] of [[-0.146, -0.03, -0.76], [0.007, -0.058, 1.34], [0.062, 0.065, 0.28]] as const) {
      const y = scoop(x, z) + 0.03;
      b.tube([[x + 0.16, y - 0.065, z + 0.23], [x + 0.08, y - 0.024, z + 0.14], [x, y, z]],
        [0.014, 0.015, 0.013], '#5f8450', {}, 5, 2);
      for (const [s, length] of [[-0.76, 0.15], [0, 0.18], [0.76, 0.14]] as const) {
        b.leaf(length, 0.11, s === 0 ? '#5a905b' : '#729c5d', { at: [x, y, z] },
          { turn: turn + s, lift: 0.29, droop: 0.23, steps: 3, wide: 0.64 });
      }
    }
  });
}

function bowl(b: Builder) {
  b.lathe([[0, 0], [0.98, 0], [1.09, 0.06], [1.06, 0.16], [1.37, 0.23], [1.57, 0.38],
    [1.7, 0.59], [1.87, 0.696], [2.036, 0.748], [2.066, 0.787], [2.028, 0.829],
    [1.91, 0.821], [1.73, 0.788], [1.63, 0.744], [1.52, 0.536], [1.37, 0.42], [0, 0.4]],
  ceramic, {}, 42, '#d2dacf');
  // Double painted green line follows the lip of the ivory café soup plate.
  for (const [a, y, w] of [[2.012, 0.831, 0.044], [1.912, 0.825, 0.025], [1.672, 0.763, 0.02]] as const) {
    b.lathe([[a + 0.012, y - 0.003], [a, y + 0.004], [a - w, y - 0.001]], glaze, {}, 42);
  }
  roux(b);
  dressedRice(b);
}

export default {
  draw: (b) => {
    b.lathe([[0, 0], [1.14, 0], [1.22, 0.065], [1.17, 0.14], [0.65, 0.22],
      [0.43, 0.35], [0.43, 0.55], [0.56, 0.67], [0.93, 0.74], [0, 0.74]], '#729b91', {}, 24, '#55796f');
    b.box(5.0, 0.18, 4.72, '#cda37f', { at: [0, 0.71, 0] }, 0.087);
    b.box(4.91, 0.079, 4.63, '#ead0ad', { at: [0, 0.873, 0] }, 0.037);
    b.lathe([[0, 0], [0.96, 0], [1.04, 0.055], [1.017, 0.183], [0, 0.183]], '#ba9576',
      { at: [-0.13, 0.93, 0] }, 24);
    b.group({ at: [-0.13, 1.063, -0.12], rot: [0.26, 0, 0] }, () => bowl(b));

    b.group({ at: [1.92, 0.949, 1.32], rot: [0, -0.22, 0] }, () => {
      b.box(0.62, 0.07, 1.16, '#c4d6cc', {}, 0.023);
      b.box(0.562, 0.048, 1.08, '#dce7df', { at: [0, 0.045, -0.015] }, 0.018);
      b.box(0.035, 0.008, 0.95, '#89aca5', { at: [-0.167, 0.096, 0.007] }, 0);
      b.tube([[0, 0.128, -0.178], [0.025, 0.131, 0.11], [0.04, 0.126, 0.44]], [0.04, 0.041, 0.049], C.rockDeep, {}, 6);
      b.lathe([[0, 0], [0.105, 0], [0.162, 0.026], [0.172, 0.061], [0.148, 0.061], [0.104, 0.03], [0, 0.026]],
        '#c9d0db', { at: [0.004, 0.101, -0.32], scale: [0.79, 0.89, 1.22] }, 14, '#888a9c');
    });
  },
  solid: { w: 4.92, d: 4.65 },
} satisfies Model;
