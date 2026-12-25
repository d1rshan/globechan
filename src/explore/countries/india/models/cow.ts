import type { Model } from '../../../kit/builder';
import { C } from '../../../kit/palette';

const COAT = '#fffaf2';
const SHADE = '#ddd3dd';

export default {
  // Lying by the road with its legs tucked in, garlanded, in nobody's hurry. A zebu, with its hump.
  draw: (b) => {
    b.blob(0.72, COAT, { at: [0, 0.52, -0.1], scale: [0.95, 0.82, 1.55] }, { foot: SHADE, detail: 2, lump: 0.02 });
    b.blob(0.32, COAT, { at: [0, 1.12, 0.38], scale: [0.8, 0.9, 1] }, { foot: SHADE, lump: 0 });
    // Brown patches, on the same stretched ball as its body.
    b.group({ at: [0, 0.52, -0.1], scale: [0.95, 0.82, 1.55] }, () => {
      b.patch(0.73, [[-0.45, -0.35], [0.15, -0.5], [0.5, 0], [0.3, 0.45], [-0.35, 0.4]], '#cf9f7c', { rot: [0, 1.75, 0.3] }, 0.02, 3);
      b.patch(0.73, [[-0.35, -0.4], [0.4, -0.3], [0.45, 0.35], [-0.2, 0.4]], '#cf9f7c', { rot: [0, -1.35, 0.3] }, 0.02, 3);
    });
    for (const s of [-1, 1]) {
      b.tube([[s * 0.42, 0.3, 0.7], [s * 0.6, 0.13, 1.12], [s * 0.34, 0.11, 1.2]], [0.2, 0.15, 0.13], COAT, {}, 6, 2, SHADE).ball(0.13, '#9a7a70', { at: [s * 0.27, 0.12, 1.2], scale: [0.9, 0.85, 1] }, 6);
      b.blob(0.42, COAT, { at: [s * 0.52, 0.32, -0.75], scale: [0.6, 0.8, 1.1] }, { foot: SHADE, lump: 0 });
      b.ball(0.12, '#9a7a70', { at: [s * 0.78, 0.1, -0.35], scale: [1, 0.8, 1.2] }, 6);
    }
    b.tube([[0, 0.7, 0.75], [0, 1.05, 1.12], [0, 1.3, 1.22]], [0.46, 0.34, 0.28], COAT, {}, 8, 1, SHADE);
    b.group({ at: [0, 1.45, 1.35], rot: [0.12, 0.25, 0.08] }, () => {
      b.blob(0.42, COAT, { scale: [0.92, 0.95, 0.95] }, { foot: '#efe6ea', lump: 0, detail: 2 });
      b.blob(0.3, '#f6c8b6', { at: [0, -0.16, 0.36], scale: [1.05, 0.74, 0.8] }, { foot: '#e8b0a2', lump: 0 });
      for (const s of [-1, 1]) {
        b.ball(0.035, '#b87f76', { at: [s * 0.11, -0.12, 0.585], scale: [1, 1.2, 0.5] }, 5);
        b.ball(0.07, '#f7b7ab', { at: [s * 0.34, -0.08, 0.27], scale: [0.6, 0.7, 0.8] }, 6);
        b.ball(0.085, C.ink, { at: [s * 0.235, 0.1, 0.325], scale: [0.8, 1.2, 0.7] }, 8).ball(0.032, C.white, { at: [s * 0.245, 0.15, 0.385] }, 5).ball(0.017, C.white, { at: [s * 0.21, 0.065, 0.385] }, 4);
        b.leaf(0.46, 0.27, '#c99a78', { at: [s * 0.32, 0.12, -0.05] }, { turn: (s * Math.PI) / 2, lift: -0.1, droop: 0.7, foot: '#b08365' });
        b.tube([[s * 0.2, 0.32, -0.02], [s * 0.36, 0.52, 0], [s * 0.3, 0.78, 0.05]], [0.075, 0.06, 0.02], '#ff9f6b', {}, 6, 2);
        b.ball(0.07, '#5fb9ac', { at: [s * 0.3, 0.78, 0.05] }, 6);
      }
      b.torus(0.075, 0.016, '#b87f76', { at: [0, -0.21, 0.575], rot: [0.35, 0, Math.PI] }, Math.PI);
      b.blob(0.17, '#cf9f7c', { at: [0, 0.32, 0.12], scale: [1.1, 0.7, 1] }, { lump: 0.08 });
    });
    // Marigolds round its neck.
    for (let i = 0; i < 11; i++) {
      const a = (i / 11) * Math.PI * 2;
      b.ball(0.135, i % 3 ? '#ffa24a' : '#ffd66e', { at: [Math.sin(a) * 0.42, 0.98 + Math.cos(a) * 0.3, 1.06 - Math.cos(a) * 0.24], scale: [1, 0.9, 1] }, 7);
    }
    b.tube([[0, 0.75, -1.05], [0.25, 0.4, -1.35], [0.6, 0.1, -1.25]], [0.085, 0.07, 0.06], COAT, {}, 6, 3).blob(0.15, '#b08365', { at: [0.72, 0.12, -1.16], scale: [1.2, 0.75, 1], rot: [0, -0.5, 0] }, { foot: '#8f6a55', lump: 0.06 });
  },
  solid: { w: 1.7, d: 3 },
} satisfies Model;
