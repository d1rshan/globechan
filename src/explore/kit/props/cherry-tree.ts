import type { Model } from '../builder';
import { cherryTree } from '../parts/blossom';

export default {
  draw: (b) => {
    cherryTree(b);
    b.sway(0.006);
  },
  solid: { r: 0.45 },
} satisfies Model;
