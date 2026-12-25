import { C } from '../../../kit/palette';
import { book } from '../../../kit/parts/desk';
import { statue } from '../../../kit/parts/statue';

const ink = '#3d3645';

/** Young, in the jacket and open collar of his photos, with the taxi's number on a slate. */
export default statue({
  skin: '#b9835f',
  hair: { style: 'parted', color: ink },
  dress: { kind: 'suit', color: '#8599c0', under: C.marble },
  x: -0.44,
  hands: { left: [0.56, 1.2, 0.36], right: [-0.62, 0.98, 0.46] },
  holds: (b) => {
    b.group({ at: [1, 0, 0.3], rot: [0, -0.12, 0] }, () => {
      book(b, 0.9, 0.17, 0.62, '#d98873', { rot: [0, 0.1, 0] });
      book(b, 0.86, 0.15, 0.58, C.teal, { at: [0.02, 0.17, 0], rot: [0, -0.14, 0] });
      b.group({ at: [0, 0.32, 0.04], rot: [-0.14, 0, 0] }, () => {
        b.box(1.3, 0.86, 0.1, C.wood, {}, 0.04).box(1.14, 0.7, 0.1, '#46566b', { at: [0, 0.08, 0.02] }, 0.02);
        b.digits('1729', 0.36, C.white, { at: [0, 0.27, 0.085] });
      });
    });
    // Chalk, held up as he explains.
    b.cyl(0.035, 0.035, 0.26, C.white, { at: [-0.64, 0.96, 0.6], rot: [0.35, 0, 0.3] }, 8);
  },
});
