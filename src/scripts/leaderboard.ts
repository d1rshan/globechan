/**
 * The leaderboard page: quiz picker, all time / this week, a top-3 podium, the rest as a
 * list, and a bar pinned to the bottom with the player's own rank (or a way in).
 */
import type { Board, BoardEntry, Period } from '../lib/api-types';
import { api, ApiError } from '../lib/api';
import { formatClock, getQuiz, type QuizId } from '../lib/blitz';
import { REGION_COLORS, icon, regionIcon } from '../lib/icons';
import { account } from './account';
import { avatar, esc, fmt } from './ui';

let quiz: QuizId = 'world';
let period: Period = 'all';
let seq = 0;
let last: Board | null = null;

export function start(): void {
  const params = new URLSearchParams(location.search);
  quiz = getQuiz(params.get('quiz') ?? '')?.id ?? 'world';
  period = params.get('period') === 'week' ? 'week' : 'all';

  const strip = document.querySelector<HTMLElement>('.lb-quizzes')!;
  strip.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-quiz]');
    const id = b?.dataset.quiz as QuizId | undefined;
    if (!b || !id || id === quiz) return;
    quiz = id;
    b.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    void load();
  });
  document.querySelector('.seg')!.addEventListener('click', (e) => {
    const p = (e.target as HTMLElement).closest<HTMLElement>('[data-period]')?.dataset.period as Period | undefined;
    if (p && p !== period) {
      period = p;
      void load();
    }
  });
  window.addEventListener('globechan-account', () => void load());
  // Phones: the chosen quiz may be off to the side of the swipeable row.
  const on = strip.querySelector<HTMLElement>(`[data-quiz="${quiz}"]`);
  if (on) strip.scrollLeft = on.offsetLeft - 14;
  void load();
}

const meta = (e: BoardEntry) => `${e.found}/${e.total} · ${formatClock(e.durationMs)}`;

function podium(entries: BoardEntry[], me: string | undefined): string {
  const top = [entries[1], entries[0], entries[2]];
  return `<div class="podium">${top
    .map((e, i) => {
      const place = [2, 1, 3][i];
      if (!e) return '<div></div>';
      return `<div class="pod p${place}${e.username === me ? ' me' : ''}">
        <div class="pod-av">${avatar(e.username, e.avatar)}<span class="pod-rank">${e.rank}</span></div>
        <span class="pod-name" title="${esc(e.username)}">${esc(e.username)}</span>
        <span class="pod-score">${fmt(e.score)}</span>
        <span class="pod-meta">${meta(e)}</span>
        <div class="pod-block"></div>
      </div>`;
    })
    .join('')}</div>`;
}

function row(e: BoardEntry, me: boolean): string {
  return `<li class="lb-row${me ? ' me' : ''}">
    <span class="lb-rank">${e.rank}</span>
    ${avatar(e.username, e.avatar)}
    <span class="lb-who"><span class="lb-name">${esc(e.username)}${me ? '<span class="you">you</span>' : ''}</span>
      <span class="lb-meta">${meta(e)}</span></span>
    <span class="lb-score">${fmt(e.score)}</span>
  </li>`;
}

async function load(): Promise<void> {
  const id = ++seq;
  const q = getQuiz(quiz)!;
  history.replaceState(null, '', `?quiz=${quiz}${period === 'week' ? '&period=week' : ''}`);
  document
    .querySelectorAll<HTMLElement>('[data-quiz]')
    .forEach((b) => b.setAttribute('aria-checked', String(b.dataset.quiz === quiz)));
  document
    .querySelectorAll<HTMLElement>('[data-period]')
    .forEach((b) => b.setAttribute('aria-checked', String(b.dataset.period === period)));
  const el = document.getElementById('board')!;
  // Keep the old board on screen for a quick switch; show the skeleton only on a slow one.
  const skel = setTimeout(() => {
    if (id === seq) el.innerHTML = '<div class="skel" aria-label="Loading"><i></i><i></i><i></i><i></i></div>';
  }, last ? 250 : 0);

  let board: Board;
  try {
    board = await api.leaderboard(quiz, period);
  } catch (e) {
    clearTimeout(skel);
    if (id !== seq) return;
    el.innerHTML = `<div class="lb-empty"><h2>Couldn’t load the leaderboard</h2>
      <p>${esc(e instanceof ApiError ? e.message : 'Check your connection and try again.')}</p>
      <button class="btn secondary" type="button" id="lb-retry">${icon('replay')} Try again</button></div>`;
    document.getElementById('lb-retry')!.addEventListener('click', () => void load());
    renderMe(null);
    return;
  }
  clearTimeout(skel);
  if (id !== seq) return;
  last = board;

  const mine = account.me?.username;
  const me = account.me ? board.me : null;
  if (!board.entries.length) {
    el.innerHTML = `<div class="lb-empty" style="--tile-bg:${REGION_COLORS[quiz].bg}">
      <span class="art">${regionIcon(quiz, 52)}</span>
      <h2>No ${esc(q.name)} runs ${period === 'week' ? 'this week' : 'yet'}</h2>
      <p>The top spot is yours for the taking.</p>
    </div>`;
  } else {
    const rest = board.entries.slice(3);
    const shown = board.entries.some((e) => e.username === me?.username);
    el.innerHTML = `
      ${podium(board.entries, mine)}
      ${
        rest.length || (me && !shown)
          ? `<ol class="lb-list">
              ${rest.map((e) => row(e, e.username === mine)).join('')}
              ${me && !shown ? `<li class="lb-gap" aria-hidden="true">···</li>${row(me, true)}` : ''}
            </ol>`
          : ''
      }
      <p class="lb-foot">${fmt(board.players)} player${board.players === 1 ? '' : 's'}</p>`;
  }
  renderMe(me);
}

/** The bar at the bottom: your rank and a play button, or a way to sign in. */
function renderMe(me: BoardEntry | null): void {
  const bar = document.getElementById('lb-me')!;
  const q = getQuiz(quiz)!;
  const play = `<a class="btn" href="/blitz/?quiz=${quiz}">${icon('bolt')}<span class="lbl">Play</span></a>`;
  if (account.me) {
    bar.innerHTML = `<div class="me-bar">
      ${me ? `<span class="me-rank">#${me.rank}</span>` : ''}
      ${avatar(account.me.username, account.me.avatar)}
      <span class="me-text"><b>${esc(account.me.username)}</b>
        <span>${me ? `${fmt(me.score)} · ${meta(me)}` : `No ${esc(q.name)} run ${period === 'week' ? 'this week' : 'yet'}`}</span></span>
      ${play}
    </div>`;
    return;
  }
  bar.innerHTML = `<div class="me-bar">
    <span class="me-text"><b>Get on the board</b><span>Sign in with Google</span></span>
    <button class="btn secondary" type="button" id="lb-signin">${icon('user')}<span class="lbl">Sign in</span></button>
    ${play}
  </div>`;
  document.getElementById('lb-signin')!.addEventListener('click', () => void account.openAuth());
}
