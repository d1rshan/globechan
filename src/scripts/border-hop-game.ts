import { BORDER_GRAPH, difficulty, shortestRoutesFrom, type Difficulty } from '../lib/border-hop';
import { getCountry, resolveAnswer } from '../lib/countries';
import type { GameGlobe, HighlightState } from '../lib/globe';
import { sfx } from '../lib/sound';
import { bootGlobe } from './globe-boot';
import { $ } from './ui';

const input = $<HTMLInputElement>('hop-input');
const form = $('hop-form');
const card = form.closest<HTMLElement>('.hop')!;
const levels = document.querySelectorAll<HTMLInputElement>('[name="hop-level"]');
const show = $<HTMLButtonElement>('hop-solution');
const next = $<HTMLButtonElement>('hop-new');
const feedback = $('hop-feedback');

let globe: GameGlobe | null = null;
let level: Difficulty = 'easy';
let route: string[] = [];
let solution: string[] = [];
let revealed = false;
let previousPair = '';

const names = (ids: string[]) => ids.map(id => getCountry(id).name).join(' → ');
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
  const done = current === solution.at(-1);
  const hadInputFocus = form.contains(document.activeElement);
  $('hop-start').textContent = getCountry(route[0]).name;
  $('hop-end').textContent = getCountry(solution.at(-1)!).name;
  $('hop-trail').hidden = route.length === 1;
  $('hop-current').textContent = done ? 'You made it!' : `Now in ${getCountry(current).name}`;
  $('hop-route').textContent = names(route);
  $('hop-count').textContent = `${route.length - 1} ${route.length === 2 ? 'crossing' : 'crossings'}`;
  card.toggleAttribute('data-done', done);
  form.hidden = done;
  input.disabled = done;
  if (done && hadInputFocus) next.focus();
  $<HTMLButtonElement>('hop-undo').disabled = route.length <= 1;
  show.hidden = done;
  show.setAttribute('aria-expanded', String(revealed));
  show.querySelector('span')!.textContent = revealed ? 'Hide route' : 'Show route';
  const answer = $('hop-answer');
  answer.hidden = !revealed && !done;
  answer.textContent = answer.hidden ? '' : `Shortest: ${solution.length - 1} crossings · ${names(solution)}`;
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
    ...(route.length > 1 ? [{ lat: current.lat, lng: current.lng, color: '#7f93ff', kind: 'hop' as const }] : []),
  ], from ? getCountry(from) : undefined);
  globe.setArcs(route.slice(1).map((id, i) => {
    const a = getCountry(route[i]);
    const b = getCountry(id);
    return { startLat: a.lat, startLng: a.lng, endLat: b.lat, endLng: b.lng };
  }), false);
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
  renderGlobe();
  frameStart();
  g.setPicking(true, hit => { if (hit.id) hop(hit.id); });
});
