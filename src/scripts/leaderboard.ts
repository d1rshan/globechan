/** The leaderboard page: quiz tabs, all-time / last-7-days, and the player's own rank. */
import type { Board, BoardEntry, Period } from '../lib/api-types';
import { api, ApiError } from '../lib/api';
import { QUIZZES, formatClock, getQuiz, type QuizId } from '../lib/speedrun';
import { account } from './account';
import { avatar, esc, fmt } from './ui';

const MEDAL = ['', '🥇', '🥈', '🥉'];
let quiz: QuizId = 'world';
let period: Period = 'all';
let seq = 0;

export function start(): void {
  const params = new URLSearchParams(location.search);
  quiz = getQuiz(params.get('quiz') ?? '')?.id ?? 'world';
  period = params.get('period') === 'week' ? 'week' : 'all';

  document.querySelector('.board-tabs')!.addEventListener('click', (e) => {
    const id = (e.target as HTMLElement).closest<HTMLElement>('[data-quiz]')?.dataset.quiz as QuizId | undefined;
    if (id && id !== quiz) {
      quiz = id;
      load();
    }
  });
  document.querySelector('.board-period')!.addEventListener('click', (e) => {
    const p = (e.target as HTMLElement).closest<HTMLElement>('[data-period]')?.dataset.period as Period | undefined;
    if (p && p !== period) {
      period = p;
      load();
    }
  });
  window.addEventListener('globechan-account', () => load());
  load();
}

function row(e: BoardEntry, me: boolean): string {
  return `<tr class="${me ? 'me' : ''}">
    <td>${MEDAL[e.rank] ?? e.rank}</td>
    <td class="name"><span class="who">${avatar(e.username, e.avatar, 'row')}<span>${esc(e.username)}</span>${me ? ' <span aria-label="(you)">⭐</span>' : ''}</span></td>
    <td class="num score">${fmt(e.score)}</td>
    <td class="num hide-xs">${e.found}/${e.total}</td>
    <td class="num hide-sm">${formatClock(e.durationMs)}</td>
  </tr>`;
}

async function load(): Promise<void> {
  const id = ++seq;
  const q = getQuiz(quiz)!;
  history.replaceState(null, '', `?quiz=${quiz}${period === 'week' ? '&period=week' : ''}`);
  document.querySelectorAll<HTMLElement>('[data-quiz]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.quiz === quiz)));
  document.querySelectorAll<HTMLElement>('[data-period]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.period === period)));
  const el = document.getElementById('board')!;
  el.innerHTML = '<p class="board-empty">Loading…</p>';

  let board: Board;
  try {
    board = await api.leaderboard(quiz, period);
  } catch (e) {
    if (id !== seq) return;
    el.innerHTML = `<p class="board-empty">😕 ${esc(e instanceof ApiError ? e.message : 'Couldn’t load the leaderboard')}</p>`;
    return;
  }
  if (id !== seq) return;

  const me = account.me ? board.me : null;
  if (!board.entries.length) {
    el.innerHTML = `<p class="board-empty">No ${esc(q.name)} runs ${period === 'week' ? 'this week' : 'yet'}. Be the first! 🌱</p>`;
  } else {
    const below = me && !board.entries.some((e) => e.rank === me.rank && e.username === me.username);
    el.innerHTML = `
      <table class="board-table">
        <thead><tr><th>#</th><th>Player</th><th class="num">Score</th><th class="num hide-xs">Found</th><th class="num hide-sm">Time</th></tr></thead>
        <tbody>
          ${board.entries.map((e) => row(e, e.username === me?.username)).join('')}
          ${below ? `<tr class="gap"><td colspan="5">⋯</td></tr>${row(me!, true)}` : ''}
        </tbody>
      </table>
      <p class="board-sub" style="margin-top:8px">${fmt(board.players)} player${board.players === 1 ? '' : 's'}</p>`;
  }

  const cta = document.getElementById('board-cta')!;
  cta.innerHTML = `<a class="btn" href="/speedrun/?quiz=${quiz}">Play ${esc(q.name)} ${QUIZZES.find((x) => x.id === quiz)!.emoji}</a>`;
  if (!account.me) {
    cta.insertAdjacentHTML('beforeend', '<br><button type="button" class="linklike" id="board-login" style="margin-top:12px">Sign in to get on the board</button>');
    document.getElementById('board-login')!.addEventListener('click', () => account.openAuth());
  }
}
