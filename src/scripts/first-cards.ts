/**
 * The first card each game page shows (the learn menu, the daily intro, the timed quiz menus). Rendered into the
 * page by the Astro components, so the card is there at first paint and the loader can be
 * centred in the right place from the start; the controllers then redraw the same HTML
 * (without the entrance animation) once they take over. No DOM use here: runs at build time.
 */
import { FIND_QUIZZES, QUIZZES, formatClock, type Quiz, type QuizMode, type RegionQuizId } from '../lib/quiz';
import { REGION_COLORS, icon, regionIcon } from '../lib/icons';
import { LEARN_MODES, type LearnMode } from '../lib/learn';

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
  const quizzes = mode === 'find' ? FIND_QUIZZES : QUIZZES;
  return `
    <div class="head-row">
      <h2>${mode === 'find' ? 'Find' : 'Name'} every country you can</h2>
      <a class="icon-btn" href="/how-to-play/#timed" aria-label="How to play" title="How to play">${icon('help', 22)}</a>
    </div>
    <div class="quiz-grid" role="group" aria-label="Pick a quiz">${quizzes.map((q) => quizTile(q, selected, best(q))).join('')}</div>
    <div class="row"><button class="btn" id="go" data-enter disabled>Loading…</button></div>`;
}

const MODE_LABEL: Record<LearnMode, string> = { mix: 'Mix', name: 'Name', find: 'Find' };
const MODE_ICON = { mix: 'sparkle', name: 'eye', find: 'pin' } as const;
const MODE_DETAIL: Record<LearnMode, string> = { mix: 'Both skills', name: 'Type names', find: 'Tap the globe' };

/**
 * `progress` is the passport's count once known; `meta` describes progress in a region.
 */
export function learnMenuHtml(
  region: RegionQuizId,
  mode: LearnMode,
  progress = '',
  meta: (q: Quiz) => string = (q) => `${q.countries.length} countries`,
  streak = 0
): string {
  const options = QUIZZES.map((q) => `<option value="${q.region}" data-progress="${meta(q)}"${q.region === region ? ' selected' : ''}>${q.name}</option>`).join('');
  const regionQuiz = QUIZZES.find((q) => q.region === region) ?? QUIZZES[0];
  const modes = LEARN_MODES.map((m) => `
    <label class="lr-mode-option" data-mode="${m}">
      <input class="visually-hidden" type="radio" name="learn-mode" value="${m}" aria-labelledby="lr-mode-name-${m}" aria-describedby="lr-mode-detail-${m}"${m === mode ? ' checked' : ''} />
      <span class="lr-mode-face">
        ${icon(MODE_ICON[m], 18)}<span id="lr-mode-name-${m}">${MODE_LABEL[m]}</span><small id="lr-mode-detail-${m}">${MODE_DETAIL[m]}</small>
      </span>
    </label>`).join('');
  return `
    <div class="lr-menu">
      <div class="head-row lr-menu-head">
        <h2>Learn every country</h2>
        <a class="icon-btn" href="/how-to-play/#learn" aria-label="How to play" title="How to play">${icon('help', 22)}</a>
      </div>
      <div>
        <div class="lr-field-head">
          <label for="lr-region">Region</label>
          <span id="lr-region-progress">${meta(regionQuiz)}</span>
        </div>
        <div class="lr-region">
          ${icon('globe', 19)}
          <select id="lr-region" aria-describedby="lr-region-progress">${options}</select>
          ${icon('chevron-down', 17)}
        </div>
      </div>
      <fieldset class="lr-mode">
        <legend>Practice</legend>
        <div class="lr-mode-grid">${modes}</div>
      </fieldset>
      <button class="btn" id="go" data-enter disabled>Loading…</button>
      <button class="lr-progress" type="button" id="lr-passport" ${progress ? '' : 'disabled'}>
        <span class="lp-icon">${icon('passport', 20)}</span>
        <span class="lp-label">Your passport${
          streak ? `<small>${icon('flame', 14)} ${streak}-day streak</small>` : ''
        }</span>
        <span class="lp-count">${progress}</span>${icon('chevron-right', 18)}
      </button>
    </div>`;
}
