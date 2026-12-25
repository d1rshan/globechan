import { C } from '../../../kit/palette';
import { bird, openBook, quill } from '../../../kit/parts/desk';
import { statue } from '../../../kit/parts/statue';

/** White hair and beard, the long open robe (a jobba), a book of his poems and a pen. */
export default statue({
  skin: '#cf9c78',
  hair: { style: 'swept', color: '#f1ece6' },
  beard: 'long',
  dress: { kind: 'robe', color: '#cb8570', under: '#f4dfb0' },
  hands: { left: [0.42, 0.86, 0.66], right: [-0.72, 1.12, 0.48] },
  holds: (b) => {
    openBook(b, 0.86, 0.56, '#4f8f8a', { at: [0.3, 0.98, 0.82], rot: [0.55, 0.12, 0] });
    quill(b, 0.75, C.lilac, { at: [-0.66, 0.96, 0.62], rot: [0.1, 0, 0.32] });
    // He wrote songs, too.
    bird(b, 0.13, '#8fb8e8', C.white, { at: [0.68, 1.45, 0.02], rot: [0, -0.7, 0] });
    bird(b, 0.13, C.butter, C.white, { at: [-0.78, 0, 0.72], rot: [0, 0.8, 0] });
  },
});
