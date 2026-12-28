/**
 * The first card each game page shows (the learn menu, the daily intro, the timed quiz menus). Rendered into the
 * page by the Astro components, so the card is there at first paint and the loader can be
 * centred in the right place from the start; the controllers then redraw the same HTML
 * (without the entrance animation) once they take over. No DOM use here: runs at build time.
 */
import { QUIZZES_BY_MODE, QUIZZES, formatClock, type Quiz, type QuizMode, type RegionQuizId } from '../lib/quiz';
import { REGION_COLORS, icon, regionIcon } from '../lib/icons';
import type { LearnMode } from '../lib/learn';

export function dailyIntroHtml(heading: string): string {
  return `
    <div class="head-row">
      <h2 id="intro-head">${heading}</h2>
      <a class="icon-btn" href="/how-to-play/" aria-label="How to play" title="How to play">${icon('help', 22)}</a>
    </div>
    <ul class="steps">
      <li><span class="step-ic name">${icon('eye', 18)}</span><span><b>Name</b> 3 countries</span></li>
      <li><span class="step-ic find">${icon('pin', 18)}</span><span><b>Find</b> 2 more</span></li>
      <li><span class="step-ic fast">${icon('bolt', 18)}</span><span><b>Be quick</b> for a bonus</span></li>
    </ul>
    <div class="row"><button class="btn" id="start" data-enter disabled>Loading…</button></div>`;
}

/** `best` is the player's best score line for a quiz ('' for none). */
function quizTile(q: Quiz, selected: RegionQuizId, best: string): string {
  return `
    <button class="quiz-tile${q.region === selected ? ' on' : ''}${q.region === 'world' ? ' wide' : ''}" type="button"
      data-quiz="${q.region}" aria-pressed="${q.region === selected}" style="--tile-bg:${REGION_COLORS[q.region].bg}">
      <span class="qt-art">${regionIcon(q.region, 32)}</span>
      <span class="qt-name">${q.name}</span>
      <span class="qt-meta">${q.countries.length} · ${formatClock(q.limitS * 1000)}</span>
      <span class="qt-best">${best}</span>
    </button>`;
}

export function quizMenuHtml(mode: QuizMode, selected: RegionQuizId, best: (q: Quiz) => string = () => ''): string {
  const quizzes = QUIZZES_BY_MODE[mode];
  return `
    <div class="head-row">
      <h2>${mode === 'flag' ? 'Name countries by flag' : `${mode === 'find' ? 'Find' : 'Name'} every country you can`}</h2>
      <a class="icon-btn" href="/how-to-play/#${mode === 'flag' ? 'flag-it' : 'timed'}" aria-label="How to play" title="How to play">${icon('help', 22)}</a>
    </div>
    <div class="quiz-grid" role="group" aria-label="Pick a quiz">${quizzes.map((q) => quizTile(q, selected, best(q))).join('')}</div>
    <div class="row"><button class="btn" id="go" data-enter disabled>Loading…</button></div>`;
}

/** The learn menu's quiz tile: `meta` is the unlocked count once known, else the country count. */
function learnTile(q: Quiz, selected: RegionQuizId, meta: string): string {
  return `
    <button class="quiz-tile${q.region === selected ? ' on' : ''}${q.region === 'world' ? ' wide' : ''}" type="button"
      data-quiz="${q.region}" aria-pressed="${q.region === selected}" style="--tile-bg:${REGION_COLORS[q.region].bg}">
      <span class="qt-art">${regionIcon(q.region, 32)}</span>
      <span class="qt-name">${q.name}</span>
      <span class="qt-meta">${meta}</span>
    </button>`;
}

const MODE_LABEL: Record<LearnMode, string> = { mix: 'Both', name: 'Name', find: 'Find' };
const MODE_ICON = { mix: 'sparkle', name: 'eye', find: 'pin' } as const;

/**
 * The learn menu: progress (opens the passport), the region tiles, Name / Find / Both, Start.
 * `progress` is the passport's count once known; `meta` each tile's line; `streak` the days in a row.
 */
export function learnMenuHtml(
  region: RegionQuizId,
  mode: LearnMode,
  progress = '',
  meta: (q: Quiz) => string = (q) => `${q.countries.length} countries`,
  streak = 0
): string {
  const seg = (m: LearnMode) =>
    `<button type="button" role="radio" data-mode="${m}" aria-checked="${m === mode}">${icon(MODE_ICON[m], 16)}${MODE_LABEL[m]}</button>`;
  return `
    <div class="head-row">
      <h2>Learn every country</h2>
      <a class="icon-btn" href="/how-to-play/#learn" aria-label="How to play" title="How to play">${icon('help', 22)}</a>
    </div>
    <button class="lr-progress" type="button" id="lr-passport" ${progress ? '' : 'disabled'}>${icon('passport', 22)}<span class="lp-label">Your passport${
      streak ? `<small>${icon('flame', 14)} ${streak}-day streak</small>` : ''
    }</span><span class="lp-count" id="lr-progress">${progress}</span>${icon('chevron-right', 18)}</button>
    <div class="quiz-grid" role="group" aria-label="Pick a region">${QUIZZES.map((q) => learnTile(q, region, meta(q))).join('')}</div>
    <div class="lr-mode"><div class="seg flat" role="radiogroup" aria-label="What to practise">${(['mix', 'name', 'find'] as LearnMode[]).map(seg).join('')}</div></div>
    <div class="row"><button class="btn" id="go" data-enter disabled>Loading…</button></div>`;
}
