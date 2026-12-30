import { BY_ID, getCountry, type CountryMeta } from '../lib/countries';
import { flagImg } from '../lib/flags';
import type { GameGlobe, HighlightState } from '../lib/globe';
import { checkNeighbour, countrySuggestions, neighboursOf, nextNeighbourCountry, STARTER_COUNTRY } from '../lib/neighbours';
import { sfx } from '../lib/sound';
import { bootGlobe } from './globe-boot';
import { $, esc, gameButtons, reducedMotion } from './ui';

const card = $('neighbours-card');
const ready = $<HTMLFormElement>('neighbours-ready');
const country = $<HTMLSelectElement>('neighbours-country');
const round = $('neighbours-round');
const targetName = $('neighbours-target-name');
const progress = $<HTMLProgressElement>('neighbours-progress');
const answer = $<HTMLInputElement>('neighbours-answer');
const options = $('neighbours-options');
const feedback = $('neighbours-feedback');
const list = $('neighbours-list');

type Phase = 'ready' | 'playing' | 'done' | 'revealed' | 'empty';
let phase: Phase = 'ready';
let target = STARTER_COUNTRY;
let answers: readonly string[] = [];
const found = new Set<string>();
let hintId: string | undefined;
let suggestions: CountryMeta[] = [];
let activeOption = -1;
let globe: GameGlobe | null = null;

function updateGlobe(reframe = false) {
  if (!globe) return;
  const motion = !reducedMotion();
  globe.setIdle(phase === 'ready' && motion);
  const states: Record<string, HighlightState> = { [target.id]: 'target' };
  if (hintId && phase === 'playing') states[hintId] = 'selected';
  for (const id of found) states[id] = 'correct';
  if (phase === 'revealed') for (const id of answers) states[id] ??= 'selected';
  globe.setStates(states);
  const landmarks = hintId && phase === 'playing' ? [target, getCountry(hintId)] : [target];
  globe.setRings(motion ? landmarks.filter(({ small }) => small).map(({ lat, lng }) => ({ lat, lng })) : []);
  if (reframe) globe.flyToOverview(target.lat, target.lng, motion ? 950 : 0);
}

function closeSuggestions() {
  suggestions = [];
  activeOption = -1;
  options.replaceChildren();
  options.hidden = true;
  answer.setAttribute('aria-expanded', 'false');
  answer.removeAttribute('aria-activedescendant');
}

function showSuggestions() {
  closeSuggestions();
  suggestions = countrySuggestions(answer.value);
  if (!suggestions.length) return;
  options.innerHTML = suggestions.map(({ name }, index) =>
    `<li id="neighbours-option-${index}" role="option" aria-selected="false" data-option="${index}">${esc(name)}</li>`,
  ).join('');
  options.hidden = false;
  answer.setAttribute('aria-expanded', 'true');
}

function notify(message: string, tone = 'neutral') {
  feedback.textContent = message;
  feedback.dataset.tone = tone;
}

function render() {
  card.dataset.phase = phase;
  ready.hidden = phase !== 'ready';
  $('neighbours-start').toggleAttribute('data-enter', phase === 'ready');
  round.hidden = phase === 'ready';
  if (phase === 'ready') {
    $('neighbours-preview').innerHTML = flagImg(target.id, 'neighbours-flag', false);
    return;
  }
  const playing = phase === 'playing';
  $('neighbours-play').hidden = !playing;
  $('neighbours-help').hidden = !playing;
  $('neighbours-results').hidden = playing;
  $('neighbours-next-actions').hidden = playing;
  $('neighbours-next').toggleAttribute('data-enter', !playing);
  $('neighbours-progress-group').hidden = phase === 'empty';
  progress.max = answers.length || 1;
  progress.value = found.size;
  $('neighbours-count').textContent = `${found.size} of ${answers.length} found`;
  const visible = phase === 'revealed' ? [...found, ...answers.filter((id) => !found.has(id))] : [...found];
  list.hidden = !visible.length;
  list.innerHTML = visible.map((id) => {
    const name = getCountry(id).name;
    const guessed = found.has(id);
    return `<li class="${guessed ? 'found' : 'revealed'}" aria-label="${esc(name)} (${guessed ? 'found' : 'revealed'})">${flagImg(id, 'neighbours-mini-flag', false)}<span>${esc(name)}</span></li>`;
  }).join('');
  list.scrollTop = playing ? list.scrollHeight : 0;
  if (playing) return;
  $('neighbours-result-title').textContent = phase === 'done' ? 'You found them all!' : phase === 'revealed' ? 'Borders revealed' : 'No borders in this round';
  $('neighbours-result-detail').textContent = phase === 'empty'
    ? 'This country has no land neighbours that count under the game’s map rules.'
    : phase === 'revealed' ? 'Your finds are green. The other neighbours are lilac.' : 'Every land neighbour is on the map.';
}

function start(id: string) {
  target = getCountry(id);
  country.value = id;
  answers = neighboursOf(id);
  found.clear();
  hintId = undefined;
  answer.value = '';
  closeSuggestions();
  notify('');
  phase = answers.length ? 'playing' : 'empty';
  targetName.textContent = target.name;
  $('neighbours-target-flag').innerHTML = flagImg(id, 'neighbours-flag', false);
  render();
  updateGlobe(true);
  // The player decides when to open the keyboard on touch screens.
  (phase === 'empty' ? $('neighbours-result-title') : targetName).focus({ preventScroll: true });
}

function submit(input: string) {
  if (phase !== 'playing' || !input.trim()) return;
  closeSuggestions();
  const result = checkNeighbour(answers, found, input);
  switch (result.kind) {
    case 'none':
      notify('We couldn’t find that name. Try a suggestion.', 'wrong');
      sfx.hm();
      return;
    case 'other':
      notify(`${result.country.name} isn’t in the game’s country list.`, 'wrong');
      sfx.hm();
      return;
    case 'wrong':
      notify(result.country.id === target.id
        ? `Name a country that borders ${target.name}.`
        : `${result.country.name} doesn’t share a land border with ${target.name} in this game.`, 'wrong');
      sfx.wrong();
      return;
    case 'duplicate':
      notify(`You already found ${result.country.name}.`);
      sfx.nope();
      return;
    case 'correct': {
      const item = result.country;
      found.add(item.id);
      answer.value = '';
      notify(`Found ${item.name}!`, 'correct');
      if (found.size === answers.length) {
        phase = 'done';
        sfx.fanfare();
      } else {
        sfx.ding(found.size - 1);
      }
      if (item.id === hintId) hintId = undefined;
      render();
      updateGlobe();
      if (!reducedMotion()) globe?.pop(item.id);
      if (phase === 'done') $('neighbours-result-title').focus({ preventScroll: true });
    }
  }
}

gameButtons(card);
country.addEventListener('change', () => {
  const item = BY_ID.get(country.value);
  if (!item?.inPool) return;
  target = item;
  render();
  updateGlobe(true);
});
ready.addEventListener('submit', (event) => {
  event.preventDefault();
  sfx.swoosh();
  start(country.value);
});

answer.addEventListener('input', showSuggestions);
answer.addEventListener('focus', showSuggestions);
answer.addEventListener('blur', closeSuggestions);
answer.addEventListener('keydown', (event) => {
  if (event.isComposing) return;
  if (event.key === 'Escape' && !options.hidden) {
    event.preventDefault();
    closeSuggestions();
    return;
  }
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') return;
  if (options.hidden) showSuggestions();
  if (!suggestions.length) return;
  event.preventDefault();
  const direction = event.key === 'ArrowDown' ? 1 : -1;
  activeOption = (activeOption < 0 && direction < 0 ? suggestions.length - 1
    : (activeOption + direction + suggestions.length) % suggestions.length);
  const active = options.children[activeOption];
  for (const entry of options.children) entry.setAttribute('aria-selected', String(entry === active));
  answer.setAttribute('aria-activedescendant', active.id);
  active.scrollIntoView({ block: 'nearest' });
});
options.addEventListener('mousedown', (event) => event.preventDefault());
options.addEventListener('click', (event) => {
  const option = (event.target as HTMLElement).closest<HTMLElement>('[data-option]');
  const item = option && suggestions[Number(option.dataset.option)];
  if (!item) return;
  answer.value = item.name;
  answer.focus();
  submit(item.name);
  answer.select();
});
$<HTMLFormElement>('neighbours-guess').addEventListener('submit', (event) => {
  event.preventDefault();
  const selected = suggestions[activeOption];
  if (selected) answer.value = selected.name;
  submit(answer.value);
  if (phase === 'playing') {
    answer.focus();
    answer.select();
  }
});

$('neighbours-hint').addEventListener('click', () => {
  if (phase !== 'playing') return;
  hintId ??= answers.find((id) => !found.has(id));
  if (!hintId) return;
  const item = getCountry(hintId);
  closeSuggestions();
  notify(`Hint: look for the lilac country. Its name starts with ${item.name[0]}.`);
  sfx.pin();
  updateGlobe();
});
$('neighbours-reveal').addEventListener('click', () => {
  if (phase !== 'playing') return;
  phase = 'revealed';
  closeSuggestions();
  sfx.close();
  render();
  updateGlobe();
  $('neighbours-result-title').focus({ preventScroll: true });
});
$('neighbours-next').addEventListener('click', () => {
  sfx.swoosh();
  start(nextNeighbourCountry(target.id).id);
});
$('neighbours-change').addEventListener('click', () => {
  phase = 'ready';
  found.clear();
  hintId = undefined;
  render();
  updateGlobe();
  country.focus({ preventScroll: true });
});

void bootGlobe().then((loaded) => {
  globe = loaded;
  updateGlobe(true);
});
