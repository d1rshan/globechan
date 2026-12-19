/**
 * The friends page (docs/friends.md): find players by username, answer requests, see
 * who's waiting on you, and your friends, each linking to their profile.
 */
import type { FriendState, FriendsList, Person, UserSearch } from '../lib/api-types';
import { api, ApiError } from '../lib/api';
import { icon } from '../lib/icons';
import { account } from './account';
import { bindFriendButtons, friendButtons, type FriendButtonOpts } from './friend-ui';
import { $, avatar, esc, profileUrl } from './ui';

let list: FriendsList | null = null;
let results: UserSearch['users'] = [];
let query = '';
let searchSeq = 0;

function person(p: Person, state: FriendState, opts: FriendButtonOpts = {}): string {
  return `<li class="person">
    <a class="person-name" href="${profileUrl(p.username)}">${avatar(p.username, p.avatar)}<span>${esc(p.username)}</span></a>
    <span class="person-acts">${friendButtons(state, p.username, opts)}</span>
  </li>`;
}

const section = (id: string, title: string, iconName: Parameters<typeof icon>[0], people: string, count?: number) => `
  <section class="box" id="${id}">
    <div class="box-head"><h2>${icon(iconName, 22)} ${title}${count ? ` <span class="count">${count}</span>` : ''}</h2></div>
    ${people}
  </section>`;

function renderLists(): void {
  const el = $('friends-lists');
  if (!list) return;
  const { friends, incoming, outgoing } = list;
  el.innerHTML = [
    incoming.length
      ? section('requests', 'Requests', 'user-plus', `<ul class="people">${incoming.map((p) => person(p, 'incoming')).join('')}</ul>`, incoming.length)
      : '',
    section(
      'friends',
      'Friends',
      'users',
      friends.length
        ? `<ul class="people">${friends.map((p) => person(p, 'friends', { menuOnly: true })).join('')}</ul>`
        : `<div class="empty small"><p>No friends yet. Search for someone above.</p></div>`,
      friends.length
    ),
    outgoing.length
      ? section('sent', 'Sent', 'clock', `<ul class="people">${outgoing.map((p) => person(p, 'outgoing')).join('')}</ul>`)
      : '',
  ].join('');
}

function renderResults(): void {
  const el = $('search-results');
  const q = query.trim().replace(/^@/, '');
  if (q.length < 2) {
    el.innerHTML = '';
    return;
  }
  el.innerHTML = results.length
    ? `<ul class="people">${results.map((u) => person(u, u.state, { short: true })).join('')}</ul>`
    : `<p class="search-note">No players starting with “${esc(q)}”</p>`;
}

async function search(): Promise<void> {
  const id = ++searchSeq;
  const q = query.trim().replace(/^@/, '');
  if (q.length < 2) {
    results = [];
    renderResults();
    return;
  }
  try {
    const res = await api.searchUsers(q);
    if (id !== searchSeq) return;
    results = res.users;
  } catch (e) {
    if (id !== searchSeq) return;
    results = [];
    $('search-results').innerHTML = `<p class="search-note">${esc(e instanceof ApiError ? e.message : 'Couldn’t search')}</p>`;
    return;
  }
  renderResults();
}

async function loadLists(): Promise<void> {
  try {
    list = await api.friends();
    renderLists();
  } catch (e) {
    $('friends-lists').innerHTML = `<section class="box"><div class="empty small">
      <h3>Couldn’t load your friends</h3><p>${esc(e instanceof ApiError ? e.message : 'Check your connection and try again.')}</p>
      <button class="btn secondary" type="button" id="friends-retry">${icon('replay')} Try again</button></div></section>`;
    $('friends-retry').addEventListener('click', () => void loadLists());
  }
}

function signedOut(): void {
  $('friends-app').innerHTML = `<section class="box"><div class="empty">
    <span class="art">${icon('users', 40)}</span>
    <h2>Play with friends</h2>
    <p>Sign in to add friends and compare blitz scores.</p>
    <button class="btn" type="button" id="friends-in">${icon('user')} Sign in</button>
  </div></section>`;
  $('friends-in').addEventListener('click', () => void account.openAuth());
}

function signedIn(): void {
  const app = $('friends-app');
  app.innerHTML = `
    <section class="box search-box">
      <label class="search" for="friend-q">
        ${icon('search', 20)}
        <span class="visually-hidden">Find players</span>
        <input id="friend-q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="21"
          placeholder="Find players by username" enterkeyhint="search" />
      </label>
      <p class="search-note err" id="friends-err" role="alert"></p>
      <div id="search-results" aria-live="polite"></div>
    </section>
    <div id="friends-lists"><section class="box"><div class="skel" aria-label="Loading"><i></i><i></i></div></section></div>`;
  const input = $<HTMLInputElement>('friend-q');
  let timer = 0;
  input.addEventListener('input', () => {
    query = input.value;
    clearTimeout(timer);
    timer = window.setTimeout(() => void search(), 220);
  });
  void loadLists();
}

const showError = (msg: string) => {
  const err = document.getElementById('friends-err');
  if (err) err.textContent = msg;
};

export async function start(): Promise<void> {
  bindFriendButtons(
    $('friends-app'),
    (username, state) => {
      showError('');
      const r = results.find((u) => u.username === username);
      if (r) r.state = state;
      renderResults();
      void loadLists();
    },
    showError
  );
  const draw = (signed: boolean) => (signed ? signedIn() : signedOut());
  let signed = Boolean(await account.ready);
  draw(signed);
  window.addEventListener('globechan-account', () => {
    if (Boolean(account.me) === signed) return;
    signed = Boolean(account.me);
    draw(signed);
  });
}
