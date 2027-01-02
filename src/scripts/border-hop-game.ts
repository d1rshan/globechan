import { BORDER_GRAPH, difficulty, shortestRoutesFrom, type Difficulty } from '../lib/border-hop';
import { getCountry, resolveAnswer } from '../lib/countries';
import { flagCell } from '../lib/flags';
import type { GameGlobe, HighlightState } from '../lib/globe';
import { sfx } from '../lib/sound';
import { bootGlobe } from './globe-boot';
import { $, esc } from './ui';

const input = $<HTMLInputElement>('hop-input');
const form = $('hop-form');
const card = form.closest<HTMLElement>('.hop')!;
const levels = document.querySelectorAll<HTMLInputElement>('[name="hop-level"]');
const show = $<HTMLButtonElement>('hop-solution');
const next = $<HTMLButtonElement>('hop-new');
const feedback = $('hop-feedback');
const solutionLabel = show.querySelector('span')!;
const trail = $('hop-route');
const trailViewport = $('hop-route-viewport');
const answer = $('hop-answer');
const answerTrail = $('hop-answer-route');
const answerViewport = $('hop-answer-viewport');

let globe: GameGlobe | null = null;
let level: Difficulty = 'easy';
let route: string[] = [];
let solution: string[] = [];
let revealed = false;
let previousPair = '';

const crossings = (count: number) => `${count} ${count === 1 ? 'crossing' : 'crossings'}`;
const sameTrail = (a: readonly string[], b: readonly string[]) =>
  a.length === b.length && a.every((id, i) => id === b[i]);

function stopMarkup(id: string, index: number, length: number, playing: boolean): string {
  const last = index === length - 1;
  const name = esc(getCountry(id).name);
  return `<li class="hop-stop${last && !playing ? ' hop-finish' : ''}" data-country="${esc(id)}"${last && playing ? ' aria-current="step"' : ''}>
    <span class="hop-stamp" aria-hidden="true">${flagCell(id)}</span>
    <strong${index === 0 && playing ? ' id="hop-start"' : ''}>${name}</strong>
  </li>`;
}

function renderStops(
  list: HTMLElement,
  viewport: HTMLElement,
  ids: readonly string[],
  playing: boolean,
  follow: boolean,
) {
  const key = `${ids.join(',')}:${playing}`;
  if (list.dataset.route !== key) {
    list.dataset.route = key;
    list.innerHTML = ids.map((id, index) => stopMarkup(id, index, ids.length, playing)).join('');
    viewport.scrollLeft = follow ? viewport.scrollWidth : 0;
  }
  viewport.tabIndex = viewport.scrollWidth > viewport.clientWidth ? 0 : -1;
}
const countries = Object.keys(BORDER_GRAPH);
const pairs = countries.flatMap(start => {
  const pathTo = shortestRoutesFrom(start);
  return countries.flatMap(end => {
    const path = pathTo(end);
    const tier = path && difficulty(path.length - 1);
    return tier ? [{ start, end, path, tier }] : [];
  });
});

function renderCard() {
  const current = route.at(-1)!;
  const destination = solution.at(-1)!;
  const done = current === destination;
  const hadInputFocus = form.contains(document.activeElement);
  const shortest = route.length === solution.length;
  const hasOtherRoute = !sameTrail(route, solution);

  card.toggleAttribute('data-done', done);
  if ($('hop-end-flag').dataset.country !== destination) {
    $('hop-end-flag').dataset.country = destination;
    $('hop-end-flag').innerHTML = flagCell(destination);
    $('hop-end').textContent = getCountry(destination).name;
  }
  renderStops(trail, trailViewport, route, !done, !done);
  $('hop-current').textContent = done ? `Destination reached in ${crossings(route.length - 1)}.` : `Now in ${getCountry(current).name}.`;
  $('hop-count').textContent = crossings(route.length - 1);
  $('hop-result').hidden = !done;
  $('hop-result-title').textContent = shortest ? 'Shortest route found!' : 'Destination reached!';
  $('hop-player-score').textContent = String(route.length - 1);
  $('hop-best-score').textContent = String(solution.length - 1);

  form.hidden = done;
  input.disabled = done;
  if (done && hadInputFocus) next.focus();
  $<HTMLButtonElement>('hop-undo').disabled = route.length <= 1;
  show.hidden = done;
  show.setAttribute('aria-expanded', String(!done && revealed));
  solutionLabel.textContent = revealed ? 'Hide route' : 'Show route';
  answer.hidden = done ? !hasOtherRoute : !revealed;
  if (!answer.hidden) {
    $('hop-answer-count').textContent = crossings(solution.length - 1);
    renderStops(answerTrail, answerViewport, solution, false, false);
  }
}

function renderGlobe(from?: string) {
  if (!globe) return;
  const current = getCountry(route.at(-1)!);
  const start = getCountry(route[0]);
  const end = getCountry(solution.at(-1)!);
  const states: Record<string, HighlightState> = {};
  for (const id of route) states[id] = 'correct';
  states[current.id] = 'selected';
  states[end.id] = current.id === end.id ? 'correct' : 'target';
  globe.setStates(states);
  globe.setMarkers([
    { lat: start.lat, lng: start.lng, color: '#3fbfae' },
    { lat: end.lat, lng: end.lng, color: '#7f93ff' },
    ...(route.length > 1 ? [{ lat: current.lat, lng: current.lng, color: '#3fbfae', kind: 'hop' as const }] : []),
  ], from ? getCountry(from) : undefined);
  globe.setRouteDots(route.slice(1).map((id, i) => {
    const a = getCountry(route[i]);
    const b = getCountry(id);
    return { startLat: a.lat, startLng: a.lng, endLat: b.lat, endLng: b.lng };
  }));
}

function frameStart() {
  if (!globe) return;
  const country = getCountry(route[0]);
  globe.flyTo(country.lat, country.lng, globe.overviewAltitude(), 700, false);
}

function fresh() {
  const choices = pairs.filter(p => p.tier === level && `${p.start}:${p.end}` !== previousPair);
  const pick = choices[Math.floor(Math.random() * choices.length)];
  previousPair = `${pick.start}:${pick.end}`;
  route = [pick.start];
  solution = pick.path;
  revealed = false;
  input.value = '';
  feedback.textContent = '';
  renderCard();
  renderGlobe();
  frameStart();
}

function hop(id: string | null) {
  const from = route.at(-1)!;
  if (from === solution.at(-1)) return;
  if (!id || !BORDER_GRAPH[from]?.includes(id)) {
    feedback.textContent = 'Try a country that shares a land border here.';
    sfx.nope();
    return;
  }
  route.push(id);
  input.value = '';
  feedback.textContent = '';
  if (id === solution.at(-1)) sfx.correct();
  else sfx.ding(0);
  renderCard();
  renderGlobe(from);
}

form.addEventListener('submit', e => {
  e.preventDefault();
  hop(resolveAnswer(input.value)?.id ?? null);
});
$('hop-undo').addEventListener('click', () => {
  if (route.length <= 1) return;
  route.pop();
  feedback.textContent = '';
  renderCard();
  renderGlobe();
});
show.addEventListener('click', () => {
  revealed = !revealed;
  renderCard();
});
next.addEventListener('click', fresh);
levels.forEach(button => button.addEventListener('change', () => {
  level = button.value as Difficulty;
  fresh();
}));

fresh();
void bootGlobe().then(g => {
  globe = g;
  if (!g) return;
  g.setIdle(false);
  g.setStateColors({ selected: '#6bcfba', correct: '#a2dfcc', target: '#b1a4ed' });
  renderGlobe();
  frameStart();
  g.setPicking(true, hit => { if (hit.id) hop(hit.id); });
});
