/**
 * Speedrun controller: pick a quiz, 3-2-1, then name as many countries as you can before
 * the clock runs out. Names go in by themselves the moment they match (no Enter), and
 * the run can be ended at any time.
 *
 * Runs are started on the server (when it can be reached) so a finished run can be scored
 * and ranked there. Guests play exactly the same game; they can sign in afterwards to save
 * the run they just played. Signing in goes through Google and back, so the run to save
 * is remembered in sessionStorage (CLAIM_KEY) and picked up when the page loads again.
 */
import type { CountryMeta } from '../lib/countries';
import type { FinishedRun } from '../lib/api-types';
import type { GameGlobe, HighlightState } from '../lib/globe';
import { api, ApiError } from '../lib/api';
import {
  QUIZZES,
  answerPoints,
  continuesName,
  formatClock,
  getQuiz,
  matchTyped,
  minGapMs,
  regionOf,
  scoreRun,
  startsAnyName,
  type Quiz,
  type QuizId,
  type RunAnswer,
  type TypedMatch,
} from '../lib/speedrun';
import { sfx } from '../lib/sound';
import { account } from './account';
import { bootGlobe } from './globe-boot';
import { $, confetti as burstConfetti, countUp, esc, fmt, isTouch, render as renderCard, replay, shake } from './ui';

/** How long a name that starts a longer one ("niger"…) waits for more typing. */
const WAIT_MS = 650;
/** Answers closer together than this keep the combo going. */
const COMBO_GAP_MS = 5000;
/** After a name goes in, keep swallowing a longer form of it for this long. */
const SWALLOW_MS = 1500;
const LOCAL_KEY = 'globechan:speedrun';
/** A guest run waiting to be saved while the player signs in with Google. */
const CLAIM_KEY = 'globechan:claim';

type Phase = 'menu' | 'countdown' | 'play' | 'done';
type EndReason = 'clear' | 'time' | 'quit';

let globe: GameGlobe | null = null;
let globeReady: Promise<GameGlobe | null>;
let panel: HTMLElement;

let quiz: Quiz = QUIZZES[0];
let phase: Phase = 'menu';
let quizIds = new Set<string>();
let named = new Set<string>();
let answers: RunAnswer[] = [];
let states: Record<string, HighlightState> = {};
let t0 = 0;
let timer = 0;
let combo = 0;
let bestCombo = 0;
let shownScore = 0;
let runStart: Promise<string | null> = Promise.resolve(null);
let runId: string | null = null;
let pending: { timer: number; text: string } | null = null;
let swallow: { typed: string; id: string; tail: string; until: number } | null = null;
let lastTick = -1;

const render = (html: string) => renderCard(panel, html);
const confetti = (n?: number) => burstConfetti(panel, n);
const now = () => performance.now() - t0;
const regionName: Record<string, string> = Object.fromEntries(QUIZZES.map((q) => [q.id, q.name]));

// --- local bests (guests see theirs too) ---------------------------------------------

interface LocalBest {
  score: number;
  found: number;
}
function localBests(): Partial<Record<QuizId, LocalBest>> {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}').bests ?? {};
  } catch {
    return {};
  }
}
function saveLocalBest(id: QuizId, b: LocalBest): boolean {
  const bests = localBests();
  if ((bests[id]?.score ?? -1) >= b.score) return false;
  bests[id] = b;
  try {
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ bests, last: id }));
  } catch {
    /* private mode */
  }
  return true;
}
function lastQuiz(): QuizId | null {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}').last ?? null;
  } catch {
    return null;
  }
}
function rememberQuiz(id: QuizId): void {
  try {
    const d = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}');
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ ...d, last: id }));
  } catch {
    /* private mode */
  }
}

// --- start ---------------------------------------------------------------------------

export function start(): void {
  panel = $('panel');
  panel.addEventListener('pointerdown', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b && !b.disabled && !b.classList.contains('quiz-tile')) sfx.tap();
  });
  const fromUrl = getQuiz(new URLSearchParams(location.search).get('quiz') ?? '');
  quiz = fromUrl ?? getQuiz(lastQuiz() ?? '') ?? QUIZZES[0];
  globeReady = bootGlobe().then((g) => (globe = g));

  window.addEventListener('beforeunload', (e) => {
    if (phase === 'play' && answers.length) e.preventDefault();
  });
  // Signing in (or picking a username) mid-game: refresh the hints, and save a finished guest run.
  window.addEventListener('globechan-account', () => {
    if (phase === 'menu') showMenu(false);
    if (phase === 'play') updateGuestNote();
    if (phase === 'done' && account.me && unsavedRun) void claim();
  });
  // Leaving for Google, from the card or the header: remember a finished guest run.
  window.addEventListener('globechan-before-auth', () => {
    if (phase === 'done' && unsavedRun) stashClaim(unsavedRun);
  });
  showMenu();
  const stashed = takeClaim();
  if (stashed) void resumeClaim(stashed);
}

// --- saving a guest run across the Google redirect -------------------------------------

interface StashedClaim {
  id: string;
  quiz: QuizId;
  at: number;
}

function stashClaim(id: string): void {
  try {
    sessionStorage.setItem(CLAIM_KEY, JSON.stringify({ id, quiz: quiz.id, at: Date.now() } satisfies StashedClaim));
  } catch {
    /* storage blocked: the run just won't be saved */
  }
}

function takeClaim(): StashedClaim | null {
  try {
    const c = JSON.parse(sessionStorage.getItem(CLAIM_KEY) ?? 'null') as StashedClaim | null;
    sessionStorage.removeItem(CLAIM_KEY);
    // Sign-in takes seconds; anything older is a tab reopened much later.
    return c && typeof c.id === 'string' && Date.now() - c.at < 3_600_000 ? c : null;
  } catch {
    return null;
  }
}

/** Back from Google with a guest run to save: show it on a card and save it once signed in. */
async function resumeClaim(c: StashedClaim): Promise<void> {
  quiz = getQuiz(c.quiz) ?? quiz;
  phase = 'done';
  unsavedRun = c.id;
  render(`
    <span class="kicker primary">🏁 ${quiz.emoji} ${quiz.name} · Your run</span>
    <div class="final-head"><h2>🧭 Your run</h2></div>
    <div id="resume-stats"></div>
    <div class="sr-save" id="sr-save" aria-live="polite"><p class="muted">One moment…</p></div>
    <div class="row">
      <button class="btn" id="again">Play again ↻</button>
      <button class="btn secondary" id="menu">Quizzes</button>
    </div>
    <p class="sr-board-link"><a href="/leaderboard/?quiz=${quiz.id}">See the ${esc(quiz.name)} leaderboard →</a></p>`);
  $('again').addEventListener('click', begin);
  $('menu').addEventListener('click', () => showMenu());
  void globeReady.then((g) => {
    if (g && phase === 'done') previewQuiz(quiz);
  });
  await account.ready;
  if (unsavedRun !== c.id) return;
  if (account.me) return void claim();
  // A new player picks a username first (account.ts opens the picker); saving follows
  // from the globechan-account event. Signed out means sign-in failed or was cancelled.
  saveStatus(account.pending ? '<p class="muted">Pick a username to save this run.</p>' + guestSave(true) : guestSave(true));
}

// --- menu ----------------------------------------------------------------------------

function previewQuiz(q: Quiz): void {
  if (!globe) return;
  quizIds = new Set(q.countries.map((c) => c.id));
  states = baseStates(q);
  globe.setRings([]);
  globe.setStates(states);
  flyToQuiz(q, 1200);
}

function baseStates(q: Quiz): Record<string, HighlightState> {
  if (q.id === 'world' || !globe) return {};
  const ids = new Set(q.countries.map((c) => c.id));
  const s: Record<string, HighlightState> = {};
  for (const id of globe.featureById.keys()) if (!ids.has(id)) s[id] = 'muted';
  return s;
}

function flyToQuiz(q: Quiz, ms: number): void {
  if (!globe) return;
  if (Number.isNaN(q.view.altitude)) globe.flyToOverview(q.view.lat, q.view.lng, ms);
  else globe.flyTo(q.view.lat, q.view.lng, q.view.altitude * globe.frameScale(), ms);
}

function bestLine(q: Quiz): string {
  const online = account.me?.bests[q.id];
  if (online) return `★ ${fmt(online.score)}`;
  const local = localBests()[q.id];
  return local ? `★ ${fmt(local.score)}` : '';
}

function showMenu(animate = true): void {
  phase = 'menu';
  $('hud').hidden = true;
  const tiles = QUIZZES.map(
    (q) => `
      <button class="quiz-tile${q.id === quiz.id ? ' on' : ''}${q.id === 'world' ? ' wide' : ''}" type="button"
        data-quiz="${q.id}" aria-pressed="${q.id === quiz.id}">
        <span class="qt-emoji" aria-hidden="true">${q.emoji}</span>
        <span class="qt-name">${q.name}</span>
        <span class="qt-meta">${q.countries.length} · ${formatClock(q.limitS * 1000)}</span>
        <span class="qt-best">${bestLine(q)}</span>
      </button>`
  ).join('');
  const html = `
    <span class="kicker primary">⏱ Speedrun</span>
    <h2>Name every country you can!</h2>
    <p class="muted">Just type: names go in by themselves. Stop whenever you like.</p>
    <div class="quiz-grid" role="group" aria-label="Pick a quiz">${tiles}</div>
    <div class="row"><button class="btn" id="go" disabled>Loading…</button></div>
    ${guestHint('get on the leaderboard')}`;
  if (animate) render(html);
  else panel.innerHTML = `<div class="panel-inner">${html}</div>`;

  const go = $<HTMLButtonElement>('go');
  const label = () => (go.textContent = `Start ${quiz.name} →`);
  panel.querySelector('.quiz-grid')!.addEventListener('click', (e) => {
    const tile = (e.target as HTMLElement).closest<HTMLButtonElement>('.quiz-tile');
    if (!tile) return;
    const q = getQuiz(tile.dataset.quiz!)!;
    if (q.id === quiz.id) return;
    sfx.swoosh();
    quiz = q;
    rememberQuiz(q.id);
    history.replaceState(null, '', `?quiz=${q.id}`);
    for (const t of panel.querySelectorAll<HTMLElement>('.quiz-tile')) {
      const on = t === tile;
      t.classList.toggle('on', on);
      t.setAttribute('aria-pressed', String(on));
    }
    replay(tile, 'picked');
    label();
    previewQuiz(q);
  });
  bindGuestHint();
  globeReady.then((g) => {
    if (phase !== 'menu') return;
    if (!g) return void (go.textContent = 'Globe is sleepy 😴');
    g.setIdle(true);
    previewQuiz(quiz);
    go.disabled = false;
    label();
    if (!isTouch()) go.focus({ preventScroll: true });
  });
  go.addEventListener('click', begin);
}

function guestHint(what: string): string {
  if (account.me) return '';
  return `<p class="guest-hint" id="guest-hint"><span aria-hidden="true">🔒</span> Playing as a guest.
    <button type="button" class="linklike" data-auth>Sign in</button> to ${what}.</p>`;
}

function bindGuestHint(): void {
  panel.querySelectorAll<HTMLElement>('[data-auth]').forEach((b) =>
    b.addEventListener('click', () => account.openAuth({ reason: 'Your speedrun scores will go on the leaderboard.' }))
  );
}

// --- play ----------------------------------------------------------------------------

function begin(): void {
  if (!globe) return;
  phase = 'countdown';
  named = new Set();
  answers = [];
  combo = bestCombo = 0;
  shownScore = 0;
  runId = null;
  unsavedRun = null;
  swallow = null;
  clearPending();
  quizIds = new Set(quiz.countries.map((c) => c.id));
  states = baseStates(quiz);
  globe.setStates(states);
  globe.setRings([]);
  globe.setMarkers([]);
  globe.setIdle(false);
  flyToQuiz(quiz, 900);
  rememberQuiz(quiz.id);

  // Ask the server for a run now; the countdown gives it time to answer.
  runStart = api
    .startRun(quiz.id)
    .then((r) => (runId = r.runId))
    .catch(() => null);

  renderPlay();
  const input = $<HTMLInputElement>('answer');
  // Focus inside the tap itself, or phones won't open the keyboard.
  input.focus({ preventScroll: true });
  countdown(() => {
    phase = 'play';
    t0 = performance.now();
    lastTick = -1;
    clearInterval(timer);
    timer = window.setInterval(tick, 100);
    tick();
    input.value = '';
    input.placeholder = 'Type a country…';
    input.focus({ preventScroll: true });
  });
}

function countdown(then: () => void): void {
  const el = $('countdown');
  el.hidden = false;
  const steps = ['3', '2', '1', 'Go!'];
  let i = 0;
  const next = () => {
    if (phase !== 'countdown') return void (el.hidden = true);
    if (i === steps.length) {
      el.hidden = true;
      return then();
    }
    el.innerHTML = `<span class="${i === 3 ? 'go' : ''}">${steps[i]}</span>`;
    if (i === 3) {
      sfx.go();
      then();
      setTimeout(() => (el.hidden = true), 550);
      i++;
      return;
    }
    sfx.count();
    i++;
    setTimeout(next, 620);
  };
  next();
}

function renderPlay(): void {
  $('hud').hidden = false;
  $('sr-time').textContent = formatClock(quiz.limitS * 1000);
  $('sr-time').parentElement!.classList.remove('low');
  $('hud-score').textContent = '0';
  $('sr-combo').hidden = true;
  const regions =
    quiz.id === 'world'
      ? `<div class="sr-regions" id="sr-regions">${QUIZZES.filter((q) => q.id !== 'world')
          .map(
            (q) =>
              `<span data-region="${q.id}" title="${q.name}"><i aria-hidden="true">${q.emoji}</i><b>0</b>/${q.countries.length}</span>`
          )
          .join('')}</div>`
      : '';
  render(`
    <div class="sr-head">
      <span class="kicker">${quiz.emoji} ${quiz.name} · Speedrun</span>
      <span class="sr-count fun"><b id="sr-found">0</b> / ${quiz.countries.length}</span>
    </div>
    <div class="sr-progress" aria-hidden="true"><span id="sr-bar"></span></div>
    <form class="answer sr-answer" id="answer-form" autocomplete="off">
      <label class="visually-hidden" for="answer">Country name</label>
      <input id="answer" type="text" placeholder="Get ready…" spellcheck="false" autocapitalize="words"
        autocorrect="off" autocomplete="off" enterkeyhint="done" />
      <span class="sr-badge" id="sr-badge" aria-live="polite"></span>
    </form>
    <div class="sr-recent" id="sr-recent" aria-label="Named so far"></div>
    ${regions}
    <div class="foot">
      <span class="guest-note" id="guest-note"></span>
      <button class="btn secondary small" id="end" type="button">End run</button>
    </div>`);
  updateGuestNote();

  const input = $<HTMLInputElement>('answer');
  input.addEventListener('input', onInput);
  $('answer-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (phase !== 'play') return;
    // Enter isn't needed, but if pressed it settles a name that is waiting ("niger").
    if (pending) {
      const m = matchTyped(pending.text, quizIds, named);
      clearPending();
      act(m, input.value, true);
    } else if (input.value.trim()) {
      shake($('answer-form'));
      sfx.hm();
    }
  });
  let armed = 0;
  const end = $<HTMLButtonElement>('end');
  end.addEventListener('click', () => {
    if (phase !== 'play') return;
    // Two taps, so a stray tap can't end a good run.
    if (!armed) {
      end.textContent = 'Tap again to end';
      end.classList.add('armed');
      armed = window.setTimeout(() => {
        armed = 0;
        if (end.isConnected) {
          end.textContent = 'End run';
          end.classList.remove('armed');
        }
      }, 2500);
      return;
    }
    clearTimeout(armed);
    finish('quit');
  });
}

function updateGuestNote(): void {
  const note = document.getElementById('guest-note');
  if (!note) return;
  note.innerHTML = account.me
    ? `<span aria-hidden="true">🏆</span> ${esc(account.me.username)}`
    : `<span aria-hidden="true">🔒</span> Guest run · <button type="button" class="linklike" data-auth>sign in</button> to save`;
  bindGuestHint();
}

function tick(): void {
  if (phase !== 'play') return;
  const left = quiz.limitS * 1000 - now();
  const el = $('sr-time');
  el.textContent = formatClock(left + 999);
  const low = left <= 10_000;
  el.parentElement!.classList.toggle('low', low);
  const s = Math.ceil(left / 1000);
  if (low && s !== lastTick && s > 0) {
    lastTick = s;
    sfx.tick();
  }
  if (left <= 0) finish('time');
}

function clearPending(): void {
  if (pending) clearTimeout(pending.timer);
  pending = null;
}

function badge(text: string, kind: 'ok' | 'wait' | 'meh' | 'no'): void {
  const b = document.getElementById('sr-badge');
  if (!b) return;
  b.className = `sr-badge ${kind}`;
  b.textContent = text;
  replay(b, 'show');
}

function onInput(): void {
  const input = $<HTMLInputElement>('answer');
  if (phase !== 'play') {
    input.value = '';
    return;
  }
  // Still typing a longer form of the name that just went in ("usa", "united states of america")?
  if (swallow && performance.now() < swallow.until) {
    const tail = swallow.tail + input.value;
    if (continuesName(swallow.typed, tail, swallow.id)) {
      swallow.tail = tail;
      swallow.until = performance.now() + SWALLOW_MS;
      input.value = '';
      return;
    }
    // Not that name after all. If the swallowed letters start another country ("us" + "ar…"
    // → Argentina), give them back; if they were just the end of the long name, drop them.
    if (startsAnyName(tail)) input.value = tail.trimStart();
  }
  swallow = null;
  clearPending();
  const text = input.value;
  const m = matchTyped(text, quizIds, named);
  if (m.kind === 'none' || m.kind === 'other') {
    document.getElementById('sr-badge')?.classList.remove('show');
    return;
  }
  if (m.wait) {
    badge(`${m.country.name}?`, 'wait');
    pending = {
      text,
      timer: window.setTimeout(() => {
        pending = null;
        if (phase === 'play' && input.value === text) act(matchTyped(text, quizIds, named), text, true);
      }, WAIT_MS),
    };
    return;
  }
  act(m, text, false);
}

function act(m: TypedMatch, typed: string, settled: boolean): void {
  const input = $<HTMLInputElement>('answer');
  if (m.kind === 'none' || m.kind === 'other' || (m.wait && !settled)) return;
  input.value = '';
  swallow = { typed, id: m.country.id, tail: '', until: performance.now() + SWALLOW_MS };
  if (m.kind === 'hit') return accept(m.country);
  sfx.nope();
  if (m.kind === 'already') {
    badge(`${m.country.name} ✓ already`, 'meh');
    const chip = document.querySelector<HTMLElement>(`#sr-recent [data-id="${m.country.id}"]`);
    if (chip) replay(chip, 'again');
    globe?.pop(m.country.id);
  } else {
    badge(`Not in ${quiz.name}`, 'no');
    shake($('answer-form'));
  }
}

function accept(c: CountryMeta): void {
  const g = globe!;
  const prev = answers.at(-1)?.t ?? 0;
  // The server rejects inhumanly quick pairs; a paste could produce one, so space them out.
  const t = Math.max(Math.round(now()), prev + minGapMs(c.id) + 1);
  const points = answerPoints(t, prev);
  combo = answers.length && t - prev < COMBO_GAP_MS ? combo + 1 : 0;
  bestCombo = Math.max(bestCombo, combo);
  answers.push({ id: c.id, t });
  named.add(c.id);

  // Globe: it turns green, pops up, ripples, and a "+points" floats off it.
  states[c.id] = 'correct';
  g.setStates(states);
  g.pop(c.id);
  g.burst(c.lat, c.lng, '#3fcf8e', c.small || c.areaKm2 < 40000 ? 1.4 : 1);
  g.floatText(c.lat, c.lng, `+${points}`, combo >= 2 ? 'hot' : '');
  glideToward(c);

  sfx.ding(combo);
  badge(`${c.name} ✓`, 'ok');
  updateProgress(c);
}

/** Gently bring a named country into view without losing the region's framing. */
function glideToward(c: CountryMeta): void {
  const g = globe!;
  const ang = g.angleFromView(c.lat, c.lng);
  const limit = quiz.id === 'world' ? 30 : 22;
  if (ang < limit) return;
  const pov = g.pointOfView();
  // World: go all the way. Regions: only part of the way, so the region stays on screen.
  const f = quiz.id === 'world' ? 1 : 0.55;
  let dLng = c.lng - pov.lng;
  if (dLng > 180) dLng -= 360;
  if (dLng < -180) dLng += 360;
  g.flyTo(pov.lat + (c.lat - pov.lat) * f, pov.lng + dLng * f, pov.altitude, 900, false, 'out');
}

function updateProgress(c: CountryMeta): void {
  const total = quiz.countries.length;
  $('sr-found').textContent = String(named.size);
  $('sr-bar').style.transform = `scaleX(${named.size / total})`;
  replay($('sr-found'), 'bump');

  const recent = $('sr-recent');
  const chip = document.createElement('span');
  chip.dataset.id = c.id;
  chip.textContent = c.name;
  recent.prepend(chip);
  while (recent.children.length > 14) recent.lastElementChild!.remove();

  if (quiz.id === 'world') {
    const r = regionOf(c);
    const el = document.querySelector<HTMLElement>(`#sr-regions [data-region="${r}"]`);
    if (el) {
      const n = quiz.countries.filter((x) => named.has(x.id) && regionOf(x) === r).length;
      el.querySelector('b')!.textContent = String(n);
      el.classList.toggle('done', n === getQuiz(r)!.countries.length);
      replay(el, 'bump');
    }
  }

  // The HUD shows points earned so far; a clear bonus is added on the results card.
  const { base, pace } = scoreRun(quiz, answers);
  const score = base + pace;
  countUp($('hud-score'), shownScore, score, 400);
  shownScore = score;
  replay($('hud-score').parentElement!, 'bump');
  const comboEl = $('sr-combo');
  comboEl.hidden = combo < 2;
  if (combo >= 2) {
    comboEl.textContent = `🔥 ×${combo + 1}`;
    replay(comboEl, 'bump');
  }

  if (named.size === total) finish('clear');
}

// --- results -------------------------------------------------------------------------

let unsavedRun: string | null = null;

function finish(reason: EndReason): void {
  if (phase !== 'play') return;
  phase = 'done';
  clearInterval(timer);
  clearPending();
  const last = answers.at(-1)?.t ?? 0;
  const durationMs = Math.round(
    reason === 'clear' ? last : reason === 'time' ? quiz.limitS * 1000 : Math.min(now(), quiz.limitS * 1000)
  );
  const s = scoreRun(quiz, answers);
  $('sr-time').parentElement!.classList.remove('low');
  $('sr-time').textContent = formatClock(durationMs);
  $('sr-combo').hidden = true;
  $<HTMLInputElement>('answer')?.blur();

  // Reveal: everything missed turns red, and the camera pulls back to show the whole quiz.
  const g = globe!;
  const missed = quiz.countries.filter((c) => !named.has(c.id));
  for (const c of missed) states[c.id] = 'wrong';
  g.setStates(states);
  setTimeout(() => {
    flyToQuiz(quiz, 1400);
    g.setIdle(true);
  }, 300);

  const isLocalBest = saveLocalBest(quiz.id, { score: s.score, found: s.found });
  const f = s.found / s.total;
  const [icon, title] =
    reason === 'clear'
      ? ['🏆', 'Every single one!']
      : f >= 0.75
        ? ['🌟', 'Geography whiz!']
        : f >= 0.4
          ? ['🧭', 'Great run!']
          : s.found > 0
            ? ['🌱', 'Nice start!']
            : ['🌍', 'Next time!'];
  const kicker = reason === 'clear' ? 'All found!' : reason === 'time' ? 'Time’s up' : 'Run ended';
  const pace = durationMs > 0 ? (s.found / (durationMs / 60000)).toFixed(1) : '0';

  render(`
    <span class="kicker primary">🏁 ${quiz.emoji} ${quiz.name} · ${kicker}</span>
    <div class="final-head">
      <h2>${icon} ${title}</h2>
      <div class="big-score"><span id="final-score">0</span></div>
    </div>
    <div class="stats">
      <div><b>${s.found}<small>/${s.total}</small></b><span>Found</span></div>
      <div><b>${formatClock(durationMs)}</b><span>Time</span></div>
      <div><b>${pace}</b><span>Per min</span></div>
      <div><b>×${bestCombo + 1}</b><span>Best combo</span></div>
    </div>
    <table class="breakdown">
      <tr><td>Countries <span class="muted">· ${s.found} × 100</span></td><td>${fmt(s.base)}</td></tr>
      <tr><td>Pace bonus ✨</td><td>+${fmt(s.pace)}</td></tr>
      ${s.clear ? `<tr><td>Clear bonus 🏆</td><td>+${fmt(s.clear)}</td></tr>` : ''}
      <tr class="total"><td>Score</td><td>${fmt(s.score)}</td></tr>
    </table>
    <div class="sr-save" id="sr-save" aria-live="polite">${isLocalBest && !account.me && s.found ? '<p>⭐ New personal best on this device!</p>' : ''}</div>
    ${
      missed.length
        ? `<details class="sr-missed"><summary>Missed ${missed.length} · tap one to see it</summary>
            <div class="sr-chips">${missed.map((c) => `<button type="button" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div>
          </details>`
        : ''
    }
    <div class="row">
      <button class="btn" id="again">Play again ↻</button>
      <button class="btn secondary" id="menu">Quizzes</button>
    </div>
    <p class="sr-board-link"><a href="/leaderboard/?quiz=${quiz.id}">See the ${esc(quiz.name)} leaderboard →</a></p>`);

  countUp($('final-score'), 0, s.score, 1100);
  if (reason === 'clear' || f >= 0.75) {
    sfx.fanfare();
    confetti(reason === 'clear' ? 80 : 50);
  } else sfx.fanfare();

  $('again').addEventListener('click', begin);
  $('menu').addEventListener('click', () => {
    g.setStates(baseStates(quiz));
    showMenu();
  });
  panel.querySelector('.sr-chips')?.addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset.id;
    const c = id ? quiz.countries.find((x) => x.id === id) : null;
    if (!c) return;
    g.setIdle(false);
    g.setRings([{ lat: c.lat, lng: c.lng }]);
    g.pop(c.id);
    g.flyTo(c.lat, c.lng, Math.max(0.9, Math.min(2.2, 0.75 + Math.sqrt(c.areaKm2) / 1800)) * g.frameScale(), 1000);
  });

  if (s.found === 0) return void saveStatus('<p class="muted">Name at least one country to get on the leaderboard.</p>');
  void submit(durationMs);
}

function saveStatus(html: string): void {
  const el = document.getElementById('sr-save');
  if (!el) return;
  el.innerHTML = html;
  replay(el, 'pop');
  bindGuestHint();
}

async function submit(durationMs: number): Promise<void> {
  const signedIn = !!account.me;
  if (signedIn) saveStatus('<p class="muted">Saving to the leaderboard…</p>');
  const id = await Promise.race([runStart, new Promise<null>((r) => setTimeout(() => r(null), 4000))]);
  if (!id) {
    if (signedIn) saveStatus('<p class="muted">😕 Couldn’t reach the leaderboard when this run started, so it can’t be saved.</p>');
    else saveStatus(guestSave(false));
    return;
  }
  try {
    const res = await api.finishRun(id, answers, durationMs);
    if (res.saved) return showSaved(res);
    unsavedRun = id;
    // Logged in from the header during the run: save it straight away.
    if (account.me) return void claim();
    saveStatus(guestSave(true));
  } catch (e) {
    const msg = e instanceof ApiError ? e.message : 'Something went wrong';
    saveStatus(`<p class="muted">😕 Couldn’t save: ${esc(msg)} <button type="button" class="linklike" id="retry">Try again</button></p>`);
    document.getElementById('retry')?.addEventListener('click', () => submit(durationMs));
  }
}

function guestSave(canClaim: boolean): string {
  if (!canClaim)
    return '<p class="guest-hint"><span aria-hidden="true">🔒</span> Guest run. <button type="button" class="linklike" data-auth>Sign in</button> before your next run to get on the leaderboard.</p>';
  return `<div class="sr-claim">
      <p><span aria-hidden="true">🔒</span> Guest run, so it’s not on the leaderboard yet.</p>
      <button class="btn small" type="button" id="claim">Save my score</button>
    </div>`;
}

function showSaved(res: FinishedRun): void {
  unsavedRun = null;
  void account.refresh();
  // Back from signing in, the card has no score yet: fill it in.
  const stats = document.getElementById('resume-stats');
  if (stats) {
    panel.querySelector('.final-head')!.innerHTML = `<h2>🏆 Saved!</h2><div class="big-score"><span>${fmt(res.score)}</span></div>`;
    stats.outerHTML = `<div class="stats">
      <div><b>${res.found}<small>/${res.total}</small></b><span>Found</span></div>
      <div><b>${formatClock(res.durationMs)}</b><span>Time</span></div>
    </div>`;
  }
  const rank = res.rank ? `#${res.rank} on the ${esc(quiz.name)} leaderboard` : 'Saved to the leaderboard';
  saveStatus(
    `<p class="sr-saved">🏆 <b>${rank}</b>${res.newBest ? ' · <span class="new-best">New best!</span>' : ''}</p>`
  );
  if (res.newBest && res.rank && res.rank <= 3) confetti(30);
}

async function claim(): Promise<void> {
  const id = unsavedRun;
  if (!id) return;
  if (!account.me) {
    // Signing in leaves for Google and comes back (resumeClaim); picking a username fires
    // globechan-account, which calls claim() again.
    await account.openAuth({ reason: 'Sign in to put this run on the leaderboard.' });
    return;
  }
  saveStatus('<p class="muted">Saving to the leaderboard…</p>');
  try {
    showSaved(await api.claimRun(id));
  } catch (e) {
    saveStatus(`<p class="muted">😕 Couldn’t save: ${esc(e instanceof ApiError ? e.message : 'Something went wrong')}</p>`);
  }
}

// The claim button is drawn inside saveStatus; listen once on the card.
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('#claim')) void claim();
});
