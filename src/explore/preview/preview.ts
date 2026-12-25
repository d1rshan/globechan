/**
 * The previewer's page: one model from every side (`?model=`), or a picture of each.
 * Preview.astro sets `<html data-ready="true">` once this is done, for agents taking a screenshot.
 */
import { icon } from '../../lib/icons';
import { catalogue, find, urlOf, type Catalogue, type Item } from './catalogue';
import { Stage, type Facts, type View } from './stage';

const main = document.getElementById('preview')!;
const query = new URLSearchParams(location.search);

const VIEWS: [View, string][] = [
  ['corner', 'From a corner'],
  ['front', 'Front'],
  ['player', 'As a player sees it'],
  ['side', 'Side (front is to the left)'],
  ['back', 'Back'],
  ['top', 'Top (front is at the bottom)'],
];

const el = <K extends keyof HTMLElementTagNameMap>(tag: K, cls = '', text = '') => {
  const e = document.createElement(tag);
  e.className = cls;
  e.textContent = text;
  return e;
};

/** Matches the canvas's pixels to its size on the page. */
function fitCanvas(c: HTMLCanvasElement): HTMLCanvasElement {
  const k = Math.min(devicePixelRatio, 2);
  c.width = Math.round(c.clientWidth * k);
  c.height = Math.round(c.clientHeight * k);
  return c;
}

const n = (v: number) => v.toFixed(1);

function factsRow(item: Item, f: Facts): HTMLElement {
  const row = el('ul', 'pv-facts');
  const add = (text: string, cls = '') => row.append(el('li', cls, text));
  add('mover' in item ? (item.mover.seat ? 'Ride' : 'Mover') : 'Model');
  add(item.country ? `From ${item.from} only` : 'From the kit');
  add(`${n(f.width)} wide`);
  add(`${n(f.height)} tall`);
  add(`${n(f.depth)} deep`);
  if (f.water) add('On water');
  else if (f.foot < -0.05) add(`${n(-f.foot)} of it below ground`);
  if (f.foot > 0.05) add(`Floats ${f.foot.toFixed(2)} above ground`, 'warn');
  add(`${f.triangles.toLocaleString('en')} triangles`);
  if ('mover' in item) {
    if (item.mover.seat) add('Solid while parked');
  } else if (f.solid.length) add(f.solid.length > 1 ? `Solid: ${f.solid.length} footprints` : 'Solid');
  else add('Not solid: walk right through', 'warn');
  return row;
}

function toggle(name: string, label: string, on: boolean, set: (on: boolean) => void): HTMLButtonElement {
  const b = el('button', 'btn small secondary');
  b.type = 'button';
  const show = () => {
    b.setAttribute('aria-pressed', String(on));
    b.innerHTML = `${icon(on ? 'check' : 'close', 16)} ${label}`;
  };
  show();
  b.addEventListener('click', () => {
    on = !on;
    show();
    query.set(name, on ? '1' : '0');
    history.replaceState(null, '', `?${query}`);
    set(on);
  });
  return b;
}

function showOne(item: Item, water?: boolean): void {
  document.title = `${item.name} | model previewer`;
  document.documentElement.classList.add('pv-one');
  const stage = new Stage();
  const facts = stage.show(item, water);

  const bar = el('header', 'pv-bar');
  const all = el('a', 'btn small secondary');
  all.href = '/explore/preview/';
  all.innerHTML = `${icon('back', 16)} All`;
  const tools = el('div', 'pv-tools');
  bar.append(all, el('h1', '', item.name), factsRow(item, facts), tools);

  const grid = el('div', 'pv-views');
  const pictures = VIEWS.map(([view, label]) => {
    const f = el('figure');
    const canvas = el('canvas');
    f.append(el('figcaption', '', view === 'player' && 'mover' in item && item.mover.seat ? 'As a player sees it, riding' : label), canvas);
    grid.append(f);
    return { view, canvas };
  });
  main.replaceChildren(bar, grid);

  const draw = () => pictures.forEach((p) => stage.draw(p.view, p.canvas));
  const resize = () => {
    pictures.forEach((p) => fitCanvas(p.canvas));
    draw();
  };

  const outlined = query.get('footprint') !== '0';
  stage.footprint = outlined;
  if (facts.solid.length)
    tools.append(
      toggle('footprint', 'Footprint', outlined, (on) => {
        stage.footprint = on;
        draw();
      })
    );
  // Only a guess (stage.ts), so it can be put right.
  if (facts.water !== null)
    tools.append(
      toggle('water', 'Water', facts.water, () => location.reload())
    );
  if ('mover' in item) {
    let raf = 0;
    const run = (on: boolean) => {
      cancelAnimationFrame(raf);
      // Drawn mid-stride at once, so a hidden pane (which gets no frames) shows it too.
      stage.run(on);
      draw();
      let last = performance.now();
      const frame = (now: number) => {
        stage.tick(Math.min(0.05, Math.max(0, now - last) / 1000));
        last = now;
        draw();
        raf = requestAnimationFrame(frame);
      };
      if (on) raf = requestAnimationFrame(frame);
    };
    // `still`: held mid-stride, the same in every screenshot.
    const [still, running] = [query.get('run') === 'still', query.get('run') === '1'];
    tools.append(toggle('run', 'Run', still || running, run));
    if (still) stage.run(true);
    resize();
    if (running) run(true);
  } else resize();
  window.addEventListener('resize', resize);
}

function showAll({ items, broken }: Catalogue, problem: string | null): void {
  const head = el('header', 'pv-bar');
  head.append(el('h1', '', 'Models'));
  main.replaceChildren(head);
  const problems = [problem, ...broken.values(), ...items.map((i) => i.clash)];
  for (const text of new Set(problems.filter((t) => t))) {
    const p = el('p', 'pv-problem');
    p.innerHTML = icon('alert', 20);
    p.append(el('span', '', text!));
    main.append(p);
  }
  const stage = new Stage();
  stage.footprint = false;
  const pictures: [Item, HTMLCanvasElement][] = [];
  for (const from of new Set(items.map((i) => i.from))) {
    const group = items.filter((i) => i.from === from);
    const grid = el('div', 'pv-all');
    for (const item of group) {
      const a = el('a');
      a.href = urlOf(item);
      const canvas = el('canvas');
      const name = el('span', '', item.name);
      if ('mover' in item) name.insertAdjacentHTML('afterbegin', icon(item.mover.seat ? 'car' : 'user', 16));
      a.append(canvas, name);
      grid.append(a);
      pictures.push([item, canvas]);
    }
    main.append(el('h2', '', `${from} (${group.length})`), grid);
  }
  for (const [item, canvas] of pictures) {
    try {
      stage.show(item);
      stage.footprint = false;
      stage.draw('corner', fitCanvas(canvas));
    } catch (err) {
      // One broken model shouldn't hide the rest.
      console.error(item.name, err);
      canvas.replaceWith(el('span', 'pv-broken', String(err)));
    }
  }
}

const all = await catalogue();
const [model, country, water] = [query.get('model'), query.get('country'), query.get('water')];
// Vite covers the page when any file is broken: only right if it's one asked for here.
if (!all.broken.has('countries') && !(country && all.broken.has(country))) document.documentElement.classList.add('pv-fine');
const found = model ? find(all, { model, country, ride: query.get('ride') === '1' }) : null;
if (found && typeof found !== 'string') showOne(found, water ? water === '1' : undefined);
else showAll(all, found);
