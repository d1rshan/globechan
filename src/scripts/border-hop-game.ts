import { BORDER_GRAPH, difficulty, shortestRoute } from '../lib/border-hop';
import { getCountry, resolveAnswer } from '../lib/countries';
import type { GameGlobe, HighlightState } from '../lib/globe';
import { sfx } from '../lib/sound';
import { bootGlobe } from './globe-boot';
import { $ } from './ui';

const input = $<HTMLInputElement>('hop-input');
const level = $<HTMLSelectElement>('hop-difficulty');
let globe: GameGlobe | null = null;
let route: string[] = [];
let solution: string[] = [];
let revealed = false;
let previousPair = '';
const names = (ids: string[]) => ids.map(id => getCountry(id).name).join(' → ');
const pairs = (Object.keys(BORDER_GRAPH)).flatMap(start => Object.keys(BORDER_GRAPH).flatMap(end => {
  const path = shortestRoute(start, end);
  const tier = path && difficulty(path.length - 1);
  return tier ? [{ start, end, path, tier }] : [];
}));
function update() {
  const current = route.at(-1)!;
  const done = current === solution.at(-1);
  $('hop-start').textContent = getCountry(route[0]).name;
  $('hop-end').textContent = getCountry(solution.at(-1)!).name;
  $('hop-current').textContent = done ? 'You made it!' : `Now in ${getCountry(current).name}`;
  $('hop-route').textContent = names(route);
  $('hop-count').textContent = `${route.length - 1} crossing${route.length === 2 ? '' : 's'}`;
  input.disabled = done;
  $<HTMLButtonElement>('hop-undo').disabled = route.length <= 1;
  $('hop-answer').hidden = !revealed && !done;
  $('hop-answer').textContent = `Shortest: ${solution.length - 1} crossings · ${names(solution)}`;
  if (!globe) return;
  const states: Record<string, HighlightState> = {};
  for (const id of route) states[id] = 'correct';
  states[current] = 'selected';
  states[solution.at(-1)!] = 'target';
  globe.setStates(states);
  const start = getCountry(route[0]), end = getCountry(solution.at(-1)!);
  globe.setMarkers([{lat:start.lat,lng:start.lng,color:'#3fbfae'}, {lat:end.lat,lng:end.lng,color:'#7f93ff'}]);
  globe.setArcs(route.slice(1).map((id, i) => { const a = getCountry(route[i]), b = getCountry(id); return { startLat:a.lat, startLng:a.lng, endLat:b.lat, endLng:b.lng }; }));
}
function fresh() {
  const choices = pairs.filter(p => p.tier === level.value && `${p.start}:${p.end}` !== previousPair);
  const pick = choices[Math.floor(Math.random() * choices.length)];
  previousPair = `${pick.start}:${pick.end}`;
  route = [pick.start]; solution = pick.path; revealed = false; input.value = '';
  $('hop-feedback').textContent = '';
  update();
  const country = getCountry(pick.start);
  globe?.flyTo(country.lat, country.lng, globe.overviewAltitude(), 700, false);
}
function hop(id: string | null) {
  if (!id || !BORDER_GRAPH[route.at(-1)!]?.includes(id)) {
    $('hop-feedback').textContent = 'That country does not share a land border here. Try another!'; sfx.nope(); return;
  }
  route.push(id); input.value = ''; $('hop-feedback').textContent = '';
  if (id === solution.at(-1)) { sfx.correct(); $('hop-feedback').textContent = `Your route: ${route.length - 1} crossings. Great journey!`; }
  else sfx.ding(0);
  update();
}
$('hop-form').addEventListener('submit', e => { e.preventDefault(); hop(resolveAnswer(input.value)?.id ?? null); });
$('hop-undo').addEventListener('click', () => { if (route.length > 1) route.pop(); $('hop-feedback').textContent = ''; update(); });
$('hop-solution').addEventListener('click', () => { revealed = !revealed; update(); });
$('hop-new').addEventListener('click', fresh);
level.addEventListener('change', fresh);
fresh();
void bootGlobe().then(g => { globe = g; if (!g) return; update(); const c = getCountry(route[0]); g.flyTo(c.lat, c.lng, g.overviewAltitude(), 700, false); g.setPicking(true, hit => { if (hit.id && !input.disabled) hop(hit.id); }); });
