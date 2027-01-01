import { games } from '../lib/games';
/**
 * A player's public profile, /u/<username> (docs/profiles.md): header with the friend and
 * share buttons, learn stats with an activity chart and the passport, daily stats with a
 * score chart, and game bests with a run chart. Tapping a bar or a dot opens that day or run
 * in a card below the chart; tapping a flag opens that country.
 */
import type { FriendState, Profile, ProfileDayDetail, ProfileRound } from '../lib/api-types';
import { api, ApiError } from '../lib/api';
import { QUIZZES, QUIZZES_BY_MODE, type QuizMode, type RegionQuizId, formatClock, getQuiz, type QuizId } from '../lib/quiz';
import { BY_ID } from '../lib/countries';
import { localDateKey } from '../lib/daily';
import { REGION_COLORS, icon, regionIcon } from '../lib/icons';
import { formatDuration, passportEntry, type PassportEntry } from '../lib/learn';
import {
  DAY_MAX,
  chartSlots,
  dailyTiles,
  learnSlots,
  monthYear,
  runSeries,
  shortDate,
  type ChartRange,
  type ChartSlot,
  type LearnSlot,
  type RunPoint,
} from '../lib/profile';
import { roundGrade } from '../lib/scoring';
import { formatKm } from '../lib/share';
import { sfx } from '../lib/sound';
import { account } from './account';
import { dailyChart, learnChart, nearestDay, nearestLearnDay, nearestRun, runChart } from './charts';
import { bindFriendButtons, friendButtons } from './friend-ui';
import { openPassportDetail, passportHtml, regionChips, showRegion } from './passport';
import { $, avatar, copyText, esc, fmt, profileUrl } from './ui';
import { daySkeleton } from './skeleton';

let prof: Profile;
let seq = 0;
const thisYear = new Date().getFullYear();

// Daily chart state. The selected day is a date, so it survives range changes.
let range: ChartRange = 30;
let slots: ChartSlot[] = [];
let dayDate: string | null = null;
const days = new Map<string, Promise<ProfileDayDetail>>();

// Learn state.
let learnRange: ChartRange = 30;
let lslots: LearnSlot[] = [];
let learnSel: number | null = null;
let ppRegion: RegionQuizId = 'world';
/** Cards shown before "Show all": four rows on a phone. */
const PP_LIMIT = 12;
let ppAll = false;

// Quiz state.
let quiz: QuizId | null = null;
let points: RunPoint[] = [];
let runSel: number | null = null;

const isOwner = () => prof.relation === 'self';

function nameFromPath(): string {
  const raw = location.pathname.split('/')[2] ?? '';
  try {
    return decodeURIComponent(raw);
  } catch {
    return '';
  }
}

// --- page states ----------------------------------------------------------------------

function notFound(): void {
  document.title = 'Player not found | globechan';
  $('profile').innerHTML = `<section class="box"><div class="empty">
    <img class="auth-art" src="/favicon.svg" alt="" width="72" height="72" />
    <h2>No one by that name</h2>
    <p>Check the spelling, or find players on the leaderboard.</p>
    <a class="btn" href="/leaderboard/">${icon('trophy')} Leaderboard</a>
  </div></section>`;
}

function failed(message: string): void {
  $('profile').innerHTML = `<section class="box"><div class="empty">
    <h2>Couldn’t load this profile</h2><p>${esc(message)}</p>
    <button class="btn secondary" type="button" id="profile-retry">${icon('replay')} Try again</button>
  </div></section>`;
  $('profile-retry').addEventListener('click', () => void load());
}

async function load(): Promise<void> {
  const id = ++seq;
  days.clear();
  if (dayDate) {
    dayDate = null;
    drawDaily();
  }
  const name = nameFromPath();
  if (!/^[A-Za-z0-9_]{3,20}$/.test(name)) return notFound();
  let p: Profile;
  try {
    // The request uses the current cookie. The friend button waits for the header's session check.
    [p] = await Promise.all([api.profile(name), account.ready]);
  } catch (e) {
    if (id !== seq) return;
    if (e instanceof ApiError && e.status === 404) return notFound();
    return failed(e instanceof ApiError ? e.message : 'Check your connection and try again.');
  }
  if (id !== seq) return;
  prof = p;
  dayDate = null;
  runSel = null;
  learnSel = null;
  // The address keeps the name's real capitals.
  if (name !== p.username) history.replaceState(history.state, '', profileUrl(p.username) + location.search);
  document.title = `${p.username} | globechan`;
  render();
}

function render(): void {
  $('profile').innerHTML = `${header()}${learnSection()}${dailySection()}${quizSection()}`;
  drawLearn();
  drawDaily();
  drawQuiz();
}

// --- header ---------------------------------------------------------------------------

function friendHtml(): string {
  const r = prof.relation;
  return r && r !== 'self' ? friendButtons(r, prof.username) : '';
}

function header(): string {
  return `<section class="box profile-head">
    ${avatar(prof.username, prof.avatar, 'huge')}
    <div class="ph-text">
      <h1>${esc(prof.username)}</h1>
      <p>${icon('calendar', 16)} Playing since ${monthYear(prof.since)}</p>
    </div>
    <div class="ph-acts">
      <span class="friend-acts" id="friend-acts">${friendHtml()}</span>
      <button class="btn small secondary" type="button" id="share">${icon('share', 18)}<span>Share</span></button>
    </div>
    <p class="ph-note" id="ph-note" role="status"></p>
  </section>`;
}

async function share(btn: HTMLButtonElement): Promise<void> {
  const url = location.origin + profileUrl(prof.username);
  if (navigator.share) {
    try {
      await navigator.share({ title: `${prof.username} on globechan`, url });
      return;
    } catch (e) {
      if ((e as Error).name === 'AbortError') return;
    }
  }
  await copyText(url, btn, $('ph-note'));
}

// --- learn ----------------------------------------------------------------------------

function learnSection(): string {
  const head = `<div class="box-head"><h2>${icon('book', 22)} Learn</h2></div>`;
  const l = prof.learn;
  if (!l.countries.length) {
    return `<section class="box" id="learn">${head}${
      isOwner()
        ? emptyState(icon('passport', 40), 'Your passport is empty', 'Learn countries to fill it with flags.', `<a class="btn" href="/learn/">${icon('book')} Start learning</a>`)
        : emptyState(icon('passport', 40), 'Hasn’t started learning yet', '')
    }</section>`;
  }
  const t = l.tiles;
  const sk = l.skill;
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const skill = [
    sk.name && `<li>${icon('eye', 18)}Name <b>${pct(sk.name.accuracy)}</b> right, <b>${(sk.name.avgMs / 1000).toFixed(1)} s</b></li>`,
    sk.find && `<li>${icon('pin', 18)}Find <b>${pct(sk.find.accuracy)}</b> right, <b>${(sk.find.avgMs / 1000).toFixed(1)} s</b></li>`,
  ]
    .filter(Boolean)
    .join('');
  const seg = (r: ChartRange, label: string) =>
    `<button type="button" role="radio" data-lrange="${r}" aria-checked="${learnRange === r}">${label}</button>`;
  return `<section class="box" id="learn">
    ${head}
    <div class="tiles five">
      <div><b>${t.unlocked}<small>/${QUIZZES[0].countries.length}</small></b><span>Unlocked</span></div>
      <div><b>${t.stamped}</b><span>Stamped</span></div>
      <div><b>${t.gold}${t.gold ? icon('star', 16) : ''}</b><span>Gold</span></div>
      <div><b>${t.streak}${t.streak > 1 ? icon('flame', 16) : ''}</b><span>Streak · best ${t.bestStreak}</span></div>
      <div><b>${formatDuration(t.activeMs)}</b><span>Learning</span></div>
    </div>
    <div class="chart-head">
      <span class="legend"><i class="lg-bar" style="--c:#7fd8cb"></i>Minutes<i class="lg-line" style="--c:#6276e6"></i>Unlocked</span>
      <div class="seg flat" role="radiogroup" aria-label="Range">${seg(30, '30 days')}${seg(90, '90 days')}${seg('all', 'All')}</div>
    </div>
    <div class="chart-wrap" id="learn-chart" tabindex="0" aria-describedby="learn-detail"></div>
    <div id="learn-detail" aria-live="polite"></div>
    ${skill ? `<ul class="skill">${skill}</ul>` : ''}
    <h3 class="pp-title">${icon('passport', 20)} Passport</h3>
    <div class="quiz-strip" role="radiogroup" aria-label="Region" id="pp-chips">${regionChips(l.countries, ppRegion)}</div>
    <div id="pp-grid">${passportHtml(l.countries, ppRegion, ppAll ? Infinity : PP_LIMIT)}</div>
  </section>`;
}

function drawLearn(): void {
  const wrap = document.getElementById('learn-chart');
  if (!wrap) return;
  lslots = learnSlots(prof.learn.days, prof.learn.countries, learnRange, localDateKey());
  if (learnSel !== null && learnSel >= lslots.length) learnSel = null;
  wrap.innerHTML = learnChart(lslots, wrap.clientWidth, learnSel, thisYear);
  showLearnDay(learnSel);
}

function showLearnDay(i: number | null): void {
  learnSel = i;
  const el = $('learn-detail');
  const s = i === null ? null : lslots[i];
  if (!s || s.minutes === null) {
    el.innerHTML = `<p class="chart-hint">Tap a bar to see that day</p>`;
    return;
  }
  el.innerHTML = `<div class="sheet">
    <div class="sheet-head"><span></span><div class="sheet-title"><b>${shortDate(s.date, thisYear)}</b><span>${formatDuration(s.minutes * 60_000)} learning</span></div><span></span></div>
    <div class="run-facts">
      <span>${icon('check', 18)}<b>${s.correct}/${s.rounds}</b> right</span>
      <span>${icon('sparkle', 18)}<b>${s.newCountries}</b> new</span>
      <span>${icon('passport', 18)}<b>${s.unlocked}</b> unlocked by then</span>
    </div>
  </div>`;
}

function drawLearnAt(i: number): void {
  learnSel = i;
  drawLearn();
}

function learnEntry(id: string): PassportEntry {
  return prof.learn.countries.find((c) => c.id === id) ?? passportEntry({}, id, Date.now());
}

// --- daily ----------------------------------------------------------------------------

function emptyState(art: string, title: string, sub: string, cta = ''): string {
  return `<div class="empty small"><span class="art">${art}</span><h3>${title}</h3>${sub ? `<p>${sub}</p>` : ''}${cta}</div>`;
}

function dailySection(): string {
  const head = (extra = '') =>
    `<div class="box-head"><h2>${icon('calendar', 22)} Daily</h2>${extra}</div>`;
  if (!prof.daily.days.length) {
    return `<section class="box" id="daily">${head()}${
      isOwner()
        ? emptyState(icon('calendar', 40), 'No daily games yet', 'Games you finish signed in show up here.', `<a class="btn" href="/daily/">${icon('globe')} Play today’s puzzle</a>`)
        : emptyState(icon('calendar', 40), 'Hasn’t played yet', '')
    }</section>`;
  }
  const t = dailyTiles(prof.daily.days, Date.now());
  const sk = prof.daily.skill;
  const skill = [
    sk.firstTryRate !== null && `<li>${icon('eye', 18)}<b>${Math.round(sk.firstTryRate * 100)}%</b> named first try</li>`,
    sk.medianKm !== null && `<li>${icon('pin', 18)}${sk.medianKm === 0 ? '<b>Bullseye</b> on a typical find' : `<b>${formatKm(sk.medianKm)}</b> off on a typical find`}</li>`,
    sk.avgSeconds !== null && `<li>${icon('clock', 18)}<b>${sk.avgSeconds.toFixed(1)} s</b> a round</li>`,
  ]
    .filter(Boolean)
    .join('');
  const seg = (r: ChartRange, label: string) =>
    `<button type="button" role="radio" data-range="${r}" aria-checked="${range === r}">${label}</button>`;
  return `<section class="box" id="daily">
    ${head()}
    <div class="tiles five">
      <div><b>${fmt(t.played)}</b><span>Played</span></div>
      <div><b>${t.currentStreak}${t.currentStreak > 1 ? icon('flame', 16) : ''}</b><span>Streak</span></div>
      <div><b>${t.maxStreak}</b><span>Best streak</span></div>
      <div><b>${fmt(t.best)}</b><span>Best</span></div>
      <div><b>${fmt(t.average)}</b><span>Average</span></div>
    </div>
    <div class="chart-head">
      <span class="legend"><i class="lg-line" style="--c:#7f93ff"></i>7-day average</span>
      <div class="seg flat" role="radiogroup" aria-label="Range">${seg(30, '30 days')}${seg(90, '90 days')}${seg('all', 'All')}</div>
    </div>
    <div class="chart-wrap" id="day-chart" tabindex="0" aria-describedby="day-detail"></div>
    <div id="day-detail" aria-live="polite"></div>
    ${skill ? `<ul class="skill">${skill}</ul>` : ''}
  </section>`;
}

function drawDaily(): void {
  const wrap = document.getElementById('day-chart');
  if (!wrap) return;
  slots = chartSlots(prof.daily.days, range, localDateKey());
  const sel = dayDate ? slots.findIndex((s) => s.date === dayDate) : -1;
  wrap.innerHTML = dailyChart(slots, wrap.clientWidth, sel >= 0 ? sel : null, thisYear);
  if (!dayDate) $('day-detail').innerHTML = `<p class="chart-hint">Tap a bar to see that day</p>`;
}

/** The played dates, oldest first: prev/next walk these, past the chart's range too. */
const playedDates = () => prof.daily.days.map((d) => d.date);

function roundLine(r: ProfileRound, i: number): string {
  const name = r.countryId ? (BY_ID.get(r.countryId)?.name ?? r.countryId) : `Round ${i + 1}`;
  const how =
    r.mode === 'name'
      ? r.attempt === 1
        ? 'first try'
        : r.attempt
          ? `try ${r.attempt}`
          : 'missed'
      : r.distanceKm === 0
        ? 'bullseye'
        : `${formatKm(r.distanceKm ?? 0)} off`;
  return `<li>
    <span class="rd-ic ${roundGrade(r)}">${icon(r.mode === 'name' ? 'eye' : 'pin', 16)}</span>
    <span class="rd-main"><b>${esc(name)}</b><span>${r.mode === 'name' ? 'Name it' : 'Find it'} · ${how} · ${r.seconds.toFixed(1)} s</span></span>
    <b class="rd-pts">${fmt(r.points)}</b>
  </li>`;
}

function stepper(kind: 'day' | 'run', prev: boolean, next: boolean, title: string, sub: string, extra = ''): string {
  const what = kind === 'day' ? 'game' : 'run';
  return `<div class="sheet-head">
    <button class="icon-btn" type="button" data-step="-1" data-kind="${kind}" aria-label="Previous ${what}" ${prev ? '' : 'disabled'}>${icon('chevron-left', 22)}</button>
    <div class="sheet-title"><b>${title}</b><span>${sub}</span>${extra}</div>
    <button class="icon-btn" type="button" data-step="1" data-kind="${kind}" aria-label="Next ${what}" ${next ? '' : 'disabled'}>${icon('chevron-right', 22)}</button>
  </div>`;
}

async function showDay(date: string): Promise<void> {
  const id = seq;
  dayDate = date;
  drawDaily();
  const list = playedDates();
  const i = list.indexOf(date);
  const day = prof.daily.days[i];
  const head = stepper('day', i > 0, i < list.length - 1, `#${day.number} · ${shortDate(date, thisYear)}`, `${fmt(day.total)} / ${fmt(DAY_MAX)}`);
  const el = $('day-detail');
  el.innerHTML = `<div class="sheet">${head}${daySkeleton()}</div>`;
  let p = days.get(date);
  if (!p) {
    // Share an in-flight lookup only. Spoiler access can change with the viewer or the date.
    p = api.profileDay(prof.username, date).finally(() => {
      if (days.get(date) === p) days.delete(date);
    });
    days.set(date, p);
  }
  let d: ProfileDayDetail;
  try {
    d = await p;
  } catch (e) {
    if (id !== seq || dayDate !== date) return;
    el.innerHTML = `<div class="sheet">${head}<p class="sheet-note">${esc(e instanceof ApiError ? e.message : 'Couldn’t load that day')}</p></div>`;
    return;
  }
  if (id !== seq || dayDate !== date) return;
  const squares = `<span class="squares" aria-hidden="true">${d.rounds.map((r) => `<i class="${roundGrade(r)}"></i>`).join('')}</span>`;
  el.innerHTML = `<div class="sheet">
    ${stepper('day', i > 0, i < list.length - 1, `#${d.number} · ${shortDate(date, thisYear)}`, `${fmt(d.total)} / ${fmt(DAY_MAX)}`, squares)}
    <ul class="rounds">${d.rounds.map(roundLine).join('')}</ul>
    ${d.hidden ? `<p class="sheet-note">${icon('lock', 16)} Countries stay hidden until this puzzle is over everywhere.</p>` : ''}
  </div>`;
}

// --- games ----------------------------------------------------------------------------

function quizSection(mode?: QuizMode): string {
  const recent = [...prof.quizzes].sort((a, b) => b.runs[b.runs.length - 1].at - a.runs[a.runs.length - 1].at);
  mode ??= getQuiz(quiz ?? recent[0]?.quiz ?? 'world')!.mode;
  const quizzes = QUIZZES_BY_MODE[mode];
  const played = new Set(recent.filter((b) => getQuiz(b.quiz)!.mode === mode).map((b) => b.quiz));
  if (!quiz || !played.has(quiz)) quiz = played.values().next().value ?? null;
  const title = games.find((game) => game.mode === mode)!.title;
  const head = `<div class="box-head"><h2>${icon('games', 22)} Games</h2>
    <div class="seg flat" role="radiogroup" aria-label="Game">
      ${games.map(game => `<button type="button" role="radio" data-game="${game.mode}" aria-checked="${mode === game.mode}">${game.title}</button>`).join('')}
    </div></div>`;
  if (!quiz) {
    return `<section class="box" id="games">${head}${
      isOwner()
        ? emptyState(icon('games', 40), `No ${title} runs yet`, '', `<a class="btn" href="/${mode}-it/">Play ${title}</a>`)
        : emptyState(icon('games', 40), 'Hasn’t played yet', '')
    }</section>`;
  }
  const chip = (id: QuizId) => {
    const q = getQuiz(id)!;
    const inner = `<span class="quiz-chip-art">${regionIcon(q.region, 26)}</span><span class="quiz-chip-name">${q.name}</span>`;
    const style = `style="--tile-bg:${REGION_COLORS[q.region].bg}"`;
    return played.has(id)
      ? `<button type="button" role="radio" class="quiz-chip" data-quiz="${id}" aria-checked="${id === quiz}" title="${q.name}" ${style}>${inner}</button>`
      : `<a class="quiz-chip unplayed" href="/${q.mode}-it/?quiz=${q.region}" title="Not played yet: play ${q.name}" ${style}>${inner}</a>`;
  };
  const order = [...quizzes.filter((q) => played.has(q.id)), ...quizzes.filter((q) => !played.has(q.id))];
  return `<section class="box" id="games">
    ${head}
    <div class="quiz-strip" role="radiogroup" aria-label="Quiz">${order.map((q) => chip(q.id)).join('')}</div>
    <div id="quiz-stats"></div>
  </section>`;
}

function drawQuiz(): void {
  const el = document.getElementById('quiz-stats');
  if (!el || !quiz) return;
  const b = prof.quizzes.find((x) => x.quiz === quiz)!;
  const color = REGION_COLORS[getQuiz(b.quiz)!.region].fg;
  el.innerHTML = `
    <div class="tiles five">
      <div><b>${fmt(b.best.score)}</b><span>Best score</span></div>
      <div><b>${b.best.found}/${b.best.total}</b><span>Found</span></div>
      <div><b>${formatClock(b.best.durationMs)}</b><span>Time</span></div>
      <div><b>#${b.rank}</b><span>of ${fmt(b.players)}</span></div>
      <div><b>${fmt(b.runCount)}</b><span>Run${b.runCount === 1 ? '' : 's'}</span></div>
    </div>
    <div class="chart-head">
      <span class="legend"><i class="lg-line" style="--c:${color}"></i>Score<i class="lg-line dashed" style="--c:${color}"></i>Best so far</span>
      <a class="chart-link" href="/leaderboard/?quiz=${b.quiz}">${icon('trophy', 16)} Leaderboard</a>
    </div>
    <div class="chart-wrap" id="run-chart" tabindex="0" aria-describedby="run-detail"></div>
    <div id="run-detail" aria-live="polite"></div>`;
  points = runSeries(b.runs, b.pbBefore);
  drawRuns();
  showRun(runSel);
}

/** The number of the first run on the chart: only the latest PROFILE_RUNS are sent. */
const firstRun = () => (prof.quizzes.find((b) => b.quiz === quiz)?.runCount ?? points.length) - points.length + 1;

function drawRuns(): void {
  const wrap = document.getElementById('run-chart');
  if (!wrap || !quiz) return;
  wrap.innerHTML = runChart(points, wrap.clientWidth, runSel, REGION_COLORS[getQuiz(quiz)!.region].fg, firstRun());
}

function showRun(i: number | null): void {
  runSel = i;
  drawRuns();
  const el = $('run-detail');
  if (i === null) {
    el.innerHTML = `<p class="chart-hint">Tap a dot to see that run</p>`;
    return;
  }
  const r = points[i];
  const when = shortDate(new Date(r.at).toISOString().slice(0, 10), thisYear);
  el.innerHTML = `<div class="sheet">
    ${stepper('run', i > 0, i < points.length - 1, `${fmt(r.score)}${r.isPb ? ' <span class="pb-badge">New best</span>' : ''}`, `Run ${firstRun() + i} · ${when}`)}
    <div class="run-facts">
      <span>${icon('flag', 18)}<b>${r.found}/${r.total}</b> found</span>
      <span>${icon('clock', 18)}<b>${formatClock(r.durationMs)}</b></span>
    </div>
  </div>`;
}

// --- boot -----------------------------------------------------------------------------

function step(kind: string, by: number): void {
  if (kind === 'day' && dayDate) {
    const list = playedDates();
    const next = list[list.indexOf(dayDate) + by];
    if (next) void showDay(next);
  } else if (kind === 'run' && runSel !== null) {
    const next = runSel + by;
    if (next >= 0 && next < points.length) showRun(next);
  }
}

export function start(): void {
  const root = $('profile');

  root.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    const stepBtn = t.closest<HTMLButtonElement>('[data-step]');
    if (stepBtn) {
      sfx.tap();
      return step(stepBtn.dataset.kind!, Number(stepBtn.dataset.step));
    }
    const lrangeBtn = t.closest<HTMLElement>('[data-lrange]');
    if (lrangeBtn) {
      const r = lrangeBtn.dataset.lrange === 'all' ? 'all' : (Number(lrangeBtn.dataset.lrange) as ChartRange);
      if (r === learnRange) return;
      sfx.tap();
      learnRange = r;
      learnSel = null;
      root.querySelectorAll('[data-lrange]').forEach((b) => b.setAttribute('aria-checked', String(b === lrangeBtn)));
      return drawLearn();
    }
    const regionChip = t.closest<HTMLElement>('[data-region]');
    if (regionChip) {
      const id = regionChip.dataset.region as RegionQuizId;
      if (id === ppRegion) return;
      sfx.tap();
      ppRegion = id;
      return showRegion($('pp-grid'), ppRegion, ppAll ? Infinity : PP_LIMIT);
    }
    if (t.closest('[data-act=pp-all]')) {
      sfx.tap();
      ppAll = true;
      return showRegion($('pp-grid'), ppRegion);
    }
    const ppCard = t.closest<HTMLElement>('[data-country]');
    if (ppCard) {
      sfx.tap();
      return openPassportDetail(learnEntry(ppCard.dataset.country!));
    }
    const learnChartEl = t.closest<HTMLElement>('#learn-chart');
    if (learnChartEl) {
      const i = nearestLearnDay(lslots, learnChartEl.clientWidth, (e as MouseEvent).clientX - learnChartEl.getBoundingClientRect().left);
      if (i !== null && i !== learnSel) {
        sfx.tap();
        drawLearnAt(i);
      }
      return;
    }
    const rangeBtn = t.closest<HTMLElement>('[data-range]');
    if (rangeBtn) {
      const r = rangeBtn.dataset.range === 'all' ? 'all' : (Number(rangeBtn.dataset.range) as ChartRange);
      if (r === range) return;
      sfx.tap();
      range = r;
      root.querySelectorAll('[data-range]').forEach((b) => b.setAttribute('aria-checked', String(b === rangeBtn)));
      return drawDaily();
    }
    const game = t.closest<HTMLElement>('[data-game]');
    if (game) {
      if (game.getAttribute('aria-checked') === 'true') return;
      sfx.tap();
      runSel = null;
      $('games').outerHTML = quizSection(game.dataset.game as QuizMode);
      root.querySelector<HTMLButtonElement>('[data-game][aria-checked="true"]')?.focus({ preventScroll: true });
      return drawQuiz();
    }
    const chip = t.closest<HTMLElement>('button[data-quiz]');
    if (chip) {
      const id = chip.dataset.quiz as QuizId;
      if (id === quiz) return;
      sfx.tap();
      quiz = id;
      runSel = null;
      root.querySelectorAll('button[data-quiz]').forEach((b) => b.setAttribute('aria-checked', String(b === chip)));
      return drawQuiz();
    }
    const dayChart = t.closest<HTMLElement>('#day-chart');
    if (dayChart) {
      const i = nearestDay(slots, dayChart.clientWidth, (e as MouseEvent).clientX - dayChart.getBoundingClientRect().left);
      if (i !== null && slots[i].date !== dayDate) {
        sfx.tap();
        void showDay(slots[i].date);
      }
      return;
    }
    const runChartEl = t.closest<HTMLElement>('#run-chart');
    if (runChartEl) {
      const i = nearestRun(points, runChartEl.clientWidth, (e as MouseEvent).clientX - runChartEl.getBoundingClientRect().left);
      if (i !== runSel) {
        sfx.tap();
        showRun(i);
      }
      return;
    }
    if (t.closest('#share')) {
      sfx.tap();
      void share(t.closest<HTMLButtonElement>('#share')!);
    }
  });

  // Arrow keys step through days or runs when a chart has focus.
  root.addEventListener('keydown', (e) => {
    const chart = (e.target as HTMLElement).closest?.('.chart-wrap');
    if (!chart || (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight')) return;
    e.preventDefault();
    const by = e.key === 'ArrowLeft' ? -1 : 1;
    if (chart.id === 'learn-chart') {
      const played = lslots.map((x, i) => (x.minutes === null ? -1 : i)).filter((i) => i >= 0);
      const at = learnSel === null ? -1 : played.indexOf(learnSel);
      const next = learnSel === null ? played[played.length - 1] : played[at + by];
      if (next !== undefined) drawLearnAt(next);
    } else if (chart.id === 'day-chart') {
      if (dayDate) step('day', by);
      else {
        const last = playedDates().at(-1);
        if (last) void showDay(last);
      }
    } else if (runSel !== null) step('run', by);
    else if (points.length) showRun(points.length - 1);
  });

  bindFriendButtons(
    root,
    (_username, state: FriendState) => {
      prof.relation = state;
      $('friend-acts').innerHTML = friendHtml();
      $('ph-note').textContent = '';
    },
    (msg) => ($('ph-note').textContent = msg)
  );

  // Redraw the charts at their new width.
  let lastW = 0;
  new ResizeObserver(() => {
    const w = root.clientWidth;
    if (w === lastW) return;
    lastW = w;
    drawLearn();
    drawDaily();
    drawRuns();
  }).observe(root);

  // Signing in or out here changes the friend button and what's spoiler-free.
  // (Subscribed once we know who's here: the first answer is an event too.)
  void account.ready.then(() => window.addEventListener('globechan-account', () => void load()));
  void load();
}
