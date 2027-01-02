/**
 * The leaderboard page: quiz picker, global / friends, a top-3 podium, the rest as a list
 * (global: 50 at a time, "Show more" for the next page), and a bar pinned to the bottom with
 * the player's own global rank (or a way in). Every player links to their profile.
 */
import type { Board, BoardEntry, Scope } from '../lib/api-types';
import { games } from '../lib/games';
import { api, ApiError } from '../lib/api';
import { ALL_QUIZZES, formatClock, getQuiz, type QuizId } from '../lib/quiz';
import { REGION_COLORS, icon, regionIcon } from '../lib/icons';
import { sfx } from '../lib/sound';
import { account } from './account';
import { avatar, esc, fmt, profileUrl } from './ui';
import { boardSkeleton } from './skeleton';

let quiz: QuizId = 'world';
let scope: Scope = 'global';
let seq = 0;
/** The board on screen, with every page loaded so far in `entries`. */
let last: Board | null = null;
let loadingMore = false;

export function start(): void {
  const params = new URLSearchParams(location.search);
  quiz = getQuiz(params.get('quiz') ?? '')?.id ?? 'world';
  // An old ?period= link is ignored: there is only all time now.
  scope = params.get('scope') === 'friends' ? 'friends' : 'global';

  const strip = document.querySelector<HTMLElement>('.quiz-strip')!;
  strip.addEventListener('click', (e) => {
    const b = (e.target as HTMLElement).closest<HTMLElement>('[data-quiz]');
    const mode = getQuiz(quiz)!.mode;
    const id = ALL_QUIZZES.find((q) => q.mode === mode && q.region === b?.dataset.quiz)?.id;
    if (!b || !id || id === quiz) return;
    quiz = id;
    b.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
    void load();
  });
  const gamesStrip = document.querySelector<HTMLElement>('.lb-game-strip')!;
  const arrows = document.querySelectorAll<HTMLButtonElement>('[data-games-scroll]');
  const updateArrows = () => {
    const overflowing = gamesStrip.scrollWidth > gamesStrip.clientWidth + 1;
    arrows[0].hidden = !overflowing || gamesStrip.scrollLeft <= 4;
    arrows[1].hidden = !overflowing || gamesStrip.scrollLeft + gamesStrip.clientWidth >= gamesStrip.scrollWidth - 1;
    arrows.forEach((arrow) => { arrow.disabled = arrow.hasAttribute('hidden'); });
  };
  gamesStrip.addEventListener('scroll', updateArrows);
  new ResizeObserver(updateArrows).observe(gamesStrip);
  arrows.forEach((arrow) => arrow.addEventListener('click', () => {
    const card = gamesStrip.querySelector<HTMLElement>('.lb-game')!;
    const gap = parseFloat(getComputedStyle(gamesStrip).columnGap) || 0;
    gamesStrip.scrollBy({ left: Number(arrow.dataset.gamesScroll) * (card.offsetWidth + gap), behavior: 'smooth' });
  }));
  gamesStrip.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest<HTMLElement>('[data-mode]');
    const { region } = getQuiz(quiz)!;
    const selected = ALL_QUIZZES.find((q) => q.mode === button?.dataset.mode && q.region === region);
    if (!selected || selected.id === quiz) return;
    quiz = selected.id;
    void load();
  });
  document.querySelector('.lb-filters .seg')!.addEventListener('click', (e) => {
    const sc = (e.target as HTMLElement).closest<HTMLElement>('[data-scope]')?.dataset.scope as Scope | undefined;
    if (sc && sc !== scope) {
      scope = sc;
      void load();
    }
  });
  const board = document.getElementById('board')!;
  board.innerHTML = boardSkeleton();
  void account.ready.then(() => window.addEventListener('globechan-account', () => {
    // Never retain the previous viewer's friends or rank while a new board loads.
    last = null;
    board.innerHTML = boardSkeleton();
    document.getElementById('lb-me')!.replaceChildren();
    void load();
  }));
  void load();
  // Phones: the chosen quiz may be off to the side of the swipeable row.
  const on = strip.querySelector<HTMLElement>(`[data-quiz="${getQuiz(quiz)!.region}"]`);
  if (on) strip.scrollLeft = on.offsetLeft - 14;
  updateArrows();
}

const meta = (e: BoardEntry) => `${e.found}/${e.total} · ${formatClock(e.durationMs)}`;

function podium(entries: BoardEntry[], me: string | undefined): string {
  const top = [entries[1], entries[0], entries[2]];
  return `<div class="podium">${top
    .map((e, i) => {
      const place = [2, 1, 3][i];
      if (!e) return '<div></div>';
      return `<a class="pod p${place}${e.username === me ? ' me' : ''}" href="${profileUrl(e.username)}">
        <div class="pod-av">${avatar(e.username, e.avatar)}<span class="pod-rank">${e.rank}</span></div>
        <span class="pod-name" title="${esc(e.username)}">${esc(e.username)}</span>
        <span class="pod-score">${fmt(e.score)}</span>
        <span class="pod-meta">${meta(e)}</span>
        <div class="pod-block"></div>
      </a>`;
    })
    .join('')}</div>`;
}

function row(e: BoardEntry, me: boolean, cls = ''): string {
  return `<li${cls ? ` class="${cls}"` : ''}><a class="lb-row${me ? ' me' : ''}" href="${profileUrl(e.username)}">
    <span class="lb-rank">${e.rank}</span>
    ${avatar(e.username, e.avatar)}
    <span class="lb-who"><span class="lb-name">${esc(e.username)}${me ? '<span class="you">you</span>' : ''}</span>
      <span class="lb-meta">${meta(e)}</span></span>
    <span class="lb-score">${fmt(e.score)}</span>
  </a></li>`;
}

async function load(): Promise<void> {
  const id = ++seq;
  loadingMore = false;
  // The old board stays up while the new one loads; its "Show more" must not page the new selection.
  document.getElementById('lb-more')?.replaceChildren();
  const q = getQuiz(quiz)!;
  history.replaceState(null, '', `?quiz=${quiz}${scope === 'friends' ? '&scope=friends' : ''}`);
  document
    .querySelectorAll<HTMLElement>('[data-quiz]')
    .forEach((b) => b.setAttribute('aria-checked', String(b.dataset.quiz === q.region)));
  document.querySelectorAll<HTMLElement>('[data-mode]').forEach((b) => {
    const selected = b.dataset.mode === q.mode;
    b.setAttribute('aria-checked', String(selected));
    if (selected) b.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  });
  document
    .querySelectorAll<HTMLElement>('[data-scope]')
    .forEach((b) => b.setAttribute('aria-checked', String(b.dataset.scope === scope)));
  const el = document.getElementById('board')!;

  // Friends need an account: wait for the first check, then read the current player
  // (`ready` settles once, but signing in or out later changes `account.me`).
  if (scope === 'friends') await account.ready;
  if (scope === 'friends' && !account.me && id === seq) {
    last = null;
    el.innerHTML = `<div class="empty">
      <span class="art">${icon('users', 40)}</span>
      <h2>You vs your friends</h2>
      <p>Sign in to add friends and see how you stack up.</p>
      <button class="btn" type="button" id="lb-friends-in">${icon('user')} Sign in</button></div>`;
    document.getElementById('lb-friends-in')!.addEventListener('click', () => void account.openAuth());
    renderMe(null);
    return;
  }
  if (id !== seq) return;
  // Keep the old board on screen for a quick switch; show the skeleton only on a slow one.
  const skel = setTimeout(() => {
    if (id === seq) el.innerHTML = boardSkeleton();
  }, last ? 250 : 0);

  let board: Board;
  try {
    // Global results can load while the header checks the session. Wait for both to mark "you".
    [board] = await Promise.all([api.leaderboard(quiz, scope), account.ready]);
  } catch (e) {
    await account.ready;
    clearTimeout(skel);
    if (id !== seq) return;
    el.innerHTML = `<div class="empty"><h2>Couldn’t load the leaderboard</h2>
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
  const me = board.me?.username === mine ? board.me : null;
  const friends = board.scope === 'friends';
  const findFriends = `<a href="/friends/">Find friends</a>`;
  if (!board.entries.length) {
    el.innerHTML = `<div class="empty" style="--tile-bg:${REGION_COLORS[q.region].bg}">
      <span class="art">${regionIcon(q.region, 52)}</span>
      <h2>No ${esc(q.name)} runs ${friends ? 'from your friends' : 'yet'}</h2>
      <p>${friends ? `Play one, or ${findFriends.replace('Find', 'find')}.` : 'The top spot is yours for the taking.'}</p>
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
              ${me && !shown ? `<li class="lb-gap" aria-hidden="true">···</li>${row(me, true, 'lb-mine')}` : ''}
            </ol>`
          : ''
      }
      <div class="lb-more" id="lb-more"></div>
      ${friends ? `<p class="lb-foot">${findFriends}</p>` : ''}`;
  }
  renderMore(false);
  renderMe(me);
}

/** "Show more" under the list while the global board has another page; after a failed fetch, a retry. */
function renderMore(failed: boolean): void {
  const slot = document.getElementById('lb-more');
  if (!slot) return;
  if (!last?.next) {
    slot.innerHTML = '';
    return;
  }
  let btn = slot.querySelector<HTMLButtonElement>('button');
  // The button is kept across states, so keyboard focus stays on it.
  if (!btn) {
    slot.innerHTML = '<p class="lb-more-err" role="status"></p><button class="btn secondary small" type="button"></button>';
    btn = slot.querySelector('button')!;
    btn.addEventListener('click', () => {
      if (loadingMore) return;
      sfx.tap();
      void loadMore();
    });
  }
  slot.querySelector('.lb-more-err')!.textContent = failed ? 'Couldn’t load more players.' : '';
  btn.setAttribute('aria-busy', String(loadingMore));
  btn.setAttribute('aria-disabled', String(loadingMore));
  btn.innerHTML = loadingMore
    ? 'Loading…'
    : failed
      ? `${icon('replay', 18)} Try again`
      : `${icon('chevron-down', 18)} Show more`;
}

/** Appends the next 50 to the list. Your own row after the gap goes once the list reaches you. */
async function loadMore(): Promise<void> {
  const board = last;
  // Only page the board on screen, and only while it's still the selected one.
  if (!board?.next || board.quiz !== quiz || board.scope !== scope) return;
  const id = seq;
  const stale = () => id !== seq || last !== board;
  loadingMore = true;
  renderMore(false);
  let page: Board;
  try {
    page = await api.leaderboard(board.quiz, board.scope, board.next);
  } catch {
    if (stale()) return;
    loadingMore = false;
    renderMore(true);
    return;
  }
  if (stale()) return;
  loadingMore = false;
  last = { ...board, next: page.next, players: page.players, entries: [...board.entries, ...page.entries] };
  const list = document.querySelector<HTMLElement>('#board .lb-list');
  const mine = account.me?.username;
  const rows = page.entries.map((e) => row(e, e.username === mine)).join('');
  const gap = list?.querySelector('.lb-gap');
  if (gap) gap.insertAdjacentHTML('beforebegin', rows);
  else list?.insertAdjacentHTML('beforeend', rows);
  if (page.entries.some((e) => e.username === mine)) {
    gap?.remove();
    list?.querySelector('.lb-mine')?.remove();
  }
  renderMore(false);
}

/** The bar at the bottom: your rank and a play button, or a way to sign in. */
function renderMe(me: Board['me']): void {
  const bar = document.getElementById('lb-me')!;
  const q = getQuiz(quiz)!;
  const game = games.find((g) => g.mode === q.mode)!;
  const play = `<a class="btn" href="/${game.id}/?quiz=${q.region}">${icon('bolt')}<span class="lbl">Play</span></a>`;
  if (account.me) {
    // Always the global rank, in the friends view too.
    bar.innerHTML = `<div class="me-bar">
      <a class="me-link" href="${profileUrl(account.me.username)}">
        ${me ? `<span class="me-rank">#${me.globalRank ?? me.rank}${scope === 'friends' ? '<small>global</small>' : ''}</span>` : ''}
        ${avatar(account.me.username, account.me.avatar)}
        <span class="me-text"><b>${esc(account.me.username)}</b>
          <span>${me ? `${fmt(me.score)} · ${meta(me)}` : `No ${esc(q.name)} run yet`}</span></span>
      </a>
      ${play}
    </div>`;
    return;
  }
  bar.innerHTML = `<div class="me-bar">
    <span class="me-text"><b>Get on the board</b><span>Sign in</span></span>
    <button class="btn secondary" type="button" id="lb-signin">${icon('user')}<span class="lbl">Sign in</span></button>
    ${play}
  </div>`;
  document.getElementById('lb-signin')!.addEventListener('click', () => void account.openAuth());
}
