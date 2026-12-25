import type { Model } from '../builder';

export default {
  draw: (b) => {
    b.blob(0.72, '#d6d8e6', { at: [0, 0.28, 0], scale: [1.1, 0.78, 0.92] }, { foot: '#a3a5c0', lump: 0.1, seed: 3 });
    b.blob(0.36, '#dcdcea', { at: [0.78, 0.12, 0.26], scale: [1, 0.8, 1] }, { foot: '#abadc6', lump: 0.1, seed: 5 });
    b.blob(0.2, '#d6d8e6', { at: [0.38, 0.06, 0.78] }, { foot: '#a3a5c0', detail: 0 });
    // Moss on its shoulder.
    b.blob(0.44, '#b5dfa0', { at: [-0.12, 0.62, -0.04], scale: [1.15, 0.42, 1], rot: [0, 0, 0.12] }, { foot: '#86c793', lump: 0.12, seed: 1 });
  },
  solid: { r: 0.75 },
} satisfies Model;
