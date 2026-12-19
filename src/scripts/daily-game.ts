/**
 * Daily game controller: runs the five rounds, scores them, saves progress, and renders
 * the HUD and answer card.
 *
 * Finished days come from localStorage for guests and from the server for signed-in
 * players (so another device shows today as done). The game in progress stays in
 * localStorage for everyone; for a signed-in player it is kept until the server has the
 * finished day, so a reload retries the save.
 */
import { getPuzzle, localDateKey, type Puzzle, type Round } from '../lib/daily';
import { checkAnswer, getCountry, type CountryMeta } from '../lib/countries';
import {
  MAX_ROUND_POINTS,
  NAME_ATTEMPTS,
  SPEED_BONUS_MAX,
  SPEED_WINDOW_S,
  roundEmoji,
  scoreFind,
  scoreName,
  speedFactor,
  type DayRecord,
  type RoundResult,
} from '../lib/scoring';
import { byDate, clearProgress, computeStats, load, recordDay, save, type SaveData } from '../lib/storage';
import { api, ApiError } from '../lib/api';
import { account } from './account';
import { formatKm, shareText } from '../lib/share';
import { cameraAltitudeFor, distanceToFeatureKm } from '../lib/geo';
import type { CountryHit, GameGlobe, HighlightState } from '../lib/globe';
import { sfx } from '../lib/sound';
import { icon } from '../lib/icons';
import { bootGlobe } from './globe-boot';
import { dailyIntroHtml } from './first-cards';
import { $, confetti as burstConfetti, copyText, countUp, esc, fmt, isTouch, pick, render as renderCard, shake, verdict } from './ui';

/** Camera flight before a round's clock starts. */
const FLY_MS = 1100;

const DIFFICULTY = ['', 'Easy', 'Medium', 'Hard'];
const PIP_CLASS: Record<string, string> = { '🟩': 'g', '🟨': 'y', '🟥': 'r' };

let globe: GameGlobe | null = null;
let globeReady: Promise<GameGlobe | null>;
let puzzle: Puzzle;
let data: SaveData;
let today: string;
let results: RoundResult[] = [];
let roundStart = 0;
let timer: number | undefined;
let meterAnim: Animation | null = null;
let panel: HTMLElement;
let shownScore = 0;
/** Finished days: the guest's localStorage history, or the signed-in player's from the server. */
let days: Record<string, DayRecord> = {};
/** Whose days were loaded (null = guest), so a sign-in or sign-out can reload them. */
let loadedFor: string | null | undefined;
/** Set when a signed-in player's past games couldn't be loaded. */
let loadError = false;
let phase: 'loading' | 'intro' | 'play' | 'final' = 'loading';
/** Drops a load that a newer one replaced. */
let loadId = 0;

export function start(): void {
  panel = $('panel-body');
  // A soft click for every button press in the game card.
  panel.addEventListener('pointerdown', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b && !b.disabled) sfx.tap();
  });
  today = localDateKey();
  puzzle = getPuzzle(today);
  data = load();
  $('hud-num').textContent = `#${puzzle.number}`;

  globeReady = bootGlobe({ puzzle }).then((g) => (globe = g));

  // Signing in (picking a username) or out without a reload: show that player's days.
  // Mid-round it waits; finishGame saves to whoever is signed in by then.
  window.addEventListener('globechan-account', () => {
    if (loadedFor !== undefined && phase !== 'play' && (account.me?.username ?? null) !== loadedFor) void loadDays();
  });
  // The first card stays on "Loading…" until we know whose days to show.
  void loadDays();
}

async function loadDays(): Promise<void> {
  const id = ++loadId;
  phase = 'loading';
  await account.ready;
  const player = account.me?.username ?? null;
  let list: Record<string, DayRecord>;
  let failed = false;
  if (player) {
    try {
      list = byDate((await api.dailyDays()).days);
    } catch {
      list = {};
      failed = true;
    }
  } else list = load().days;
  if (id !== loadId) return;
  loadedFor = player;
  loadError = failed;
  days = list;
  data = load();

  results = [];
  const done = days[today];
  if (done) {
    // Finished on another device: a half-played game here no longer matters.
    if (player) clearProgress(today, player);
    results = done.rounds;
    phase = 'final';
    await globeReady;
    if (id === loadId) showFinal(done);
    return;
  }
  const mine = (data.inProgress?.player ?? null) === player;
  if (data.inProgress?.date === today && mine) results = data.inProgress.rounds.slice(0, puzzle.rounds.length);
  // Every round played but not saved (a reload on the last result, or a failed save): finish it now.
  if (results.length === puzzle.rounds.length) {
    phase = 'final';
    await globeReady;
    if (id === loadId) finishGame(false);
    return;
  }
  showIntro();
}

// --- rendering helpers ---------------------------------------------------------

const render = (html: string) => renderCard(panel, html);
const confetti = (count?: number) => burstConfetti($('panel'), count);

// --- HUD ---------------------------------------------------------------------

function updateHud(current: number | null): void {
  $('hud').hidden = false;
  $('pips').innerHTML = puzzle.rounds
    .map((r, i) => {
      const res = results[i];
      const cls = res ? PIP_CLASS[roundEmoji(res)] : i === current ? 'current' : '';
      const label = `Round ${i + 1}: ${r.mode === 'name' ? 'name it' : 'find it'}${res ? `, ${res.points} points` : ''}`;
      return `<li class="${cls}" title="${label}" aria-label="${label}">${i + 1}</li>`;
    })
    .join('');
  const total = results.reduce((s, r) => s + r.points, 0);
  const scoreEl = $('hud-score');
  if (total !== shownScore) {
    countUp(scoreEl, shownScore, total);
    const chip = scoreEl.parentElement!;
    chip.classList.remove('bump');
    void chip.offsetWidth;
    chip.classList.add('bump');
  } else scoreEl.textContent = fmt(total);
  shownScore = total;
}

// --- intro -------------------------------------------------------------------

function showIntro(): void {
  phase = 'intro';
  updateHud(null);
  const resuming = results.length > 0;
  // The page already shows this card (DailyGame.astro): redraw it in place, no entrance.
  renderCard(panel, dailyIntroHtml(resuming ? `Round ${results.length + 1} is waiting!` : 'Ready, explorer?'), false);
  if (loadError) panel.insertAdjacentHTML('beforeend', `<p class="muted sync-note">${icon('info', 16)} Couldn’t load your past games. You can still play.</p>`);
  const btn = $<HTMLButtonElement>('start');
  globeReady.then((g) => {
    if (phase !== 'intro') return;
    g?.setIdle(true);
    if (!g) {
      btn.textContent = 'The globe couldn’t load';
      return;
    }
    btn.disabled = false;
    btn.innerHTML = `${resuming ? 'Keep going' : 'Let’s go!'} ${icon('arrow')}`;
    if (!isTouch()) btn.focus({ preventScroll: true });
  });
  btn.addEventListener('click', () => beginRound(results.length));
}

// --- rounds ------------------------------------------------------------------

function resetGlobe(): void {
  if (!globe) return;
  globe.setPicking(false);
  globe.setStates({});
  globe.setRings([]);
  globe.setMarkers([]);
  globe.setArcs([]);
}

function startClock(delayMs: number): void {
  roundStart = performance.now() + delayMs;
  clearInterval(timer);
  timer = window.setInterval(tickMeter, 200);
  tickMeter();
  // The bar itself animates on the compositor, so it stays buttery smooth.
  const bar = document.getElementById('meter-bar');
  meterAnim = bar
    ? bar.animate([{ transform: 'scaleX(1)' }, { transform: 'scaleX(0)' }], {
        duration: SPEED_WINDOW_S * 1000,
        delay: delayMs,
        fill: 'both',
      })
    : null;
}
const elapsed = () => Math.max(0, (performance.now() - roundStart) / 1000);
function stopClock(): number {
  clearInterval(timer);
  meterAnim?.pause();
  return Math.round(elapsed() * 10) / 10;
}
function tickMeter(): void {
  const label = document.getElementById('meter-val');
  if (!label) return;
  label.textContent = `+${Math.round(SPEED_BONUS_MAX * speedFactor(elapsed()))}`;
}
/** Speed bonus: icon, shrinking bar and current value on one row. */
const meterHtml = () => `
  <div class="speed" title="Speed bonus">
    ${icon('bolt', 18)}
    <span class="visually-hidden">Speed bonus</span>
    <div class="meter" aria-hidden="true"><span id="meter-bar"></span></div>
    <span class="speed-val" id="meter-val">+${SPEED_BONUS_MAX}</span>
  </div>`;

function beginRound(i: number): void {
  if (!globe) return;
  phase = 'play';
  const round = puzzle.rounds[i];
  resetGlobe();
  globe.setIdle(false);
  sfx.swoosh();
  updateHud(i);
  if (round.mode === 'name') nameRound(round);
  else findRound(round);
}

/** Narrow screens show less of the globe, so the camera pulls back to match (see GameGlobe.frameScale). */
function frameAltitude(areaKm2: number): number {
  return cameraAltitudeFor(areaKm2) * (globe?.frameScale() ?? 1);
}

function needsRing(c: CountryMeta): boolean {
  return c.small || c.areaKm2 < 40000;
}

const kicker = (round: Round, mode: string) =>
  `<span class="kicker">${icon(round.mode === 'name' ? 'eye' : 'pin')} ${mode} <span class="tier t${round.tier}">${DIFFICULTY[round.tier]}</span></span>`;

const hearts = (used: number) =>
  Array.from({ length: NAME_ATTEMPTS }, (_, i) => `<i class="${i < used ? 'used' : ''}"></i>`).join('');

// Rounds 1-3: name the highlighted country.
function nameRound(round: Round): void {
  const g = globe!;
  const target = round.country;
  const wrong: CountryMeta[] = [];
  g.setStates({ [target.id]: 'target' });
  if (needsRing(target)) g.setRings([{ lat: target.lat, lng: target.lng }]);
  g.flyTo(target.lat, target.lng, frameAltitude(target.areaKm2), FLY_MS);

  render(`
    <div class="head-row">
      ${kicker(round, 'Name it')}
      <div class="tries" id="tries" aria-label="${NAME_ATTEMPTS} tries">${hearts(0)}</div>
    </div>
    <h2 class="kb-hide">Name the <span class="target-name">orange</span> country</h2>
    <form class="answer" id="answer-form" autocomplete="off">
      <label class="visually-hidden" for="answer">Country name</label>
      <input id="answer" type="text" placeholder="Type a country…" spellcheck="false" autocapitalize="words"
        autocorrect="off" enterkeyhint="go" />
      <button class="btn enter" id="submit" type="submit">Enter</button>
    </form>
    <div class="wrong-guesses" id="wrong"></div>
    <div class="foot">
      ${meterHtml()}
      <button class="btn secondary small" id="give-up" type="button">Reveal</button>
    </div>`);
  startClock(FLY_MS);

  const input = $<HTMLInputElement>('answer');
  const form = $('answer-form');
  // Straight into typing. On phones this opens the keyboard (we're still inside the tap
  // that started the round); the globe slides up above it, so the country stays in view.
  input.focus({ preventScroll: true });

  const guess = (c: CountryMeta) => {
    if (wrong.includes(c)) {
      sfx.hm();
      shake(form);
      return;
    }
    if (c.id === target.id) return finishName(round, wrong.length + 1);
    wrong.push(c);
    g.setStates({ [target.id]: 'target', ...Object.fromEntries(wrong.map((w) => [w.id, 'wrong' as HighlightState])) });
    $('wrong').innerHTML = wrong.map((w) => `<span>${esc(w.name)}</span>`).join('');
    const left = NAME_ATTEMPTS - wrong.length;
    $('tries').innerHTML = hearts(wrong.length);
    $('tries').setAttribute('aria-label', `${left} ${left === 1 ? 'try' : 'tries'} left`);
    if (left <= 0) return finishName(round, 0);
    shake(form);
    sfx.wrong();
    input.value = '';
    input.focus();
  };

  // Quiz-style: only exact accepted names count, and a name the game doesn't know never costs a try.
  const submit = (raw: string) => {
    const typed = raw.trim();
    if (!typed) {
      shake(form);
      return;
    }
    const r = checkAnswer(typed);
    if (r.kind === 'country') return guess(r.country);
    shake(form);
    sfx.hm();
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submit(input.value);
  });
  $('give-up').addEventListener('click', () => finishName(round, 0));
}

function finishName(round: Round, attempt: number): void {
  const seconds = stopClock();
  const target = round.country;
  const s = scoreName(attempt, seconds);
  const res: RoundResult = { mode: 'name', countryId: target.id, attempt, seconds, ...s };
  // Drop the keyboard: the result is about the globe.
  (document.activeElement as HTMLElement | null)?.blur();
  globe!.setStates({ [target.id]: attempt ? 'correct' : 'wrong' });
  globe!.setPicking(false);
  showRoundResult(
    round,
    res,
    attempt
      ? verdict(
          attempt === 1 ? 'yay' : 'meh',
          icon(attempt === 1 ? 'star' : 'check', 26),
          `${attempt === 1 ? pick(['Yay', 'Woohoo', 'Nailed it']) : 'Got it'}! ${esc(target.name)}`,
          `${attempt === 1 ? 'First try' : `On try ${attempt}`} · ${seconds.toFixed(1)}s`,
          res.points
        )
      : verdict('no', icon('bulb', 26), `It was <span class="target-name">${esc(target.name)}</span>`, esc(target.subregion), 0)
  );
  if (attempt === 1) {
    sfx.correct();
    confetti();
  } else if (attempt) {
    sfx.close();
    confetti(16);
  } else sfx.miss();
}

// Rounds 4-5: find the named country.
function findRound(round: Round): void {
  const g = globe!;
  const target = round.country;
  const pov = g.pointOfView();
  // Start with the whole globe in view, however narrow the screen.
  g.flyTo(pov.lat * 0.5, pov.lng, g.overviewAltitude(2.5), FLY_MS);

  render(`
    ${kicker(round, 'Find it')}
    <h2>Find <span class="target-name">${esc(target.name)}</span></h2>
    <div class="foot">
      ${meterHtml()}
      <button class="btn lilac small" id="confirm" disabled>${icon('pin', 18)} Tap the globe</button>
    </div>
    <p class="muted feedback" id="feedback"></p>`);
  startClock(FLY_MS);

  let hit: CountryHit | null = null;
  const confirm = $<HTMLButtonElement>('confirm');
  g.setPicking(true, (h) => {
    hit = h;
    sfx.pin();
    g.setStates(h.id ? { [h.id]: 'selected' } : {});
    g.setMarkers([{ lat: h.lat, lng: h.lng, color: '#7f93ff' }]);
    confirm.disabled = false;
    confirm.innerHTML = `${icon('check', 18)} Lock it in`;
    // Deliberately no country name here: it would let players hunt by tapping around.
    $('feedback').textContent = h.id ? '' : 'That’s open sea';
  });
  confirm.addEventListener('click', () => hit && finishFind(round, hit));
}

function finishFind(round: Round, hit: CountryHit): void {
  const g = globe!;
  const seconds = stopClock();
  const target = round.country;
  const feature = g.featureById.get(target.id);
  const distanceKm = hit.id === target.id || !feature ? 0 : Math.round(distanceToFeatureKm(feature, hit.lat, hit.lng) * 10) / 10;
  const s = scoreFind(distanceKm, seconds);
  const res: RoundResult = { mode: 'find', countryId: target.id, guessId: hit.id, distanceKm, seconds, ...s };

  g.setPicking(false);
  const states: Record<string, HighlightState> = { [target.id]: distanceKm === 0 ? 'correct' : 'target' };
  if (hit.id && hit.id !== target.id) states[hit.id] = 'wrong';
  g.setStates(states);
  g.setMarkers(distanceKm === 0 ? [] : [{ lat: hit.lat, lng: hit.lng, color: '#f0646e' }]);
  if (distanceKm > 0) g.setArcs([{ startLat: hit.lat, startLng: hit.lng, endLat: target.lat, endLng: target.lng }]);
  if (needsRing(target)) g.setRings([{ lat: target.lat, lng: target.lng }]);
  const alt = Math.max(frameAltitude(target.areaKm2), Math.min(2.6, 0.8 + distanceKm / 2500));
  g.flyTo(target.lat, target.lng, alt, 1000);

  const guessName = hit.id ? safeName(hit.id) : 'the open sea';
  const close = s.base >= 400;
  showRoundResult(
    round,
    res,
    distanceKm === 0
      ? verdict('yay', icon('target', 26), `Bullseye! ${esc(target.name)}`, `Found it · ${seconds.toFixed(1)}s`, res.points)
      : verdict(
          close ? 'meh' : 'no',
          icon('pin', 26),
          `${formatKm(distanceKm)} away${close ? ', so close!' : ''}`,
          `You picked ${esc(guessName)} · ${esc(target.name)} is orange`,
          res.points
        )
  );
  if (distanceKm === 0) {
    sfx.correct();
    confetti();
  } else if (close) sfx.close();
  else sfx.miss();
}

function safeName(id: string): string {
  try {
    return getCountry(id).name;
  } catch {
    return id;
  }
}

// --- results -----------------------------------------------------------------

function showRoundResult(round: Round, res: RoundResult, headline: string): void {
  results[round.index] = res;
  data = load();
  const player = account.me?.username;
  data.inProgress = { date: today, rounds: results.slice(), ...(player && { player }) };
  save(data);
  updateHud(round.index);

  const last = round.index === puzzle.rounds.length - 1;
  render(`
    <div class="verdict-wrap">${headline}</div>
    <div class="split">
      <span>${round.mode === 'name' ? 'Answer' : 'Accuracy'} <b>${fmt(res.base)}</b></span>
      <span>Speed bonus <b>+${fmt(res.speedBonus)}</b></span>
    </div>
    <div class="row"><button class="btn" id="next">${last ? 'See my results' : 'Next round'} ${icon('arrow')}</button></div>`);
  const next = $<HTMLButtonElement>('next');
  next.focus({ preventScroll: true });
  next.addEventListener('click', () => (last ? finishGame() : beginRound(round.index + 1)));
}

function finishGame(celebrate = true): void {
  const total = results.reduce((s, r) => s + r.points, 0);
  const rec: DayRecord = { date: today, number: puzzle.number, total, rounds: results.slice(), finishedAt: Date.now() };
  if (account.me) {
    // Shown at once; the in-progress rounds stay in localStorage until the server has them.
    days = { ...days, [today]: rec };
    showFinal(rec, celebrate);
    void upload(rec, account.me.username);
    return;
  }
  data = recordDay(load(), rec);
  save(data);
  days = data.days;
  loadedFor = null;
  showFinal(rec, celebrate);
}

/** Saves a signed-in player's finished day. The first save of a date wins on the server. */
async function upload(rec: DayRecord, player: string): Promise<void> {
  try {
    const stored = await api.saveDaily(rec.date, rec.rounds);
    clearProgress(rec.date, player);
    syncNote(loadError ? 'Couldn’t load your past games, so the stats may be short.' : '');
    // Signed in mid-game: the days shown are a guest's, so load the account's.
    if (loadedFor !== account.me?.username) return void loadDays();
    days = { ...days, [stored.date]: stored };
    // Already finished on another device: that game is the one that counts.
    if (stored.total !== rec.total || stored.rounds.some((r, i) => r.points !== rec.rounds[i]?.points)) {
      results = stored.rounds;
      showFinal(stored);
      syncNote('You’d already finished today’s puzzle on another device, so that score counts.');
    }
  } catch (e) {
    const msg = e instanceof ApiError ? e.message : 'Something went wrong';
    syncNote(`Couldn’t save to your account: ${esc(msg)} <button type="button" class="linklike" id="sync-retry">Try again</button>`);
    document.getElementById('sync-retry')?.addEventListener('click', () => {
      syncNote('Saving…');
      void upload(rec, player);
    });
  }
}

/** A small, non-blocking line on the results card. */
function syncNote(html: string): void {
  const el = document.getElementById('sync-note');
  if (el) el.innerHTML = html ? `${icon('info', 16)} <span>${html}</span>` : '';
}

function cheer(total: number, max: number): string {
  const f = total / max;
  if (f >= 0.85) return 'Geography genius!';
  if (f >= 0.65) return 'Super explorer!';
  if (f >= 0.4) return 'Nice adventure!';
  return 'Every explorer starts somewhere!';
}

function showFinal(rec: DayRecord, celebrate = false): void {
  phase = 'final';
  const stats = computeStats(days, today);
  updateHud(null);
  if (globe) {
    resetGlobe();
    const states: Record<string, HighlightState> = {};
    rec.rounds.forEach((r) => {
      const e = roundEmoji(r);
      states[r.countryId] = e === '🟩' ? 'correct' : e === '🟨' ? 'target' : 'wrong';
    });
    globe.setStates(states);
    globe.flyToOverview(20, 10, 1500);
    globe.setIdle(true);
  }

  const max = MAX_ROUND_POINTS * rec.rounds.length;
  const title = cheer(rec.total, max);
  const rows = rec.rounds
    .map((r) => {
      const c = safeName(r.countryId);
      const detail =
        r.mode === 'find' ? (r.distanceKm === 0 ? 'bullseye' : formatKm(r.distanceKm ?? 0)) : r.attempt ? `try ${r.attempt}` : 'missed';
      return `<tr><td><span class="dot ${PIP_CLASS[roundEmoji(r)]}"></span>${esc(c)} <span class="muted">· ${detail}</span></td><td>${fmt(r.points)}</td></tr>`;
    })
    .join('');

  render(`
    <div class="final-head">
      <h2>${title}</h2>
      <div class="big-score"><span id="final-score">0</span> <small>/ ${fmt(max)}</small></div>
    </div>
    <table class="breakdown">${rows}</table>
    <div class="stats">
      <div><b>${stats.played}</b><span>Played</span></div>
      <div><b>${stats.currentStreak}${stats.currentStreak > 1 ? icon('flame', 16) : ''}</b><span>Streak</span></div>
      <div><b>${stats.maxStreak}</b><span>Best streak</span></div>
      <div><b>${fmt(stats.best)}</b><span>Best score</span></div>
    </div>
    <div class="final-actions">
      <div class="next-puzzle" id="next-puzzle">
        <span>Next puzzle</span>
        <b id="countdown">--:--:--</b>
      </div>
      <button class="btn" id="share" aria-live="polite">${icon('share')} Share</button>
    </div>
    <p class="muted sync-note" id="sync-note" role="status">${
      loadError ? `${icon('info', 16)} <span>Couldn’t load your past games, so the stats may be short.</span>` : ''
    }</p>
    <div class="toast" id="toast" role="status"></div>`);
  countUp($('final-score'), 0, rec.total, 1100);
  if (celebrate) {
    sfx.fanfare();
    confetti(60);
  }

  const text = shareText({
    number: rec.number,
    total: rec.total,
    rounds: rec.rounds,
    streak: stats.currentStreak,
    url: location.origin + '/',
  });
  $('share').addEventListener('click', () => copyText(text, $('share'), $('toast')));
  runCountdown();
}

function runCountdown(): void {
  const el = $('countdown');
  const tick = () => {
    if (!el.isConnected) return clearInterval(id);
    const now = new Date();
    const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
    const ms = next.getTime() - now.getTime();
    if (localDateKey(now) !== today) {
      clearInterval(id);
      const box = $('next-puzzle');
      box.classList.add('ready');
      box.innerHTML = `<a href="/">New puzzle ready ${icon('arrow', 18)}</a>`;
      return;
    }
    const h = Math.floor(ms / 3.6e6);
    const m = Math.floor((ms % 3.6e6) / 6e4);
    const s = Math.floor((ms % 6e4) / 1000);
    const pad = (n: number) => String(n).padStart(2, '0');
    el.textContent = `${pad(h)}:${pad(m)}:${pad(s)}`;
    el.setAttribute('aria-label', `${h} hours ${m} minutes`);
  };
  const id = window.setInterval(tick, 1000);
  tick();
}
