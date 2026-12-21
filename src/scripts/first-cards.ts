/**
 * The first card each game page shows (the daily intro, the blitz menu). Rendered into the
 * page by the Astro components, so the card is there at first paint and the loader can be
 * centred in the right place from the start; the controllers then redraw the same HTML
 * (without the entrance animation) once they take over. No DOM use here: runs at build time.
 */
import { QUIZZES, formatClock, type Quiz, type QuizId } from '../lib/blitz';
import { REGION_COLORS, icon, regionIcon } from '../lib/icons';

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
function quizTile(q: Quiz, selected: QuizId, best: string): string {
  return `
    <button class="quiz-tile${q.id === selected ? ' on' : ''}${q.id === 'world' ? ' wide' : ''}" type="button"
      data-quiz="${q.id}" aria-pressed="${q.id === selected}" style="--tile-bg:${REGION_COLORS[q.id].bg}">
      <span class="qt-art">${regionIcon(q.id, 32)}</span>
      <span class="qt-name">${q.name}</span>
      <span class="qt-meta">${q.countries.length} · ${formatClock(q.limitS * 1000)}</span>
      <span class="qt-best">${best}</span>
    </button>`;
}

export function blitzMenuHtml(selected: QuizId, best: (q: Quiz) => string = () => ''): string {
  return `
    <div class="head-row">
      <h2>Name every country you can</h2>
      <a class="icon-btn" href="/how-to-play/#blitz" aria-label="How to play" title="How to play">${icon('help', 22)}</a>
    </div>
    <div class="quiz-grid" role="group" aria-label="Pick a quiz">${QUIZZES.map((q) => quizTile(q, selected, best(q))).join('')}</div>
    <div class="row"><button class="btn" id="go" data-enter disabled>Loading…</button></div>`;
}
