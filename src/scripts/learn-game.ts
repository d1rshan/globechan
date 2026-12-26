/**
 * Learn mode controller (docs/learn.md): pick a region and Name / Find / Both, then rounds keep
 * coming until "Stop for today". Each answer updates that country's record for that skill
 * (src/lib/learn.ts), which decides what comes next and fills the passport.
 *
 * Everything is saved in the browser at once (src/lib/learn-storage.ts). A signed-in player's
 * answers also go to the server: on Stop for today, when the page is hidden (a keepalive
 * request), and on the next visit for anything still waiting. A guest's progress is added to
 * the account they sign in to.
 */
import { api, ApiError } from '../lib/api';
import { QUIZZES, getQuiz, type RegionQuizId } from '../lib/quiz';
import { BY_ID, checkAnswer, type CountryMeta } from '../lib/countries';
import { localDateKey } from '../lib/daily';
import { flagCell, flagImg, preloadFlag } from '../lib/flags';
import { cameraAltitudeFor, distanceToFeatureKm } from '../lib/geo';
import type { CountryHit, GameGlobe, HighlightState } from '../lib/globe';
import { icon } from '../lib/icons';
import {
  LEVEL_NAMES,
  answerEvents,
  applyAnswers,
  emptyState,
  formatDuration,
  formatTimer,
  hintFor,
  learnTiles,
  levelRank,
  modeSkills,
  passportEntries,
  passportEntry,
  pickNext,
  recordKey,
  regionPool,
  regionProgress,
  type LearnAnswer,
  type LearnEvent,
  type LearnMode,
  type LearnState,
  type PassportEntry,
  type Pick,
  type Skill,
} from '../lib/learn';
import { guestMergeDone, loadLearn, nextGuestMerge, resumable, saveLearn, storeProgress, RESUME_MS, type LearnSave, type LearnSession } from '../lib/learn-storage';
import { formatKm } from '../lib/share';
import { sfx } from '../lib/sound';
import { account } from './account';
import { learnMenuHtml } from './first-cards';
import { bootGlobe } from './globe-boot';
import { hurryMoments, showMoment } from './learn-moments';
import { levelBar, openPassportDetail, passportHtml, regionChips, showRegion } from './passport';
import { $, PASTEL, confetti as burstConfetti, countUp, esc, gameButtons, pick as pickOne, render as renderCard, replay, shake, verdict } from './ui';

/** Camera flight before a round. */
const FLY_MS = 1000;
/** The timer stops after this long with no input. */
const IDLE_MS = 60_000;
/** Most answers sent in one request (a keepalive body must stay under 64 KB). */
const SYNC_BATCH = 300;

type Phase = 'loading' | 'menu' | 'intro' | 'play' | 'result' | 'summary';

let globe: GameGlobe | null = null;
let globeReady: Promise<GameGlobe | null>;
let panel: HTMLElement;
let phase: Phase = 'loading';
let save: LearnSave;
/** The progress in use: the guest's, or the signed-in player's (`save.account`). */
let state: LearnState = emptyState();
let player: string | null = null;
/** Set once a load has picked whose progress `state` is; until then it's an empty placeholder. */
let loaded = false;
let session: LearnSession | null = null;
let current: Pick | null = null;
/** Set when the hint was opened this round: a right answer then doesn't count as right. */
let hinted = false;
let roundStart = 0;
let lastInput = Date.now();
/** Active time since the last answer, sent with the next one. */
let activeSinceAnswer = 0;
let loadId = 0;
let syncNote = '';

const render = (html: string) => renderCard(panel, html);
const confetti = (n?: number) => burstConfetti($('panel'), n, { colors: PASTEL });
const now = () => Date.now();
const countryName = (id: string) => BY_ID.get(id)?.name ?? id;

// --- start ---------------------------------------------------------------------------

export function start(): void {
  panel = $('panel-body');
  gameButtons($('game'));
  panel.addEventListener('pointerdown', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b && !b.disabled && !b.classList.contains('quiz-tile')) sfx.tap();
  });
  save = loadLearn();
  globeReady = bootGlobe().then((g) => (globe = g));

  // Any tap or key counts as being here, for the timer.
  for (const ev of ['pointerdown', 'keydown', 'wheel']) document.addEventListener(ev, () => (lastInput = Date.now()), { passive: true });
  window.setInterval(tickTimer, 1000);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'hidden') {
      persist();
      void flush(true);
    } else {
      lastInput = Date.now();
      lastTick = Date.now();
      // Away for long enough: that session is over, back to the menu.
      if (session && now() - session.lastAt > RESUME_MS && (phase === 'play' || phase === 'intro' || phase === 'result')) {
        session = save.session = null;
        persist();
        showMenu();
      }
    }
  });
  $('lr-timer').addEventListener('click', () => {
    save.prefs.hideTimer = !save.prefs.hideTimer;
    persist();
    drawTimer();
  });
  $('lr-pass').addEventListener('click', () => openPassport());
  window.addEventListener('globechan-account', () => void loadFor(account.me?.username ?? null));
  void account.ready.then((me) => loadFor(me?.username ?? null));
}

let loading: { who: string | null; done: Promise<void> } | null = null;

/**
 * Loads the progress for whoever is signed in (null = a guest), merging a guest's into an
 * account. account.ready and the account event can both ask for the same player: they share
 * one load, or the guest's progress would be merged (and its counts summed) twice.
 */
function loadFor(who: string | null): Promise<void> {
  if (loading?.who === who) return loading.done;
  if (phase !== 'loading' && who === player) return Promise.resolve();
  const done = load(who);
  loading = { who, done };
  void done.finally(() => {
    if (loading?.done === done) loading = null;
  });
  return done;
}

async function load(who: string | null): Promise<void> {
  const id = ++loadId;
  save = loadLearn();
  player = who;
  syncNote = '';
  if (!who) {
    state = save.guest;
    loaded = true;
  } else {
    // The cached copy first, so the game works offline; then the server's.
    if (save.account?.player !== who) save.account = { player: who, ...emptyState(), pending: [] };
    state = save.account;
    loaded = true;
    try {
      // The account's own unsent answers go before any guest merge: a merge can move the
      // server's records past them, and they'd then be skipped as old. If they can't be sent,
      // this throws and both the queue and the guest's progress wait for the next try.
      if (save.guestMerge || Object.keys(save.guest.records).length) {
        while (save.account?.player === who && save.account.pending.length) {
          await sendBatch(save.account.pending.slice(0, SYNC_BATCH), false);
          if (id !== loadId) return;
        }
      }
      // Guest progress goes in first: a merge sent before whose answer never came (as it was
      // sent, same id), then anything played as a guest since, under a new id.
      let fromServer: LearnState | null = null;
      for (let m = nextGuestMerge(save, () => crypto.randomUUID()); m; m = nextGuestMerge(save, () => crypto.randomUUID())) {
        saveLearn(save);
        fromServer = await api.learnMerge(m.state, m.id);
        if (id !== loadId) return;
        save = loadLearn();
        guestMergeDone(save, m.id);
        saveLearn(save);
      }
      fromServer ??= await api.learn();
      if (id !== loadId) return;
      save = loadLearn();
      const pending = save.account?.player === who ? save.account.pending : [];
      // Answers the server doesn't have yet go on top (it skips any it does have).
      applyAnswers(fromServer, pending);
      save.account = { player: who, ...fromServer, pending };
      state = save.account;
      persist();
      void flush();
    } catch (e) {
      if (id !== loadId) return;
      // Guest progress the server turns away for good would block every later merge: drop it.
      if (e instanceof ApiError && e.status === 422 && save.guestMerge) {
        guestMergeDone(save, save.guestMerge.id);
        saveLearn(save);
      }
      if (!(e instanceof ApiError && e.status === 401)) syncNote = 'Couldn’t reach your account: playing on this device for now.';
    }
  }
  if (id !== loadId) return;
  // A session a guest started carries on into the account they just signed in to.
  if (session && session.player !== who) session.player = who;
  persist();
  updateHud();
  if (phase === 'loading') {
    const s = resumable(save, who, now());
    if (s?.current) {
      session = s;
      s.player = who;
      const c = BY_ID.get(s.current.id);
      await globeReady;
      if (c && globe) return void beginRound({ country: c, skill: s.current.skill, isNew: s.current.isNew });
    }
    save.session = null;
    session = null;
    showMenu();
  } else if (phase === 'menu') showMenu(false);
}

function persist(): void {
  if (session) {
    save.session = session;
  }
  storeProgress(save, loaded ? player : undefined, state);
  saveLearn(save);
}

// --- syncing (signed in) ----------------------------------------------------------------

let flushing = false;
const answerKey = (a: LearnAnswer) => `${recordKey(a.id, a.skill)}:${a.at}`;

/** Sends the answers the server doesn't have yet. `keepalive` as the page is hidden or closed. */
async function flush(keepalive = false): Promise<void> {
  const acc = save.account;
  if (!player || !account.me || acc?.player !== player || !acc.pending.length) return;
  if (flushing && !keepalive) return;
  const batch = acc.pending.slice(0, SYNC_BATCH);
  flushing = !keepalive || flushing;
  try {
    await sendBatch(batch, keepalive);
    if (!keepalive && save.account?.pending.length) {
      flushing = false;
      return flush();
    }
  } catch {
    // Offline or the server is down: the answers stay queued for the next try.
  } finally {
    if (!keepalive) flushing = false;
  }
}

/**
 * Sends one batch of the account's answers and takes it off the queue. Answers turned away
 * for good (bad data, or viewing as someone else) come off too, so they aren't resent forever.
 * Throws when the batch didn't get through, leaving it queued.
 */
async function sendBatch(batch: LearnAnswer[], keepalive: boolean): Promise<void> {
  try {
    await api.learnSync(batch, keepalive);
  } catch (e) {
    if (!(e instanceof ApiError && (e.status === 422 || e.status === 403))) throw e;
  }
  const done = new Set(batch.map(answerKey));
  if (save.account) save.account.pending = save.account.pending.filter((a) => !done.has(answerKey(a)));
  saveLearn(save);
}

// --- status bar and timer ---------------------------------------------------------------

let lastTick = Date.now();

/** Counts active time: the page is visible, a session is on, and there was input in the last minute. */
function tickTimer(): void {
  const t = Date.now();
  const dt = Math.min(t - lastTick, 5000);
  lastTick = t;
  if (!session || document.visibilityState !== 'visible') return;
  if (phase !== 'play' && phase !== 'intro' && phase !== 'result') return;
  const idle = t - lastInput > IDLE_MS;
  $('lr-timer').classList.toggle('paused', idle);
  if (idle) return;
  session.activeMs += dt;
  activeSinceAnswer += dt;
  drawTimer();
}

function drawTimer(): void {
  const btn = $('lr-timer');
  const off = save.prefs.hideTimer;
  btn.classList.toggle('off', off);
  btn.setAttribute('aria-label', off ? 'Show the timer' : `Time learning: ${formatTimer(session?.activeMs ?? 0)}. Tap to hide`);
  $('lr-time').textContent = formatTimer(session?.activeMs ?? 0);
}

function updateHud(): void {
  const entries = passportEntries(state.records, now());
  const { unlocked, total } = regionProgress(entries, 'world');
  $('lr-unlocked').textContent = String(unlocked);
  $('lr-total').textContent = String(total);
  $('lr-pass').setAttribute('aria-label', `Passport: ${unlocked} of ${total} unlocked`);
  $('lr-right').textContent = String(session?.correct ?? 0);
  $('lr-rounds').textContent = String(session?.rounds ?? 0);
  $('lr-score').hidden = !session?.rounds;
  drawTimer();
}

// --- menu ------------------------------------------------------------------------------

function showMenu(animate = true): void {
  phase = 'menu';
  current = null;
  $('hud').hidden = true;
  resetGlobe();
  globe?.setIdle(true);
  const t = now();
  const entries = passportEntries(state.records, t);
  const tiles = learnTiles(entries, Object.values(state.days), localDateKey());
  const progress = `<b>${tiles.unlocked}</b>/${regionPool('world').length}`;
  const html = learnMenuHtml(
    save.prefs.region,
    save.prefs.mode,
    progress,
    (q) => {
      const p = regionProgress(entries, q.region);
      return `${p.unlocked}/${p.total} unlocked`;
    },
    tiles.streak
  );
  if (animate) render(html);
  else renderCard(panel, html, false);
  if (syncNote) panel.firstElementChild!.insertAdjacentHTML('beforeend', `<p class="muted sync-note">${icon('info', 16)} ${esc(syncNote)}</p>`);
  const quiz = getQuiz(save.prefs.region) ?? QUIZZES[0];
  if (globe) flyToRegion(quiz.region, 1200);

  panel.querySelectorAll<HTMLButtonElement>('.quiz-tile').forEach((tile) =>
    tile.addEventListener('click', () => {
      const id = tile.dataset.quiz as RegionQuizId;
      save.prefs.region = id;
      persist();
      panel.querySelectorAll('.quiz-tile').forEach((t) => {
        t.classList.toggle('on', t === tile);
        t.setAttribute('aria-pressed', String(t === tile));
      });
      replay(tile, 'picked');
      sfx.tap();
      if (globe) flyToRegion(id, 900);
    })
  );
  panel.querySelectorAll<HTMLButtonElement>('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      save.prefs.mode = b.dataset.mode as LearnMode;
      persist();
      panel.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    })
  );
  $('lr-passport').addEventListener('click', () => openPassport());
  const go = $<HTMLButtonElement>('go');
  globeReady.then((g) => {
    if (phase !== 'menu' || !go.isConnected) return;
    if (!g) {
      go.textContent = 'The globe couldn’t load';
      return;
    }
    go.disabled = false;
    go.innerHTML = `Start learning ${icon('arrow')}`;
  });
  go.addEventListener('click', startSession);
}

function startSession(): void {
  if (!globe) return;
  const t = now();
  session = {
    player,
    region: save.prefs.region,
    mode: save.prefs.mode,
    startedAt: t,
    lastAt: t,
    activeMs: 0,
    history: [],
    rounds: 0,
    correct: 0,
    met: [],
    unlocked: [],
    stamped: [],
    gold: [],
    ups: [],
    drops: [],
    current: null,
  };
  activeSinceAnswer = 0;
  lastInput = lastTick = Date.now();
  nextRound();
}

// --- rounds ----------------------------------------------------------------------------

function resetGlobe(): void {
  if (!globe) return;
  globe.setPicking(false);
  globe.setStates({});
  globe.setRings([]);
  globe.setMarkers([]);
  globe.setArcs([]);
}

/** Outside a region session, everything else is greyed out so the region stands out. */
function regionStates(): Record<string, HighlightState> {
  if (!globe || !session || session.region === 'world') return {};
  const inside = new Set(regionPool(session.region).map((c) => c.id));
  const out: Record<string, HighlightState> = {};
  for (const id of globe.featureById.keys()) if (!inside.has(id)) out[id] = 'muted';
  return out;
}
const withRegion = (states: Record<string, HighlightState>) => ({ ...regionStates(), ...states });

function flyToRegion(region: RegionQuizId, ms: number): void {
  if (!globe) return;
  const v = (getQuiz(region) ?? QUIZZES[0]).view;
  if (Number.isNaN(v.altitude)) globe.flyToOverview(v.lat, v.lng, ms);
  else globe.flyTo(v.lat, v.lng, v.altitude * globe.frameScale(), ms);
}

const frameAltitude = (c: CountryMeta) => cameraAltitudeFor(c.areaKm2) * (globe?.frameScale() ?? 1);
const needsRing = (c: CountryMeta) => c.small || c.areaKm2 < 40000;

function nextRound(): void {
  if (!session) return showMenu();
  const p = pickNext(regionPool(session.region), modeSkills(session.mode), state.records, session.history, now());
  if (!p) return showMenu();
  beginRound(p);
}

function beginRound(p: Pick): void {
  if (!globe || !session) return;
  current = p;
  hinted = false;
  session.current = { id: p.country.id, skill: p.skill, isNew: p.isNew };
  session.lastAt = now();
  persist();
  $('hud').hidden = false;
  updateHud();
  resetGlobe();
  globe.setIdle(false);
  hurryMoments();
  // A right answer may unlock it: its big flag is then ready without a hitch.
  preloadFlag(p.country.id);
  sfx.swoosh();
  if (p.isNew) meet(p);
  else ask(p);
}

/** A country's first round: the globe flies there, with its flag, name and hint. */
function meet(p: Pick): void {
  phase = 'intro';
  const c = p.country;
  const g = globe!;
  g.setStates(withRegion({ [c.id]: 'target' }));
  if (needsRing(c)) g.setRings([{ lat: c.lat, lng: c.lng }]);
  g.flyTo(c.lat, c.lng, frameAltitude(c), FLY_MS);
  render(`
    <div class="head-row">
      <span class="kicker"><span class="new-badge">${icon('sparkle', 14)} New country</span></span>
    </div>
    <div class="lr-meet">
      ${flagImg(c.id, 'flag', false)}
      <h2>${esc(c.name)}</h2>
      <p class="muted">${esc(c.subregion)}</p>
    </div>
    <p class="lr-hint">${icon('bulb', 18)}<span>${esc(hintFor(c.id))}</span></p>
    <div class="row"><button class="btn" id="quiz-me" data-enter>Quiz me ${icon('arrow')}</button></div>
    ${stopButton()}`);
  $('quiz-me').addEventListener('click', () => {
    resetGlobe();
    ask(p);
  });
  bindStop();
}

const stopButton = () =>
  `<div class="lr-acts"><span></span><button class="btn small lr-stop" type="button" id="stop">${icon('moon', 17)} Stop for today</button></div>`;
function bindStop(): void {
  document.getElementById('stop')?.addEventListener('click', stopForToday);
}

/** The top of a round: the skill (and "New" on a first try), the hint button, this pair's level so far. */
function roundHead(p: Pick): string {
  const rec = state.records[recordKey(p.country.id, p.skill)];
  const view = passportEntry(state.records, p.country.id, now())[p.skill];
  return `
    <div class="head-row lr-head">
      <span class="kicker">${icon(p.skill === 'name' ? 'eye' : 'pin')} ${p.skill === 'name' ? 'Name it' : 'Find it'}${
        p.isNew && !rec ? ' <span class="new-badge">New</span>' : ''
      }</span>
      ${view ? `<span class="lr-lv lv-${view.level}">${LEVEL_NAMES[view.level]}${levelBar(view)}</span>` : ''}
      <button class="lr-hint-btn" type="button" id="hint" aria-label="Show a hint" aria-controls="round-hint" aria-expanded="false">${icon('bulb', 17)}Hint</button>
    </div>`;
}

function bindHint(): void {
  const btn = document.getElementById('hint');
  btn?.addEventListener('click', () => {
    const el = document.getElementById('round-hint');
    if (!el || !el.hidden) return;
    el.hidden = false;
    hinted = true;
    btn.setAttribute('aria-expanded', 'true');
    (btn as HTMLButtonElement).disabled = true;
    (document.getElementById('answer') as HTMLInputElement | null)?.focus({ preventScroll: true });
  });
}

function ask(p: Pick): void {
  phase = 'play';
  roundStart = performance.now();
  if (p.skill === 'name') nameRound(p);
  else findRound(p);
}

const hintHtml = (id: string) => `<p class="lr-hint" id="round-hint" hidden>${icon('bulb', 18)}<span>${esc(hintFor(id))}</span></p>`;

function nameRound(p: Pick): void {
  const g = globe!;
  const c = p.country;
  g.setStates(withRegion({ [c.id]: 'target' }));
  if (needsRing(c)) g.setRings([{ lat: c.lat, lng: c.lng }]);
  g.flyTo(c.lat, c.lng, frameAltitude(c), FLY_MS);
  render(`
    ${roundHead(p)}
    <h2 class="kb-hide">Name the <span class="target-name">orange</span> country</h2>
    <form class="answer" id="answer-form" autocomplete="off">
      <label class="visually-hidden" for="answer">Country name</label>
      <input id="answer" type="text" placeholder="Type a country…" spellcheck="false" autocapitalize="words"
        autocorrect="off" enterkeyhint="go" />
      <button class="btn enter" type="submit">Enter</button>
    </form>
    ${hintHtml(c.id)}
    <div class="lr-acts">
      <button class="btn secondary small" type="button" id="skip">I don’t know</button>
      <button class="btn small lr-stop" type="button" id="stop">${icon('moon', 17)} Stop for today</button>
    </div>`);
  const input = $<HTMLInputElement>('answer');
  const form = $('answer-form');
  // Inside the tap that started the round, so the phone keyboard opens.
  input.focus({ preventScroll: true });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const typed = input.value.trim();
    const r = typed ? checkAnswer(typed) : null;
    // Only exact names count, and a name the game doesn't know costs nothing.
    if (!r || r.kind !== 'country') {
      shake(form);
      sfx.hm();
      return;
    }
    finishName(p, r.country);
  });
  $('skip').addEventListener('click', () => finishName(p, null));
  bindHint();
  bindStop();
}

function finishName(p: Pick, guess: CountryMeta | null): void {
  const c = p.country;
  const right = guess?.id === c.id;
  (document.activeElement as HTMLElement | null)?.blur();
  const states: Record<string, HighlightState> = { [c.id]: right ? 'correct' : 'target' };
  if (guess && !right) states[guess.id] = 'wrong';
  globe!.setStates(withRegion(states));
  const out = record(p, right);
  const title = right
    ? hinted
      ? `Got it, with a hint: ${esc(c.name)}`
      : `${pickOne(['Yes', 'Nice', 'Nailed it'])}! ${esc(c.name)}`
    : `It’s <span class="target-name">${esc(c.name)}</span>`;
  const sub = right ? `${secondsSince()} s` : guess ? `Not ${esc(guess.name)}` : esc(c.subregion);
  showResult(p, out, right, title, sub);
}

function findRound(p: Pick): void {
  const g = globe!;
  const c = p.country;
  g.setStates(withRegion({}));
  flyToRegion(session!.region, FLY_MS);
  render(`
    ${roundHead(p)}
    <h2>Find <span class="target-name">${esc(c.name)}</span></h2>
    <div class="row lr-lock"><button class="btn lilac" id="confirm" disabled>${icon('pin', 18)} Tap the globe</button></div>
    <p class="muted feedback" id="feedback" aria-live="polite"></p>
    ${hintHtml(c.id)}
    <div class="lr-acts">
      <button class="btn secondary small" type="button" id="skip">I don’t know</button>
      <button class="btn small lr-stop" type="button" id="stop">${icon('moon', 17)} Stop for today</button>
    </div>`);
  let hit: CountryHit | null = null;
  const confirm = $<HTMLButtonElement>('confirm');
  g.setPicking(true, (h) => {
    hit = h;
    sfx.pin();
    g.setStates(withRegion(h.id ? { [h.id]: 'selected' } : {}));
    g.setMarkers([{ lat: h.lat, lng: h.lng, color: '#7f93ff' }]);
    confirm.disabled = false;
    confirm.setAttribute('data-enter', '');
    confirm.innerHTML = `${icon('check', 18)} Lock it in`;
    // No country name on a tap: it would turn the round into tap-and-read.
    $('feedback').textContent = h.id ? '' : 'That’s open sea';
  });
  confirm.addEventListener('click', () => hit && finishFind(p, hit));
  $('skip').addEventListener('click', () => finishFind(p, null));
  bindHint();
  bindStop();
}

function finishFind(p: Pick, hit: CountryHit | null): void {
  const g = globe!;
  const c = p.country;
  const right = hit?.id === c.id;
  g.setPicking(false);
  const states: Record<string, HighlightState> = { [c.id]: right ? 'correct' : 'target' };
  if (hit?.id && !right) states[hit.id] = 'wrong';
  g.setStates(withRegion(states));
  const feature = g.featureById.get(c.id);
  const km = hit && !right && feature ? distanceToFeatureKm(feature, hit.lat, hit.lng) : 0;
  g.setMarkers(hit && !right ? [{ lat: hit.lat, lng: hit.lng, color: '#f0646e' }] : []);
  if (hit && !right) g.setArcs([{ startLat: hit.lat, startLng: hit.lng, endLat: c.lat, endLng: c.lng }]);
  if (needsRing(c)) g.setRings([{ lat: c.lat, lng: c.lng }]);
  g.flyTo(c.lat, c.lng, Math.max(frameAltitude(c), Math.min(2.6, 0.8 + km / 2500)), 1000);
  const out = record(p, right);
  const title = right ? (hinted ? `Found it, with a hint` : `${pickOne(['Found it', 'Spot on', 'Yes'])}! ${esc(c.name)}`) : hit ? `${formatKm(km)} away` : `Here’s ${esc(c.name)}`;
  const sub = right ? `${secondsSince()} s` : hit ? `You picked ${hit.id ? esc(countryName(hit.id)) : 'the open sea'} · ${esc(c.name)} is orange` : esc(c.subregion);
  showResult(p, out, right, title, sub);
}

const secondsSince = () => ((performance.now() - roundStart) / 1000).toFixed(1);

interface Outcome {
  before: PassportEntry;
  after: PassportEntry;
  events: LearnEvent[];
  ok: boolean;
}

/** Saves the answer and works out what it changed. A right answer after the hint counts as a miss. */
function record(p: Pick, right: boolean): Outcome {
  const s = session!;
  const id = p.country.id;
  const t = Math.max(now(), (state.records[recordKey(id, p.skill)]?.lastAt ?? 0) + 1);
  const ok = right && !hinted;
  const answer: LearnAnswer = {
    id,
    skill: p.skill,
    ok,
    ms: Math.round(performance.now() - roundStart),
    at: t,
    day: localDateKey(),
    activeMs: Math.round(activeSinceAnswer),
  };
  activeSinceAnswer = 0;
  const before = passportEntry(state.records, id, t);
  applyAnswers(state, [answer]);
  if (player && save.account) save.account.pending.push(answer);
  const after = passportEntry(state.records, id, t);
  const events = answerEvents(before, after, p.skill);

  s.rounds += 1;
  s.correct += ok ? 1 : 0;
  s.history.push({ id, skill: p.skill, ok });
  s.lastAt = t;
  s.current = null;
  if (before.stamp === 'none') s.met.push(id);
  for (const e of events) {
    if (e.kind === 'level') (levelRank(e.to) > levelRank(e.from) ? s.ups : s.drops).push({ id, skill: e.skill, level: e.to });
    else if (e.kind === 'unlock') s.unlocked.push(id);
    else if (e.kind === 'stamp') s.stamped.push(id);
    else s.gold.push(id);
  }
  persist();
  return { before, after, events, ok };
}

/** Right answers in a row this session, counting the one just given. */
function sessionStreak(): number {
  const h = session?.history ?? [];
  let n = 0;
  for (let i = h.length - 1; i >= 0 && h[i].ok; i--) n++;
  return n;
}

function showResult(p: Pick, out: Outcome, right: boolean, title: string, sub: string): void {
  phase = 'result';
  const kind = right ? (out.ok ? 'yay' : 'meh') : 'no';
  const badge = icon(right ? (out.ok ? 'star' : 'bulb') : p.skill === 'name' ? 'bulb' : 'pin', 26);
  const was = out.before[p.skill];
  const is = out.after[p.skill];
  const leveledUp = out.events.some((e) => e.kind === 'level' && levelRank(e.to) > levelRank(e.from));
  const streak = out.ok ? sessionStreak() : 0;
  const chips = [
    leveledUp && is ? `<span class="lr-chip up">${icon('sparkle', 14)} Level up</span>` : '',
    streak >= 3 ? `<span class="lr-chip streak">${icon('flame', 14)} ${streak} in a row</span>` : '',
  ].join('');
  render(`
    <div class="verdict-wrap">${verdict(kind, badge, title, sub)}</div>
    <div class="lr-conf" id="result-conf"><span class="lr-lv-name lv-${is?.level ?? 'new'}">${is ? LEVEL_NAMES[is.level] : ''}</span>${levelBar(was)}${chips}</div>
    ${right ? '' : `<p class="lr-hint">${icon('bulb', 18)}<span>${esc(hintFor(p.country.id))}</span></p>`}
    <div class="row"><button class="btn" id="next" data-enter>Next ${icon('arrow')}</button></div>
    ${stopButton()}`);
  // The bar fills from where it was to where it is now.
  const bar = document.querySelector<HTMLElement>('#result-conf .lv-bar');
  if (bar && is) {
    requestAnimationFrame(() =>
      requestAnimationFrame(() => {
        bar.className = `lv-bar lv-${is.level}`;
        bar.setAttribute('aria-valuenow', String(Math.round(is.confidence * 100)));
        bar.querySelector('i')!.style.setProperty('--p', `${Math.round(is.confidence * 100)}%`);
      })
    );
  }
  $('next').addEventListener('click', nextRound);
  bindStop();
  updateHud();

  if (out.ok) {
    // The chime climbs with the run of right answers.
    sfx.correct(Math.max(0, streak - 1));
    confetti(Math.min(14 + streak * 2, 30));
  } else if (right) sfx.close();
  else sfx.miss();
  celebrate(out.events);
}

// --- progress moments ----------------------------------------------------------------------

/**
 * Unlocked, stamped and gold get a big moment over the globe (just the biggest, if one answer
 * brings several); a level up gets the chip on the card and a chime.
 */
function celebrate(events: LearnEvent[]): void {
  const big = events.filter((e): e is Extract<LearnEvent, { kind: 'unlock' | 'stamp' | 'gold' }> => e.kind !== 'level');
  const top = big.length ? big[big.length - 1] : null;
  if (top) {
    const total = regionPool('world').length;
    const sub =
      top.kind === 'unlock'
        ? `${regionProgress(passportEntries(state.records, now()), 'world').unlocked} / ${total} in your passport`
        : top.kind === 'stamp'
          ? 'Known both ways'
          : 'Mastered both ways';
    // After the right-answer chime has had its moment.
    setTimeout(() => showMoment({ kind: top.kind, id: top.id, sub }), 380);
    return;
  }
  // The level reaching Shaky is what unlocks a country: the moment says it all.
  if (events.some((e) => e.kind === 'level' && levelRank(e.to) > levelRank(e.from))) setTimeout(sfx.levelUp, 420);
}

// --- stopping -----------------------------------------------------------------------------

function stopForToday(): void {
  const s = session;
  session = null;
  save.session = null;
  current = null;
  persist();
  void flush();
  if (!s) return showMenu();
  summary(s);
}

function summary(s: LearnSession): void {
  phase = 'summary';
  $('hud').hidden = true;
  resetGlobe();
  globe?.setIdle(true);
  globe?.flyToOverview(20, 10, 1500);
  let n = 0;
  const flags = (ids: string[]) =>
    `<ul class="lr-sum-flags">${[...new Set(ids)]
      .map((id) => `<li title="${esc(countryName(id))}" style="--i:${n++}">${flagCell(id)}</li>`)
      .join('')}</ul>`;
  const acc = s.rounds ? Math.round((s.correct / s.rounds) * 100) : 0;
  const met = new Set(s.met).size;
  const drops = [...new Map(s.drops.map((d) => [d.id, d])).values()].filter((d) => !s.ups.some((u) => u.id === d.id && u.skill === d.skill));
  render(`
    <div class="final-head"><h2>${s.rounds ? pickOne(['Nice session!', 'Good work today!', 'See you tomorrow!']) : 'See you soon!'}</h2></div>
    <div class="stats lr-summary-stats">
      <div><b>${formatDuration(s.activeMs)}</b><span>Time</span></div>
      <div><b data-count="${s.rounds}">0</b><span>Rounds</span></div>
      <div><b data-count="${acc}" data-suffix="%">0%</b><span>Right</span></div>
      <div><b data-count="${met}">0</b><span>New</span></div>
    </div>
    <div class="lr-sum">
      ${s.unlocked.length ? `<h3>${icon('passport', 18)} Unlocked <small>${new Set(s.unlocked).size}</small></h3>${flags(s.unlocked)}` : ''}
      ${s.stamped.length || s.gold.length ? `<h3>${icon('stamp', 18)} Stamped <small>${new Set([...s.gold, ...s.stamped]).size}</small></h3>${flags([...s.gold, ...s.stamped])}` : ''}
      ${s.ups.length ? `<h3>${icon('sparkle', 18)} ${s.ups.length} level${s.ups.length === 1 ? '' : 's'} up</h3>` : ''}
      ${drops.length ? `<h3>${icon('replay', 18)} Needs practice</h3><p class="needs">${drops.map((d) => esc(countryName(d.id))).join(', ')}</p>` : ''}
    </div>
    <div class="final-actions">
      <button class="btn secondary" id="sum-pass">${icon('passport')} Passport</button>
      <button class="btn" id="again" data-enter>Keep going ${icon('arrow')}</button>
    </div>`);
  panel.querySelectorAll<HTMLElement>('[data-count]').forEach((el, i) =>
    setTimeout(() => countUp(el, 0, Number(el.dataset.count), 650, el.dataset.suffix), 150 + i * 120)
  );
  if (s.rounds) sfx.fanfare();
  $('again').addEventListener('click', () => {
    save.prefs.region = s.region;
    save.prefs.mode = s.mode;
    startSession();
  });
  $('sum-pass').addEventListener('click', () => openPassport());
}

// --- passport ------------------------------------------------------------------------------

/**
 * The passport sheet. Built once per opening (every card, every region): a region chip only
 * hides cards. The globe stops drawing while the sheet covers it.
 */
function openPassport(): void {
  document.querySelector('dialog.passport-dlg')?.remove();
  const d = document.createElement('dialog');
  d.className = 'passport-dlg';
  d.setAttribute('aria-label', 'Passport');
  let region: RegionQuizId = session?.region ?? save.prefs.region;
  const entries = passportEntries(state.records, now());
  const t = learnTiles(entries, Object.values(state.days), localDateKey());
  const total = regionPool('world').length;
  d.innerHTML = `<div class="pp-sheet" tabindex="-1">
    <div class="pp-sheet-head">
      <h2>${icon('passport', 22)} Passport</h2>
      <button class="icon-btn" type="button" data-act="close" aria-label="Close">${icon('close', 22)}</button>
    </div>
    <div class="pp-sum">
      <p class="pp-sum-main"><b>${t.unlocked}</b> / ${total} unlocked</p>
      <span class="pp-meter" aria-hidden="true"><i style="--p:${(t.unlocked / total) * 100}%"></i></span>
      <p class="pp-tags"><span class="pp-tag stamped">${icon('check', 14)} ${t.stamped} stamped</span><span class="pp-tag gold">${icon('star', 14)} ${t.gold} gold</span></p>
    </div>
    ${
      player
        ? ''
        : `<p class="pp-note">${icon('info', 16)}<span>Only in this browser</span><button type="button" class="btn secondary small" data-act="signin">Sign in to keep it</button></p>`
    }
    <div class="quiz-strip" role="radiogroup" aria-label="Region">${regionChips(entries, region)}</div>
    <div class="pp-body">${passportHtml(entries, region)}</div>
  </div>`;
  document.body.appendChild(d);
  d.addEventListener('click', (e) => {
    const el = e.target as HTMLElement;
    if (el === d || el.closest('[data-act=close]')) return d.close();
    if (el.closest('[data-act=signin]')) {
      d.close();
      return void account.openAuth();
    }
    const chip = el.closest<HTMLElement>('[data-region]');
    if (chip) {
      if (chip.dataset.region === region) return;
      region = chip.dataset.region as RegionQuizId;
      sfx.tap();
      return showRegion(d, region);
    }
    const card = el.closest<HTMLElement>('[data-country]');
    if (card) {
      sfx.tap();
      openPassportDetail(passportEntry(state.records, card.dataset.country!, now()));
    }
  });
  d.addEventListener('close', () => {
    globe?.setPaused(false);
    d.remove();
  });
  // Only where the sheet covers the globe (phones): drawing it unseen costs every frame, but on
  // desktop it shows beside the sheet and freezing it looks broken.
  if (!matchMedia('(min-width: 900px)').matches) globe?.setPaused(true);
  d.showModal();
  // Focus the sheet itself, not its close button: no stray focus ring after a tap.
  d.querySelector<HTMLElement>('.pp-sheet')!.focus({ preventScroll: true });
}
