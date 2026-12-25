import type { Model } from '../builder';

export default {
  draw: (b) => {
    b.cyl(0.14, 0.2, 0.5, '#a8806a', {}, 7);
    // A slender flame, a little fuller on one side.
    b.lathe([[0, 0.3], [0.34, 0.38], [0.52, 0.8], [0.56, 1.35], [0.45, 2.15], [0.24, 2.95], [0.08, 3.4], [0, 3.5]], '#7fc79a', {}, 10);
    b.blob(0.42, '#97d6a2', { at: [0.17, 1.25, 0.18], scale: [0.95, 1.7, 0.95] }, { foot: '#6ab58e', seed: 2 });
    b.sway(0.005);
  },
  solid: { r: 0.45 },
} satisfies Model;
