/**
 * Daily game controller: runs the five rounds, scores them, saves progress and the
 * streak in localStorage, and renders the HUD and answer card.
 */
import { getPuzzle, localDateKey, type Puzzle, type Round } from '../lib/daily';
import { autocorrect, getCountry, type CountryMeta } from '../lib/countries';
import {
  MAX_ROUND_POINTS,
  NAME_ATTEMPTS,
  SPEED_BONUS_MAX,
  SPEED_WINDOW_S,
  roundEmoji,
  scoreFind,
  scoreName,
  speedFactor,
  type RoundResult,
} from '../lib/scoring';
import { computeStats, load, recordDay, save, type DayRecord, type SaveData } from '../lib/storage';
import { formatKm, shareText } from '../lib/share';
import { cameraAltitudeFor, distanceToFeatureKm } from '../lib/geo';
import type { CountryHit, GameGlobe, HighlightState } from '../lib/globe';
import { sfx } from '../lib/sound';

/** Camera flight before a round's clock starts. */
const FLY_MS = 1100;
/** How long the autocorrected name stays on screen before the guess is checked. */
const FIX_MS = 520;

const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const fmt = (n: number) => n.toLocaleString('en-US');
const isTouch = () => matchMedia('(pointer: coarse)').matches;
const reducedMotion = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
const pick = <T>(xs: T[]) => xs[Math.floor(Math.random() * xs.length)];
const DIFFICULTY = ['', 'Easy', 'Medium', 'Hard'];
const TIER_ICON = ['', '🌱', '🌷', '🌵'];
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

export function start(): void {
  panel = $('panel');
  // A soft click for every button press in the game card.
  panel.addEventListener('pointerdown', (e) => {
    const b = (e.target as HTMLElement).closest('button');
    if (b && !b.disabled) sfx.tap();
  });
  today = localDateKey();
  puzzle = getPuzzle(today);
  data = load();
  $('hud-num').textContent = `#${puzzle.number}`;

  globeReady = import('../lib/globe')
    .then(({ GameGlobe }) => GameGlobe.create($('globe')))
    .then((g) => {
      globe = g;
      import('./globe-controls').then((m) => m.initGlobeControls(g));
      const loading = $('loading');
      loading.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 300, easing: 'ease-out' }).onfinish = () =>
        loading.remove();
      // Dev-only hook for browser tests; stripped from production builds.
      if (import.meta.env.DEV) Object.assign(window, { __geo: { globe: g, puzzle } });
      return g;
    })
    .catch((err) => {
      console.error(err);
      $('loading').innerHTML =
        '<p class="fun">Oh no, the globe couldn’t start 😕<br><span style="font-size:.9rem">It needs WebGL: try another browser or turn on hardware acceleration.</span></p>';
      return null;
    });

  const done = data.days[today];
  if (done) {
    results = done.rounds;
    globeReady.then(() => showFinal(done));
    return;
  }
  if (data.inProgress?.date === today) results = data.inProgress.rounds.slice(0, puzzle.rounds.length);
  showIntro();
}

// --- rendering helpers ---------------------------------------------------------

/** Swaps the card's content with a soft springy pop. */
function render(html: string): void {
  panel.innerHTML = `<div class="panel-inner">${html}</div>`;
  if (reducedMotion()) return;
  panel.firstElementChild!.animate(
    [
      { opacity: 0, transform: 'translateY(10px) scale(0.97)' },
      { opacity: 1, transform: 'none' },
    ],
    { duration: 380, easing: 'cubic-bezier(0.34, 1.56, 0.64, 1)' }
  );
}

function shake(el: HTMLElement): void {
  el.classList.remove('shake');
  void el.offsetWidth; // restart the animation
  el.classList.add('shake');
}

const CONFETTI = ['#3fbfae', '#7f93ff', '#3fcf8e', '#ffd66e', '#86c0e6', '#ff9a3d'];
function confetti(count = 36): void {
  if (reducedMotion()) return;
  const layer = $('confetti');
  const r = panel.getBoundingClientRect();
  const host = layer.getBoundingClientRect();
  const ox = r.left - host.left + r.width / 2;
  const oy = r.top - host.top + 30;
  for (let i = 0; i < count; i++) {
    const p = document.createElement('i');
    p.style.background = pick(CONFETTI);
    p.style.left = `${ox}px`;
    p.style.top = `${oy}px`;
    if (i % 3 === 0) p.style.borderRadius = '50%';
    layer.appendChild(p);
    const angle = -Math.PI / 2 + (Math.random() - 0.5) * 2.2;
    const v = 160 + Math.random() * 220;
    const dx = Math.cos(angle) * v;
    const dy = Math.sin(angle) * v;
    const spin = (Math.random() - 0.5) * 900;
    p.animate(
      [
        { transform: 'translate(0,0) rotate(0) scale(0.6)', opacity: 1 },
        { transform: `translate(${dx * 0.7}px, ${dy * 0.7}px) rotate(${spin / 2}deg) scale(1)`, opacity: 1, offset: 0.45 },
        { transform: `translate(${dx}px, ${dy + 260}px) rotate(${spin}deg) scale(0.8)`, opacity: 0 },
      ],
      { duration: 1300 + Math.random() * 500, easing: 'cubic-bezier(0.2, 0.6, 0.4, 1)' }
    ).onfinish = () => p.remove();
  }
}

/** Rolls a number up smoothly. */
function countUp(el: HTMLElement, from: number, to: number, ms = 700): void {
  if (reducedMotion() || from === to) {
    el.textContent = fmt(to);
    return;
  }
  const t0 = performance.now();
  const step = (now: number) => {
    const t = Math.min(1, (now - t0) / ms);
    const e = 1 - Math.pow(1 - t, 3);
    el.textContent = fmt(Math.round(from + (to - from) * e));
    if (t < 1 && el.isConnected) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
}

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
  updateHud(null);
  const resuming = results.length > 0;
  render(`
    <span class="kicker primary">🌍 Daily puzzle #${puzzle.number}</span>
    <h2>${resuming ? `Welcome back! Round ${results.length + 1} is waiting.` : 'Ready, explorer? 🧭'}</h2>
    <p class="muted">${resuming ? 'Your progress is saved. Let’s pick up where you left off.' : 'Five countries are hiding on the globe today. Can you spot them all?'}</p>
    <ul class="rules">
      <li><span class="ico">🔍</span><span><b>Rounds 1–3:</b> a country lights up in orange. Type its name!</span></li>
      <li><span class="ico">📍</span><span><b>Rounds 4–5:</b> we say a name, you tap it on the globe.</span></li>
      <li><span class="ico">✨</span><span><b>Be quick:</b> fast answers earn up to +${SPEED_BONUS_MAX} bonus points.</span></li>
    </ul>
    <div class="row"><button class="btn" id="start" disabled>Waking up the globe…</button></div>`);
  const btn = $<HTMLButtonElement>('start');
  globeReady.then((g) => {
    if (!g) {
      btn.textContent = 'Globe is sleepy 😴';
      return;
    }
    btn.disabled = false;
    btn.textContent = resuming ? 'Keep going →' : 'Let’s go! →';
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
const meterHtml = () => `
  <div class="meter" aria-hidden="true"><span id="meter-bar"></span></div>
  <div class="meter-label"><span>✨ speed bonus</span><span id="meter-val">+${SPEED_BONUS_MAX}</span></div>`;

function beginRound(i: number): void {
  if (!globe) return;
  const round = puzzle.rounds[i];
  resetGlobe();
  globe.autoRotate(false);
  sfx.swoosh();
  updateHud(i);
  if (round.mode === 'name') nameRound(round);
  else findRound(round);
}

/** Narrow screens show less of the globe, so pull the camera back a little. */
function frameAltitude(areaKm2: number): number {
  return cameraAltitudeFor(areaKm2) * (window.innerWidth < 600 ? 1.3 : 1);
}

function needsRing(c: CountryMeta): boolean {
  return c.small || c.areaKm2 < 40000;
}

const kicker = (round: Round, mode: string) =>
  `<span class="kicker">Round ${round.index + 1} of 5 · ${mode}</span> <span class="tag">${TIER_ICON[round.tier]} ${DIFFICULTY[round.tier]}</span>`;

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
    ${kicker(round, 'Name it')}
    <h2>${pick(['Which country is this?', 'Know this one?', 'Where are we?'])}</h2>
    <form class="answer" id="answer-form" autocomplete="off">
      <label class="visually-hidden" for="answer">Country name</label>
      <input id="answer" type="text" placeholder="Type a country…" spellcheck="false" autocapitalize="words"
        autocorrect="off" enterkeyhint="go" />
      <button class="btn enter" id="submit" type="submit">Enter ↵</button>
    </form>
    <div class="tries" id="tries">${hearts(0)}<span>· typos are okay, we’ll fix them ✎</span></div>
    <div class="wrong-guesses" id="wrong"></div>
    <p class="muted feedback" id="feedback"></p>
    ${meterHtml()}
    <div class="row"><button class="btn secondary" id="give-up" type="button">Reveal it</button></div>`);
  startClock(FLY_MS);

  const input = $<HTMLInputElement>('answer');
  const feedback = $('feedback');
  const form = $('answer-form');
  let busy = false;
  // On touch screens, opening the keyboard straight away would hide the highlighted country.
  if (!isTouch()) input.focus({ preventScroll: true });

  const say = (html: string) => (feedback.innerHTML = html);

  const guess = (c: CountryMeta) => {
    if (wrong.includes(c)) {
      sfx.hm();
      say(`You already tried ${esc(c.name)} 😉`);
      shake(form);
      return;
    }
    if (c.id === target.id) return finishName(round, wrong.length + 1);
    wrong.push(c);
    g.setStates({ [target.id]: 'target', ...Object.fromEntries(wrong.map((w) => [w.id, 'wrong' as HighlightState])) });
    $('wrong').innerHTML = wrong.map((w) => `<span>${esc(w.name)}</span>`).join('');
    $('tries').innerHTML = `${hearts(wrong.length)}<span>· ${NAME_ATTEMPTS - wrong.length} left</span>`;
    const left = NAME_ATTEMPTS - wrong.length;
    if (left <= 0) return finishName(round, 0);
    shake(form);
    sfx.wrong();
    say(`<span class="bad">Not ${esc(c.name)}!</span> ${pick(['So close… maybe?', 'Try again 💪', 'Keep looking 👀'])}`);
    input.value = '';
    if (!isTouch()) input.focus();
  };

  const submit = (raw: string) => {
    if (busy) return;
    const typed = raw.trim();
    if (!typed) {
      shake(form);
      say('Type a country name first ✍️');
      return;
    }
    const r = autocorrect(typed);
    if (r.kind === 'none') {
      shake(form);
      sfx.hm();
      say(`Hmm, I don’t know “${esc(typed)}” 🤔 Try another spelling? <span class="tag">(no try used)</span>`);
      return;
    }
    if (r.kind === 'other') {
      shake(form);
      sfx.hm();
      say(`${esc(r.country.name)} is a real place, but it isn’t one of the 195 countries in this game. <span class="tag">(no try used)</span>`);
      return;
    }
    if (r.kind === 'ambiguous') {
      sfx.hm();
      say(
        `Did you mean…<div class="choices">${r.options
          .map((c) => `<button type="button" class="chip-btn" data-id="${c.id}">${esc(c.name)}</button>`)
          .join('')}</div>`
      );
      feedback.querySelectorAll<HTMLButtonElement>('.chip-btn').forEach((b) =>
        b.addEventListener('click', () => {
          input.value = getCountry(b.dataset.id!).name;
          submit(input.value);
        })
      );
      return;
    }
    if (r.exact) return guess(r.country);
    // Autocorrect: show the fixed name for a beat, then check it.
    busy = true;
    input.value = r.country.name;
    input.classList.remove('fixed');
    void input.offsetWidth;
    input.classList.add('fixed');
    sfx.fix();
    say(`<span class="fix-note">✎ <s>${esc(typed)}</s> → ${esc(r.country.name)}</span>`);
    setTimeout(() => {
      busy = false;
      if (input.isConnected) {
        input.classList.remove('fixed');
        guess(r.country);
      }
    }, FIX_MS);
  };

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    submit(input.value);
  });
  $('give-up').addEventListener('click', () => finishName(round, 0));
}

function verdict(kind: 'yay' | 'meh' | 'no', icon: string, title: string, sub: string): string {
  return `<div class="verdict"><span class="badge ${kind === 'yay' ? '' : kind}">${icon}</span>
    <div><h2>${title}</h2><p class="muted" style="margin:2px 0 0">${sub}</p></div></div>`;
}

function finishName(round: Round, attempt: number): void {
  const seconds = stopClock();
  const target = round.country;
  const s = scoreName(attempt, seconds);
  const res: RoundResult = { mode: 'name', countryId: target.id, attempt, seconds, ...s };
  globe!.setStates({ [target.id]: attempt ? 'correct' : 'wrong' });
  globe!.setPicking(false);
  showRoundResult(
    round,
    res,
    attempt
      ? verdict(
          attempt === 1 ? 'yay' : 'meh',
          attempt === 1 ? '🎉' : '😊',
          `${attempt === 1 ? pick(['Yay', 'Woohoo', 'Nailed it']) : 'Got it'}! ${esc(target.name)}`,
          `${attempt === 1 ? 'First try' : `On try ${attempt}`} in ${seconds.toFixed(1)}s ✨`
        )
      : verdict('no', '💡', `It was <span class="target-name">${esc(target.name)}</span>`, `It lives in ${esc(target.subregion)}. Now you know!`)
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
  g.flyTo(pov.lat * 0.5, pov.lng, 2.5, FLY_MS);

  render(`
    ${kicker(round, 'Find it')}
    <h2>Can you find <span class="target-name">${esc(target.name)}</span>?</h2>
    <p class="muted feedback" id="feedback">Spin the globe and tap where you think it is. Closer means more points!</p>
    ${meterHtml()}
    <div class="row"><button class="btn lilac" id="confirm" disabled>Tap the globe 👆</button></div>`);
  startClock(FLY_MS);

  let hit: CountryHit | null = null;
  const confirm = $<HTMLButtonElement>('confirm');
  g.setPicking(true, (h) => {
    hit = h;
    sfx.pin();
    g.setStates(h.id ? { [h.id]: 'selected' } : {});
    g.setMarkers([{ lat: h.lat, lng: h.lng, color: '#7f93ff' }]);
    confirm.disabled = false;
    confirm.textContent = 'Lock it in! 📍';
    // Deliberately no country name here: it would let players hunt by tapping around.
    $('feedback').textContent = h.id
      ? pick(['Ooh, good pick? Lock it in, or tap somewhere else.', 'Pin placed! Lock it in, or try another spot.'])
      : 'That’s the big blue sea 🌊 Lock it in, or tap again.';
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
      ? verdict('yay', '🎯', `Bullseye! ${esc(target.name)}`, `Found it in ${seconds.toFixed(1)}s ✨`)
      : verdict(
          close ? 'meh' : 'no',
          close ? '🧭' : '🗺️',
          `${formatKm(distanceKm)} away${close ? ', so close!' : ''}`,
          `You picked ${esc(guessName)}. <span class="target-name">${esc(target.name)}</span> is the orange one.`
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
  data.inProgress = { date: today, rounds: results.slice() };
  save(data);
  updateHud(round.index);

  const last = round.index === puzzle.rounds.length - 1;
  render(`
    <span class="kicker">Round ${round.index + 1} of 5</span>
    <div style="margin-top:10px">${headline}</div>
    <table class="breakdown">
      <tr><td>${round.mode === 'name' ? 'Answer' : 'Accuracy'}</td><td>${fmt(res.base)}</td></tr>
      <tr><td>Speed bonus ✨</td><td>+${fmt(res.speedBonus)}</td></tr>
      <tr class="total"><td>Round score</td><td>${fmt(res.points)} <span class="muted">/ ${fmt(MAX_ROUND_POINTS)}</span></td></tr>
    </table>
    <div class="row"><button class="btn" id="next">${last ? 'See my results 🎁' : 'Next round →'}</button></div>`);
  const next = $<HTMLButtonElement>('next');
  next.focus({ preventScroll: true });
  next.addEventListener('click', () => (last ? finishGame() : beginRound(round.index + 1)));
}

function finishGame(): void {
  const total = results.reduce((s, r) => s + r.points, 0);
  const rec: DayRecord = { date: today, number: puzzle.number, total, rounds: results.slice(), finishedAt: Date.now() };
  data = recordDay(load(), rec);
  save(data);
  showFinal(rec, true);
}

function cheer(total: number, max: number): [string, string] {
  const f = total / max;
  if (f >= 0.85) return ['🌟', 'Geography genius!'];
  if (f >= 0.65) return ['🧭', 'Super explorer!'];
  if (f >= 0.4) return ['🗺️', 'What a nice adventure!'];
  return ['🌱', 'Every explorer starts somewhere!'];
}

function showFinal(rec: DayRecord, celebrate = false): void {
  const stats = computeStats(data, today);
  updateHud(null);
  if (globe) {
    resetGlobe();
    const states: Record<string, HighlightState> = {};
    rec.rounds.forEach((r) => {
      const e = roundEmoji(r);
      states[r.countryId] = e === '🟩' ? 'correct' : e === '🟨' ? 'target' : 'wrong';
    });
    globe.setStates(states);
    globe.flyTo(20, 10, 2.4, 1500);
    globe.autoRotate(true);
  }

  const max = MAX_ROUND_POINTS * rec.rounds.length;
  const [icon, title] = cheer(rec.total, max);
  const rows = rec.rounds
    .map((r) => {
      const c = safeName(r.countryId);
      const detail =
        r.mode === 'find' ? (r.distanceKm === 0 ? 'bullseye' : formatKm(r.distanceKm ?? 0)) : r.attempt ? `try ${r.attempt}` : 'missed';
      return `<tr><td><span class="dot ${PIP_CLASS[roundEmoji(r)]}"></span>${esc(c)} <span class="muted">· ${detail}</span></td><td>${fmt(r.points)}</td></tr>`;
    })
    .join('');

  render(`
    <span class="kicker primary">🏁 Puzzle #${rec.number} complete</span>
    <h2 style="margin-top:10px">${icon} ${title}</h2>
    <div class="big-score"><span id="final-score">0</span> <small>/ ${fmt(max)}</small></div>
    <table class="breakdown">${rows}</table>
    <div class="stats">
      <div><b>${stats.played}</b><span>Played</span></div>
      <div><b>${stats.currentStreak}${stats.currentStreak > 1 ? '🔥' : ''}</b><span>Streak</span></div>
      <div><b>${stats.maxStreak}</b><span>Best streak</span></div>
      <div><b>${fmt(stats.best)}</b><span>Best score</span></div>
    </div>
    <div class="row"><button class="btn" id="share">Share my score 📤</button></div>
    <div class="toast" id="toast" role="status"></div>
    <p class="muted countdown" id="countdown"></p>`);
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
  $('share').addEventListener('click', () => shareResult(text));
  runCountdown();
}

async function shareResult(text: string): Promise<void> {
  const toast = $('toast');
  if (isTouch() && navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (e) {
      if ((e as DOMException).name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(text);
    toast.textContent = 'Copied! Now go challenge a friend 🏆';
  } catch {
    toast.innerHTML = `<textarea readonly rows="6" style="width:100%">${esc(text)}</textarea>`;
    toast.querySelector('textarea')?.select();
  }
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
      el.innerHTML = 'A fresh puzzle is ready! <a href="/">Play it 🌍</a>';
      return;
    }
    const h = Math.floor(ms / 3.6e6);
    const m = Math.floor((ms % 3.6e6) / 6e4);
    const s = Math.floor((ms % 6e4) / 1000);
    el.textContent = `Next puzzle in ${h}h ${String(m).padStart(2, '0')}m ${String(s).padStart(2, '0')}s ⏰`;
  };
  const id = window.setInterval(tick, 1000);
  tick();
}
