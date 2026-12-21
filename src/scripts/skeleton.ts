/**
 * Loading skeletons for the card pages: soft grey shapes laid out like what's coming, so the
 * page looks like itself while it loads and doesn't jump when the data lands. Plain HTML
 * strings, used by the .astro pages (at build time) and the page scripts alike. Styles:
 * `.skel` / `.sk` in global.css.
 */

/** One grey shape. `w` is any CSS width; height and radius in px (or a CSS value). */
function sk(w: string, h = 14, r: number | string = 8, cls = ''): string {
  const radius = typeof r === 'number' ? `${r}px` : r;
  return `<i class="sk${cls ? ` ${cls}` : ''}" style="--w:${w};--h:${h}px;--r:${radius}"></i>`;
}
const circle = (d: number) => sk(`${d}px`, d, '50%');
const pill = (w: number, h: number) => sk(`${w}px`, h, 999);
const lines = (...ws: string[]) => `<div class="sk-lines">${ws.map((w, i) => sk(w, i ? 11 : 14)).join('')}</div>`;
const times = (n: number, f: (i: number) => string) => Array.from({ length: n }, (_, i) => f(i)).join('');
// Names of different lengths, so a list doesn't look like a barcode.
const NAME_W = ['44%', '32%', '52%', '38%', '28%', '46%', '36%'];

/** The wrapper: announced once as loading, and faded in so a fast load never flashes it. */
const skel = (inner: string) => `<div class="skel" role="status" aria-label="Loading">${inner}</div>`;
const box = (inner: string) => `<section class="box">${inner}</section>`;
/** A card heading: its icon and title. */
const head = (w = '30%') => `<div class="sk-head">${sk('24px', 24, 8)}${sk(w, 20)}</div>`;

/** Rows of players, like `.people`: an avatar, a name, and an action at the end. */
const people = (n: number, end = '') =>
  `<div class="sk-rows">${times(n, (i) => `<div class="sk-row">${circle(36)}${lines(NAME_W[i % NAME_W.length])}${end}</div>`)}</div>`;

export const friendsListSkeleton = () => skel(box(`${head('26%')}${people(5, sk('28px', 20, 8))}`));

/** The whole friends page before its script runs: the search field, then the list. */
export const friendsSkeleton = () =>
  skel(box(sk('100%', 52, 16)) + box(`${head('26%')}${people(5, sk('28px', 20, 8))}`));

const adminRows = (n: number) =>
  `<div class="sk-rows">${times(
    n,
    (i) =>
      `<div class="sk-row tall">${circle(36)}${lines(NAME_W[i % NAME_W.length], '68%', '48%')}<div class="sk-end">${pill(64, 36)}${pill(92, 36)}</div></div>`,
  )}</div>`;

export const adminListSkeleton = () => skel(adminRows(4));

export const adminSkeleton = () => skel(box(`${head('28%')}<div class="sk-gap">${sk('100%', 52, 16)}</div>${adminRows(4)}`));

export const settingsSkeleton = () =>
  skel(
    box(
      `<div class="sk-flex">${circle(72)}<div class="sk-lines">${sk('46%', 24)}${pill(170, 26)}</div></div>
      <div class="sk-label">${sk('34%', 14)}</div>
      <div class="sk-pics">${times(2, () => `<div class="sk-pic">${circle(52)}${sk('60%', 12)}</div>`)}</div>`,
    ) +
      box(
        `${head('42%')}<div class="sk-rows">${times(
          3,
          (i) => `<div class="sk-row">${sk('40px', 40, 12)}${lines(['24%', '22%', '20%'][i])}${pill(72, 24)}</div>`,
        )}</div>`,
      ),
  );

export const profileSkeleton = () =>
  skel(
    box(
      `<div class="sk-flex">${circle(76)}<div class="sk-lines">${sk('42%', 24)}${sk('58%', 12)}</div></div>
      <div class="sk-gap">${pill(96, 40)}</div>`,
    ) +
      box(
        `${head('22%')}<div class="sk-tiles">${times(5, () => sk('100%', 64, 16))}</div>
        <div class="sk-gap">${sk('100%', 200, 16)}</div>`,
      ),
  );

/** One day's rounds on the profile: five short rows. */
export const daySkeleton = () =>
  skel(`<div class="sk-rows">${times(5, (i) => `<div class="sk-row short">${sk('30px', 30, 10)}${lines(NAME_W[i])}${sk('48px', 14)}</div>`)}</div>`);

/** The leaderboard: the podium, then ranked rows. */
export const boardSkeleton = () =>
  skel(
    `<div class="sk-podium">${[56, 68, 56].map((d) => `<div>${circle(d)}${sk('70%', 12)}${sk('50%', 10)}</div>`).join('')}</div>
    <div class="sk-rows">${times(4, (i) => `<div class="sk-row">${sk('22px', 14)}${circle(36)}${lines(NAME_W[i])}${sk('54px', 16)}</div>`)}</div>`,
  );
