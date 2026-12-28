/**
 * Name It and Find It share the countdown, scoring, results and guest claims.
 * The active page determines which quiz ids to use, even for a bookmarked region.
 *
 * Runs are started on the server (when it can be reached) so a finished run can be scored
 * and ranked there. Guests play exactly the same game; they can sign in afterwards to save
 * the run they just played. Signing in goes through a provider and back, so the run to save
 * is remembered in sessionStorage (CLAIM_KEY) and picked up when the page loads again.
 */
import { checkAnswer, type CountryMeta } from '../lib/countries';
import type { FinishedRun } from '../lib/api-types';
import type { GameGlobe, HighlightState } from '../lib/globe';
import { api, ApiError } from '../lib/api';
import {
  QUIZZES_BY_MODE,
  FindQueue,
  POINTS_PER_COUNTRY,
  findPenalty,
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
  type QuizMode,
  type RegionQuizId,
  type RunAnswer,
  type TypedMatch,
} from '../lib/quiz';
import { FlagDeck, FLAG_MAX_TEXT, flagGap, longerFlagName, shuffleFlags, type FlagEvent } from '../lib/flag-quiz';
import type { FlagStage } from './flag-stage';
import { sfx } from '../lib/sound';
import { icon, regionIcon } from '../lib/icons';
import { account } from './account';
import { bootGlobe } from './globe-boot';
import { quizMenuHtml } from './first-cards';
import { $, confetti as burstConfetti, countUp, esc, fmt, gameButtons, reducedMotion, render as renderCard, replay, shake } from './ui';

/** How long a name that starts a longer one ("niger"…) waits for more typing. */
const WAIT_MS = 650;
/** Answers closer together than this keep the combo going. */
const COMBO_GAP_MS = 5000;
/** After a name goes in, keep swallowing a longer form of it for this long. */
const SWALLOW_MS = 1500;
const LOCAL_KEY = 'globechan:blitz';
/** A guest run waiting to be saved while the player signs in. */
const CLAIM_KEY = 'globechan:claim';

type Phase = 'menu' | 'countdown' | 'play' | 'done';
type EndReason = 'clear' | 'time' | 'quit';

let globe: GameGlobe | null = null;
let globeReady: Promise<GameGlobe | null>;
let panel: HTMLElement;

let quizzes: Quiz[];
let quiz: Quiz;
let phase: Phase = 'menu';
let quizIds = new Set<string>();
let named = new Set<string>();
let answers: RunAnswer[] = [];
let states: Record<string, HighlightState> = {};
let t0 = 0;
let timer = 0;
let combo = 0;
let bestCombo = 0;
let findQueue: FindQueue | null = null;
let flagDeck: FlagDeck | null = null;
let flags: typeof import('./flag-stage');
let flagStage: FlagStage | null = null;
let flagEvents: FlagEvent[] = [];
let flagEventTimer = 0;
let shownScore = 0;
let runStart: Promise<string | null> = Promise.resolve(null);
let pending: { timer: number; text: string } | null = null;
let swallow: { typed: string; id: string; tail: string; until: number } | null = null;
let lastTick = -1;
/** Until /api/me answers we don't know whose bests to show, so the menu shows none. */
let accountKnown = false;

const render = (html: string) => renderCard(panel, html);
const confetti = (n?: number) => burstConfetti($('panel'), n);
const now = () => performance.now() - t0;

// --- local bests (guests only: on a shared browser they could be someone else's) ------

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
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ bests, last: quiz.region }));
  } catch {
    /* private mode */
  }
  return true;
}
function lastQuiz(): RegionQuizId | null {
  try {
    return JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}').last ?? null;
  } catch {
    return null;
  }
}
function rememberQuiz(): void {
  try {
    const d = JSON.parse(localStorage.getItem(LOCAL_KEY) ?? '{}');
    localStorage.setItem(LOCAL_KEY, JSON.stringify({ ...d, last: quiz.region }));
  } catch {
    /* private mode */
  }
}

// --- start ---------------------------------------------------------------------------

export function start(): void {
  panel = $('panel-body');
  gameButtons($('game'));
  panel.addEventListener('pointerdown', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b && !b.disabled && !b.classList.contains('quiz-tile')) sfx.tap();
  });
  quizzes = QUIZZES_BY_MODE[$('hud').dataset.mode as QuizMode];
  const region = new URLSearchParams(location.search).get('quiz');
  const last = lastQuiz();
  quiz = quizzes.find((q) => q.region === region) ?? quizzes.find((q) => q.region === last) ?? quizzes[0];
  globeReady = bootGlobe().then(async (g) => {
    if (quiz.mode === 'flag') flags = await import('./flag-stage');
    return (globe = g);
  });

  window.addEventListener('beforeunload', (e) => {
    if (phase === 'play' && answers.length) e.preventDefault();
  });
  // Signing in (or picking a username) mid-game: refresh the hints, and save a finished guest run.
  window.addEventListener('globechan-account', () => {
    if (phase === 'menu') showMenu(false);
    if (phase === 'done' && account.me && unsavedRun) void claim();
  });
  // Leaving for sign-in, from the card or the header: remember a finished guest run.
  window.addEventListener('globechan-before-auth', () => {
    if (phase === 'done' && unsavedRun) stashClaim(unsavedRun);
  });
  // The page already shows the menu (QuizGame.astro): redraw it in place, no entrance.
  showMenu(false);
  // A guest's local bests appear once we know they're a guest (a player's come with the
  // globechan-account event above).
  void account.ready.then(() => {
    accountKnown = true;
    if (phase === 'menu' && !account.me) showMenu(false);
  });
  const stashed = takeClaim();
  if (stashed) void resumeClaim(stashed);
}

// --- saving a guest run across the provider redirect -------------------------------------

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
    if (c && getQuiz(c.quiz)?.mode !== quiz.mode) return null;
    sessionStorage.removeItem(CLAIM_KEY);
    // Sign-in takes seconds; anything older is a tab reopened much later.
    return c && typeof c.id === 'string' && Date.now() - c.at < 3_600_000 ? c : null;
  } catch {
    return null;
  }
}

/** Back from sign-in with a guest run to save: show it on a card and save it once signed in. */
async function resumeClaim(c: StashedClaim): Promise<void> {
  quiz = getQuiz(c.quiz) ?? quiz;
  phase = 'done';
  unsavedRun = c.id;
  render(`
    <span class="kicker primary">${regionIcon(quiz.region, 18)} ${quiz.name}</span>
    <div class="final-head"><h2>Your run</h2></div>
    <div id="resume-stats"></div>
    <div class="sr-save" id="sr-save" aria-live="polite"><p class="muted">One moment…</p></div>
    ${actionsHtml()}`);
  bindActions();
  void globeReady.then((g) => {
    if (g && phase === 'done') previewQuiz(quiz);
  });
  await account.ready;
  if (unsavedRun !== c.id) return;
  if (account.me) return void claim();
  // A new player picks a username first (account.ts opens the picker); saving follows
  // from the globechan-account event. Signed out means sign-in failed or was cancelled.
  saveStatus(guestSave(true));
}

// --- menu ----------------------------------------------------------------------------

function previewQuiz(q: Quiz): void {
  if (!globe) return;
  quizIds = new Set(q.countries.map((c) => c.id));
  states = baseStates(q);
  flagStage?.reset();
  globe.setRings([]);
  globe.setStates(states);
  flyToQuiz(q, 1200);
}

function baseStates(q: Quiz): Record<string, HighlightState> {
  if (q.region === 'world' || !globe) return {};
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
  const best = account.me ? account.me.bests[q.id]?.score : accountKnown ? localBests()[q.id]?.score : undefined;
  return best ? `${icon('star', 12)}${fmt(best)}` : '';
}

function showMenu(animate = true): void {
  phase = 'menu';
  $('hud').hidden = true;
  renderCard(panel, quizMenuHtml(quiz.mode, quiz.region, bestLine), animate);

  const go = $<HTMLButtonElement>('go');
  const label = () => (go.innerHTML = `${icon('bolt')} Start ${quiz.name}`);
  const grid = panel.querySelector<HTMLElement>('.quiz-grid')!;
  // Phones show the quizzes as a swipeable row: bring the chosen one into view.
  const on = grid.querySelector<HTMLElement>('.on');
  if (on) grid.scrollLeft = on.offsetLeft - grid.clientWidth / 2 + on.clientWidth / 2;
  grid.addEventListener('click', (e) => {
    const t = (e.target as HTMLElement).closest<HTMLButtonElement>('.quiz-tile');
    if (!t) return;
    const q = quizzes.find((item) => item.region === t.dataset.quiz)!;
    if (q.id === quiz.id) return;
    sfx.swoosh();
    quiz = q;
    rememberQuiz();
    history.replaceState(null, '', `?quiz=${q.region}`);
    for (const x of panel.querySelectorAll<HTMLElement>('.quiz-tile')) {
      const on = x === t;
      x.classList.toggle('on', on);
      x.setAttribute('aria-pressed', String(on));
    }
    replay(t, 'picked');
    label();
    previewQuiz(q);
  });
  globeReady.then((g) => {
    if (phase !== 'menu') return;
    if (!g) return void (go.textContent = 'The globe couldn’t load');
    g.setIdle(true);
    previewQuiz(quiz);
    go.disabled = false;
    label();
  });
  go.addEventListener('click', begin);
}

function bindGuestHint(): void {
  panel.querySelectorAll<HTMLElement>('[data-auth]').forEach((b) => b.addEventListener('click', () => account.openAuth()));
}

// --- play ----------------------------------------------------------------------------

function begin(): void {
  if (!globe) return;
  phase = 'countdown';
  named = new Set();
  findQueue = quiz.mode === 'find' ? new FindQueue(quiz) : null;
  flagStage?.reset();
  flagDeck = null;
  flagEvents = [];
  answers = [];
  combo = bestCombo = 0;
  shownScore = 0;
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
  rememberQuiz();

  // Flag It starts its countdown after the server creates the deck so the server
  // can account for all of it. The other quizzes keep their concurrent startup.
  const started = api.startRun(quiz.id).catch(() => null);
  runStart = started.then((r) => r?.runId ?? null);

  renderPlay();
  const input = panel.querySelector<HTMLInputElement>('#answer');
  // Focus inside the tap itself, or phones won't open the keyboard.
  input?.focus({ preventScroll: true });
  const go = () => {
    if (quiz.mode === 'flag') {
      flagStage!.show(flagDeck!.prompt, flagDeck!.following);
      updateFlagControls();
    }
    phase = 'play';
    t0 = performance.now();
    lastTick = -1;
    clearInterval(timer);
    timer = window.setInterval(tick, 100);
    tick();
    if (!input) return startFinding();
    input.value = '';
    input.placeholder = 'Type a country…';
    input.focus({ preventScroll: true });
  };
  if (quiz.mode === 'flag') {
    void started.then((run) => {
      const order = run?.order;
      if (!order) runStart = Promise.resolve(null);
      flagDeck = new FlagDeck(quiz, order ?? shuffleFlags(quiz, (length) => Math.floor(Math.random() * length)));
      flagStage!.prepare(flagDeck.prompt!);
      countdown(go, () => flagStage!.reach());
    });
  } else countdown(go);
}

/** Race start: three lights and beeps, then "Go!" (the run starts on the go). */
function countdown(then: () => void, onOne?: () => void): void {
  const el = $('countdown');
  const lights = [...el.querySelectorAll('.lights i')];
  const lightsBox = el.querySelector('.lights')!;
  const num = $('count-num');
  lights.forEach((l) => l.classList.remove('on'));
  lightsBox.classList.remove('go');
  num.textContent = '';
  el.hidden = false;
  let i = 0;
  const next = () => {
    if (phase !== 'countdown') return void (el.hidden = true);
    const go = i === 3;
    num.textContent = go ? 'Go!' : String(3 - i);
    num.className = `count-num fun${go ? ' go' : ''}`;
    replay(num, 'tick');
    if (go) {
      lightsBox.classList.add('go');
      sfx.go();
      then();
      setTimeout(() => (el.hidden = true), 700);
      return;
    }
    if (i === 2) onOne?.();
    lights[i].classList.add('on');
    sfx.count();
    i++;
    setTimeout(next, 800);
  };
  // A beat before the first light, so the camera has settled.
  setTimeout(next, 350);
}

function renderPlay(): void {
  $('hud').hidden = false;
  $('sr-time').textContent = formatClock(quiz.limitS * 1000);
  $('sr-time').parentElement!.classList.remove('low');
  $('hud-score').textContent = '0';
  $('sr-found').textContent = '0';
  $('sr-total').textContent = String(quiz.countries.length);
  $('sr-combo').hidden = true;
  const regions =
    quiz.region === 'world'
      ? `<div class="sr-regions" id="sr-regions">${QUIZZES.filter((q) => q.id !== 'world')
          .map(
            (q) =>
              `<span data-region="${q.id}" title="${q.name}">${regionIcon(q.region, 18)}<span><b>0</b>/${q.countries.length}</span></span>`
          )
          .join('')}</div>`
      : '';
  const find = quiz.mode === 'find';
  const flag = quiz.mode === 'flag';
  const prompt = find ? `
    <div class="sr-find">
      <div class="sr-question">
        <span class="sr-instruction">${icon('pin', 16)} Find on the globe</span>
        <h2 class="target-name" id="prompt" aria-live="polite">Get ready…</h2>
      </div>
      <div class="sr-controls">
        <button class="btn secondary small" id="end" type="button">End</button>
        <span id="sr-value" aria-live="polite"></span>
        <button class="btn lilac small" id="skip" type="button" data-enter aria-keyshortcuts="Enter" disabled>Skip <kbd>↵</kbd></button>
      </div>
    </div>` : `
    <form class="answer sr-answer" id="answer-form" autocomplete="off">
      <label class="visually-hidden" for="answer">Country name</label>
      <input id="answer" type="text" placeholder="${flag ? '' : 'Get ready…'}" spellcheck="false" autocapitalize="words"
        autocorrect="off" autocomplete="off" enterkeyhint="done"${flag ? ` maxlength="${FLAG_MAX_TEXT}"` : ''} />
      <span class="sr-badge" id="sr-badge" aria-live="polite"></span>
    </form>`;
  render(`
    <div class="sr-progress" aria-hidden="true"><span id="sr-bar"></span></div>
    ${flag ? flags.flagStageHtml() : ''}
    ${prompt}
    ${flag ? `<div class="fi-controls"><button class="btn secondary small" id="end" type="button">End</button><span id="fi-points">100 pts + speed</span><button class="btn lilac small" id="skip" type="button" disabled>Skip</button></div>` : find ? '' : `<div class="foot">
      <div class="sr-recent" id="sr-recent" aria-label="Recent answers"
        data-hint="Just type: no Enter needed"></div>
      <button class="btn secondary small" id="end" type="button">End</button>
    </div>`}
    ${flag ? '' : regions}`);

  if (!find) bindTyping();
  if (flag) {
    flagStage = new flags.FlagStage($('fi-stage'), globe!);
    const skip = $<HTMLButtonElement>('skip');
    skip.addEventListener('pointerdown', (e) => e.preventDefault());
    skip.addEventListener('click', skipFlag);
  }
  let armed = 0;
  const end = $<HTMLButtonElement>('end');
  end.addEventListener('click', () => {
    if (phase !== 'play') return;
    // Two taps, so a stray tap can't end a good run.
    if (!armed) {
      end.textContent = 'Tap to end';
      end.classList.add('armed');
      armed = window.setTimeout(() => {
        armed = 0;
        if (end.isConnected) {
          end.textContent = 'End';
          end.classList.remove('armed');
        }
      }, 2500);
      return;
    }
    clearTimeout(armed);
    finish('quit');
  });
}

function startFinding(): void {
  const queue = findQueue!;
  const skip = $<HTMLButtonElement>('skip');
  const value = $('sr-value');
  const updateValue = () => {
    const penalty = findPenalty(queue.targetMistakes);
    value.textContent = `${POINTS_PER_COUNTRY - penalty} pts + speed`;
    value.classList.toggle('reduced', penalty > 0);
  };
  const next = () => {
    if (!queue.target) return;
    $('prompt').textContent = queue.target.name;
    skip.disabled = !queue.canSkip;
    updateValue();
  };
  next();
  skip.addEventListener('click', () => {
    queue.skip();
    next();
  });
  globe!.setPicking(true, ({ id, lat, lng }) => {
    if (phase !== 'play') return;
    if (now() >= quiz.limitS * 1000) return finish('time');
    const before = queue.targetMistakes;
    const hit = queue.pick(id);
    if (hit) {
      next();
      accept(hit, before);
      return;
    }
    if (before === queue.targetMistakes) {
      globe!.floatText(lat, lng, id ? 'Already found' : 'Open sea', 'neutral', 850);
      return;
    }
    // Combo counts links between consecutive hits. The next hit starts at ×1.
    combo = -1;
    $('sr-combo').hidden = true;
    const cost = findPenalty(queue.targetMistakes) - findPenalty(before);
    sfx.nope();
    globe!.floatText(lat, lng, cost ? `−${cost}` : 'Try again', 'miss', 950);
    updateValue();
  });
}

function bindTyping(): void {
  const input = $<HTMLInputElement>('answer');
  input.addEventListener('input', (e) => {
    if (flagDeck && (e as InputEvent).isComposing) return;
    onInput();
  });
  if (quiz.mode === 'flag') input.addEventListener('compositionend', onInput);
  $('answer-form').addEventListener('submit', (e) => {
    e.preventDefault();
    if (phase !== 'play') return;
    if (flagDeck) {
      clearPending();
      if (input.value.trim()) submitFlagGuess(input.value);
      return;
    }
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
  if (flagDeck) {
    clearTimeout(flagEventTimer);
    const match = checkAnswer(text);
    if (match.kind === 'none') {
      $('sr-badge').classList.remove('show');
      return;
    }
    if (longerFlagName(text, match.country)) {
      badge(`${match.country.name}?`, 'wait');
      // A possible prefix of the answer must never become a wrong guess on its own.
      if (match.country.id === flagDeck.prompt?.id) {
        pending = { text, timer: window.setTimeout(() => {
          pending = null;
          if (phase === 'play' && input.value === text) submitFlagGuess(text);
        }, WAIT_MS) };
      }
    } else submitFlagGuess(text);
    return;
  }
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
    badge(`${m.country.name}: got it already`, 'meh');
    const chip = document.querySelector<HTMLElement>(`#sr-recent [data-id="${m.country.id}"]`);
    if (chip) replay(chip, 'again');
    globe?.pop(m.country.id);
  } else {
    badge(`Not in ${quiz.name}`, 'no');
    shake($('answer-form'));
  }
}

function updateFlagControls(): void {
  const deck = flagDeck!;
  $<HTMLButtonElement>('skip').disabled = !deck.canSkip;
  const remaining = POINTS_PER_COUNTRY - findPenalty(deck.targetMistakes);
  $('fi-points').textContent = `${remaining} pts + speed`;
  $('fi-points').classList.toggle('reduced', remaining < POINTS_PER_COUNTRY);
}

function skipFlag(): void {
  const deck = flagDeck;
  const t = Math.round(now());
  if (phase !== 'play' || !deck?.canSkip || t - (flagEvents.at(-1)?.t ?? 0) < flagGap()) return;
  if (t >= quiz.limitS * 1000) return finish('time');
  clearPending();
  clearTimeout(flagEventTimer);
  const input = $<HTMLInputElement>('answer');
  input.value = '';
  input.focus({ preventScroll: true });
  swallow = null;
  deck.skip();
  flagEvents.push({ t, skip: true });
  flagStage!.show(deck.prompt, deck.following);
  updateFlagControls();
  badge('Flag moved to the back', 'meh');
}

function submitFlagGuess(text: string): void {
  const deck = flagDeck;
  if (!deck?.prompt || phase !== 'play' || !flagStage?.ready) return;
  const input = $<HTMLInputElement>('answer');
  const match = checkAnswer(text);
  if (match.kind === 'none') {
    badge('Type a country name', 'meh');
    return;
  }
  const t = Math.round(now());
  if (t >= quiz.limitS * 1000) return finish('time');
  const wait = (flagEvents.at(-1)?.t ?? 0) + flagGap(text) - t;
  clearTimeout(flagEventTimer);
  if (wait > 0) {
    flagEventTimer = window.setTimeout(() => {
      if (input.value === text) submitFlagGuess(text);
    }, wait);
    return;
  }
  const result = deck.guess(text, t)!;
  flagEvents.push({ t, guess: text });
  input.value = '';
  swallow = { typed: text, id: match.country.id, tail: '', until: performance.now() + SWALLOW_MS };
  if (result.kind === 'wrong') {
    combo = -1;
    $('sr-combo').hidden = true;
    updateFlagControls();
    flagStage!.wrong();
    badge('Try again', 'no');
    sfx.nope();
    return;
  }
  flagStage!.correct(result.country);
  flagStage!.show(deck.prompt, deck.following);
  updateFlagControls();
  accept(result.country, result.answer.mistakes, t);
}

function accept(c: CountryMeta, mistakes = 0, flagTime?: number): void {
  const elapsed = now();
  if (flagTime === undefined && elapsed >= quiz.limitS * 1000) return finish('time');
  const g = globe!;
  const prev = answers.at(-1)?.t ?? 0;
  // The server rejects inhumanly quick pairs; a paste could produce one, so space them out.
  const t = flagTime ?? Math.max(Math.round(elapsed), prev + minGapMs(c.id, quiz.mode) + 1);
  const points = answerPoints(t, prev, mistakes);
  combo = answers.length && t - prev < COMBO_GAP_MS ? combo + 1 : 0;
  bestCombo = Math.max(bestCombo, combo);
  answers.push(mistakes ? { id: c.id, t, mistakes } : { id: c.id, t });
  named.add(c.id);

  // Globe: it turns green, pops up, ripples, and a "+points" floats off it.
  states[c.id] = 'correct';
  g.setStates(states);
  if (!flagDeck || !reducedMotion()) {
    g.pop(c.id);
    g.burst(c.lat, c.lng, '#3fcf8e', c.small || c.areaKm2 < 40000 ? 1.4 : 1);
    g.floatText(c.lat, c.lng, `+${points}`, combo >= 2 ? 'hot' : '');
  }
  if (quiz.mode === 'name') glideToward(c);

  sfx.ding(combo);
  badge(c.name, 'ok');
  updateProgress(c);
}

/** Gently bring a named country into view without losing the region's framing. */
function glideToward(c: CountryMeta): void {
  const g = globe!;
  const ang = g.angleFromView(c.lat, c.lng);
  const limit = quiz.region === 'world' ? 30 : 22;
  if (ang < limit) return;
  const pov = g.pointOfView();
  // World: go all the way. Regions: only part of the way, so the region stays on screen.
  const f = quiz.region === 'world' ? 1 : 0.55;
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

  if (!findQueue && !flagDeck) {
    const recent = $('sr-recent');
    const chip = document.createElement('span');
    chip.dataset.id = c.id;
    chip.textContent = c.name;
    recent.prepend(chip);
    while (recent.children.length > 14) recent.lastElementChild!.remove();
  }

  if (!flagDeck && quiz.region === 'world') {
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
  const { base, penalty, pace } = scoreRun(quiz, answers);
  const score = base - penalty + pace;
  countUp($('hud-score'), shownScore, score, 400);
  shownScore = score;
  replay($('hud-score').parentElement!, 'bump');
  const comboEl = $('sr-combo');
  comboEl.hidden = combo < 2;
  if (combo >= 2) {
    comboEl.innerHTML = `${icon('flame', 15)}×${combo + 1}`;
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
  clearTimeout(flagEventTimer);
  flagStage?.landAll();
  const last = flagEvents.at(-1)?.t ?? answers.at(-1)?.t ?? 0;
  const durationMs = Math.round(
    reason === 'clear' ? last : reason === 'time' ? quiz.limitS * 1000 : Math.max(last, Math.min(now(), quiz.limitS * 1000))
  );
  const s = scoreRun(quiz, answers);
  $('sr-time').parentElement!.classList.remove('low');
  $('sr-time').textContent = formatClock(durationMs);
  $('sr-combo').hidden = true;
  // The results card shows all of it, bigger.
  $('hud').hidden = true;
  // Drop the phone keyboard: the results and the globe need the room now.
  $<HTMLInputElement>('answer')?.blur();

  // Reveal: everything missed turns red, and the camera pulls back to show the whole quiz.
  const g = globe!;
  g.setPicking(false);
  const missed = quiz.countries.filter((c) => !named.has(c.id));
  for (const c of missed) states[c.id] = 'wrong';
  g.setStates(states);
  setTimeout(() => {
    if (phase !== 'done') return;
    flyToQuiz(quiz, 1400);
    g.setIdle(true);
  }, 300);

  const isLocalBest = !account.me && saveLocalBest(quiz.id, { score: s.score, found: s.found });
  const f = s.found / s.total;
  const title =
    reason === 'clear'
      ? 'Every single one!'
      : f >= 0.75
        ? 'Geography whiz!'
        : f >= 0.4
          ? 'Great run!'
          : s.found > 0
            ? 'Nice start!'
            : 'Next time!';
  const kicker = reason === 'clear' ? 'All found' : reason === 'time' ? 'Time’s up' : 'Run ended';
  const mistakes = findQueue?.mistakes ?? 0;
  const attempts = s.found + mistakes;
  const accuracy = attempts ? Math.round(100 * s.found / attempts) + '%' : '—';
  const pace = durationMs > 0 ? (s.found / (durationMs / 60000)).toFixed(1) : '0';

  render(`
    <span class="kicker primary">${regionIcon(quiz.region, 18)} ${quiz.name} · ${kicker}</span>
    <div class="final-head">
      <h2>${title}</h2>
      <div class="big-score"><span id="final-score">0</span></div>
    </div>
    <div class="stats${findQueue ? ' sr-find-stats' : ''}">
      ${findQueue ? `<div><b>${accuracy}</b><span>Accuracy</span></div>
      <div><b>${mistakes}</b><span>Mistakes</span></div>` : ''}
      <div><b>${s.found}<small>/${s.total}</small></b><span>Found</span></div>
      <div><b>${formatClock(durationMs)}</b><span>Time</span></div>
      <div><b>${pace}</b><span>Per min</span></div>
      <div><b>×${bestCombo + 1}</b><span>Best combo</span></div>
    </div>
    <div class="split sr-split">
      <span>Countries <b>${fmt(s.base)}</b></span>
      ${s.penalty ? `<span>Misses <b>−${fmt(s.penalty)}</b></span>` : ''}
      <span>Pace <b>+${fmt(s.pace)}</b></span>
      ${s.clear ? `<span>Clear <b>+${fmt(s.clear)}</b></span>` : ''}
    </div>
    <div class="sr-save" id="sr-save" aria-live="polite">${
      isLocalBest && s.found ? `<p class="sr-saved">${icon('star', 18)} <b>New personal best!</b></p>` : ''
    }</div>
    ${
      missed.length
        ? `<details class="sr-missed"><summary>Missed ${missed.length}</summary>
            <div class="sr-chips">${missed.map((c) => `<button type="button" data-id="${c.id}">${esc(c.name)}</button>`).join('')}</div>
          </details>`
        : ''
    }
    ${actionsHtml()}`);

  countUp($('final-score'), 0, s.score, 1100);
  if (reason === 'clear' || f >= 0.75) {
    sfx.fanfare();
    confetti(reason === 'clear' ? 80 : 50);
  } else sfx.fanfare();

  bindActions();
  panel.querySelector('.sr-chips')?.addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-id]')?.dataset.id;
    const c = id ? quiz.countries.find((x) => x.id === id) : null;
    if (!c) return;
    g.setIdle(false);
    g.setRings([{ lat: c.lat, lng: c.lng }]);
    g.pop(c.id);
    g.flyTo(c.lat, c.lng, Math.max(0.9, Math.min(2.2, 0.75 + Math.sqrt(c.areaKm2) / 1800)) * g.frameScale(), 1000);
  });

  if (s.found === 0) return;
  void submit(durationMs);
}

/** Play again across the card, then the quiz menu and this quiz's board as a matching pair. */
function actionsHtml(): string {
  return `
    <div class="sr-actions">
      <button class="btn" id="again">${icon('replay')} Play again</button>
      <button class="btn secondary" id="menu">${icon('globe', 19)} Quizzes</button>
      <a class="btn secondary sr-board" href="/leaderboard/?quiz=${quiz.id}"
        aria-label="${esc(quiz.name)} leaderboard">${icon('trophy', 19)} Leaderboard</a>
    </div>`;
}

function bindActions(): void {
  $('again').addEventListener('click', begin);
  $('menu').addEventListener('click', () => {
    globe?.setStates(baseStates(quiz));
    showMenu();
  });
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
  // A quick replay can replace the active run while this one is still saving.
  const completed = answers;
  const events = quiz.mode === 'flag' ? flagEvents : null;
  const id = await Promise.race([runStart, new Promise<null>((r) => setTimeout(() => r(null), 4000))]);
  if (!id) {
    if (completed !== answers) return;
    if (signedIn) saveStatus('<p class="muted">Offline when this run started, so it can’t be saved.</p>');
    else saveStatus(guestSave(false));
    return;
  }
  try {
    const res = await (events ? api.finishFlagRun(id, events, durationMs) : api.finishRun(id, completed, durationMs));
    if (completed !== answers) {
      if (res.saved) void account.refresh();
      return;
    }
    if (res.saved) return showSaved(res);
    unsavedRun = id;
    // Logged in from the header during the run: save it straight away.
    if (account.me) return void claim();
    saveStatus(guestSave(true));
  } catch (e) {
    if (completed !== answers) return;
    const msg = e instanceof ApiError ? e.message : 'Something went wrong';
    saveStatus(`<p class="muted">Couldn’t save: ${esc(msg)} <button type="button" class="linklike" id="retry">Try again</button></p>`);
    document.getElementById('retry')?.addEventListener('click', () => submit(durationMs));
  }
}

function guestSave(canClaim: boolean): string {
  if (!canClaim)
    return '<p><button type="button" class="linklike" data-auth>Sign in</button> to put your next run on the leaderboard.</p>';
  return `<div class="sr-claim">
      <p>Not on the leaderboard yet</p>
      <button class="btn small" type="button" id="claim">${icon('trophy', 18)} Save score</button>
    </div>`;
}

function showSaved(res: FinishedRun): void {
  unsavedRun = null;
  void account.refresh();
  // Back from signing in, the card has no score yet: fill it in.
  const stats = document.getElementById('resume-stats');
  if (stats) {
    panel.querySelector('.final-head')!.innerHTML = `<h2>Saved!</h2><div class="big-score"><span>${fmt(res.score)}</span></div>`;
    stats.outerHTML = `<div class="stats">
      <div><b>${res.found}<small>/${res.total}</small></b><span>Found</span></div>
      <div><b>${formatClock(res.durationMs)}</b><span>Time</span></div>
    </div>`;
  }
  const rank = res.rank ? `#${res.rank} on the ${esc(quiz.name)} leaderboard` : 'Saved to the leaderboard';
  saveStatus(
    `<p class="sr-saved">${icon('trophy', 20)} <span><b>${rank}</b>${res.newBest ? ' · <span class="new-best">New best!</span>' : ''}</span></p>`
  );
  if (res.newBest && res.rank && res.rank <= 3) confetti(30);
}

async function claim(): Promise<void> {
  const id = unsavedRun;
  if (!id) return;
  if (!account.me) {
    // Signing in leaves for sign-in and comes back (resumeClaim); picking a username fires
    // globechan-account, which calls claim() again.
    await account.openAuth();
    return;
  }
  saveStatus('<p class="muted">Saving to the leaderboard…</p>');
  try {
    showSaved(await api.claimRun(id));
  } catch (e) {
    saveStatus(`<p class="muted">Couldn’t save: ${esc(e instanceof ApiError ? e.message : 'Something went wrong')}</p>`);
  }
}

// The claim button is drawn inside saveStatus; listen once on the card.
document.addEventListener('click', (e) => {
  if ((e.target as HTMLElement).closest('#claim')) void claim();
});
