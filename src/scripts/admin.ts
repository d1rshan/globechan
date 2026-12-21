/**
 * The admin dashboard (docs/admin.md): every account, newest first, with search and paging.
 * Owners also get ban/unban and impersonate on each player's row. The server decides who may
 * see and do what; this page only hides what the viewer can't use.
 */
import type { AdminUser, AdminUsers } from '../lib/api-types';
import { api, ApiError } from '../lib/api';
import { icon } from '../lib/icons';
import { account } from './account';
import { $, avatar, esc, fmt, profileUrl } from './ui';
import { adminListSkeleton } from './skeleton';

let query = '';
let seq = 0;
let page: AdminUsers | null = null;
let loadingMore = false;

const errMsg = (e: unknown, fallback: string) => (e instanceof ApiError ? e.message : fallback);

const regionNames = (() => {
  try {
    return new Intl.DisplayNames(['en'], { type: 'region' });
  } catch {
    return null;
  }
})();

/** "India" for IN; the code itself if the browser doesn't know it. */
function countryName(code: string): string {
  if (code === 'T1') return 'Tor'; // Cloudflare's code for Tor exits
  try {
    return regionNames?.of(code) ?? code;
  } catch {
    return code;
  }
}

const joined = (ms: number) => new Date(ms).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });

function row(u: AdminUser, owner: boolean): string {
  const name = u.username
    ? `<a href="${profileUrl(u.username)}">${esc(u.username)}</a>`
    : `<span class="none">no username yet</span>`;
  const chips = [u.role ? `<span class="chip ${u.role}">${u.role}</span>` : '', u.banned ? '<span class="chip banned">banned</span>' : ''].join('');
  // Owners and admins can't be banned or impersonated (the server refuses too). Nor can
  // someone still picking a username be viewed: the pick is permanent and theirs to make.
  const acts =
    owner && !u.role
      ? `<span class="admin-acts">
          ${
            u.banned
              ? `<button class="btn small secondary" type="button" data-act="unban" data-id="${esc(u.id)}">${icon('check', 18)} Unban</button>`
              : `<button class="btn small secondary" type="button" data-act="ban" data-id="${esc(u.id)}">${icon('lock', 18)} Ban</button>`
          }
          ${u.banned || !u.username ? '' : `<button class="btn small lilac" type="button" data-act="impersonate" data-id="${esc(u.id)}">${icon('eye', 18)} View as</button>`}
        </span>`
      : '';
  return `<li class="person admin-user">
    ${avatar(u.username, u.avatar)}
    <div class="admin-who">
      <span class="handle">${name}${chips}</span>
      <span class="sub">${esc(u.name)} · ${esc(u.email)}</span>
      <span class="meta">
        <span>${icon('calendar', 15)} ${joined(u.createdAt)}</span>
        <span>${icon('pin', 15)} ${u.country ? esc(countryName(u.country)) : 'Unknown'}</span>
      </span>
      ${u.banned && u.banReason ? `<span class="sub ban-reason">${esc(u.banReason)}</span>` : ''}
    </div>
    ${acts}
  </li>`;
}

function renderList(): void {
  const el = document.getElementById('admin-list');
  if (!el || !page) return;
  const owner = page.viewer === 'owner';
  $('admin-count').textContent = fmt(page.total);
  el.innerHTML = page.users.length
    ? `<ul class="people">${page.users.map((u) => row(u, owner)).join('')}</ul>`
    : `<p class="search-note">${query.trim() ? `No accounts matching “${esc(query.trim())}”` : 'No accounts yet'}</p>`;
  renderMore(false);
}

function renderMore(failed: boolean): void {
  const slot = document.getElementById('admin-more');
  if (!slot) return;
  if (!page?.next && !failed) {
    slot.innerHTML = '';
    return;
  }
  slot.innerHTML = `${failed ? '<p class="search-note err" role="status">Couldn’t load more.</p>' : ''}
    <button class="btn secondary small" type="button" data-act="more" ${loadingMore ? 'aria-busy="true" disabled' : ''}>
      ${loadingMore ? 'Loading…' : failed ? `${icon('replay', 18)} Try again` : `${icon('chevron-down', 18)} Show more`}
    </button>`;
}

/** The first page for the current search. Older answers to earlier searches are dropped. */
async function load(): Promise<void> {
  const id = ++seq;
  // A pending "Show more" belongs to the old search and will be dropped; don't let it hold
  // the new search's button disabled.
  loadingMore = false;
  try {
    const res = await api.adminUsers(query.trim());
    if (id !== seq) return;
    page = res;
    showError('');
    renderList();
  } catch (e) {
    if (id !== seq) return;
    if (e instanceof ApiError && (e.status === 401 || e.status === 403)) return notAllowed();
    showError(errMsg(e, 'Couldn’t load accounts'));
  }
}

async function loadMore(): Promise<void> {
  if (!page?.next || loadingMore) return;
  const id = seq;
  loadingMore = true;
  renderMore(false);
  try {
    const res = await api.adminUsers(query.trim(), page.next);
    if (id !== seq) return; // load() already reset loadingMore for the new search
    loadingMore = false;
    // Offsets shift when someone signs up between pages: skip rows already shown.
    const shown = new Set(page.users.map((u) => u.id));
    page = { ...res, users: [...page.users, ...res.users.filter((u) => !shown.has(u.id))] };
    renderList();
  } catch {
    if (id !== seq) return;
    loadingMore = false;
    renderMore(true);
  }
}

const showError = (msg: string) => {
  const err = document.getElementById('admin-err');
  if (err) err.textContent = msg;
};

/** A small confirm dialog in the sign-in dialog's style; `run` gets the reason typed (or ''). It stays open on an error. */
function confirmDialog(opts: { title: string; note: string; action: string; reason?: boolean; run: (reason: string) => Promise<void> }): void {
  const d = document.createElement('dialog');
  d.className = 'auth';
  d.setAttribute('aria-label', opts.title);
  d.innerHTML = `<form class="auth-card" novalidate>
    <button class="icon-btn auth-x" type="button" data-act="close" aria-label="Close">${icon('close', 22)}</button>
    <h2>${esc(opts.title)}</h2>
    <p class="auth-note">${esc(opts.note)}</p>
    ${opts.reason ? '<label class="visually-hidden" for="ban-reason">Reason</label><input id="ban-reason" name="reason" maxlength="200" placeholder="Reason (optional)" autocomplete="off" />' : ''}
    <p class="auth-err" role="alert"></p>
    <div class="admin-dialog-acts">
      <button class="btn secondary" type="button" data-act="close">Cancel</button>
      <button class="btn${opts.reason ? ' coral' : ' lilac'}" type="submit">${esc(opts.action)}</button>
    </div>
  </form>`;
  document.body.appendChild(d);
  const form = d.querySelector('form')!;
  const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  d.addEventListener('click', (e) => {
    if ((e.target as HTMLElement).closest('[data-act="close"]') || e.target === d) d.close();
  });
  d.addEventListener('close', () => d.remove());
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    submit.disabled = true;
    const reason = (form.elements.namedItem('reason') as HTMLInputElement | null)?.value.trim() ?? '';
    try {
      await opts.run(reason);
      d.close();
    } catch (ex) {
      d.querySelector('.auth-err')!.textContent = errMsg(ex, 'Something went wrong');
      submit.disabled = false;
    }
  });
  d.showModal();
}

const label = (u: AdminUser) => u.username ?? u.email;

async function act(action: string, id: string, btn: HTMLButtonElement): Promise<void> {
  const u = page?.users.find((x) => x.id === id);
  if (!u) return;
  if (action === 'ban') {
    confirmDialog({
      title: `Ban ${label(u)}?`,
      note: 'Signs them out everywhere and stops them signing in.',
      action: 'Ban',
      reason: true,
      run: async (reason) => {
        await api.ban(u.id, reason || undefined);
        Object.assign(u, { banned: true, banReason: reason || 'No reason' });
        renderList();
      },
    });
  } else if (action === 'unban') {
    btn.disabled = true;
    try {
      await api.unban(u.id);
      Object.assign(u, { banned: false, banReason: null });
      showError('');
      renderList();
    } catch (e) {
      showError(errMsg(e, 'Couldn’t unban'));
      btn.disabled = false;
    }
  } else if (action === 'impersonate') {
    confirmDialog({
      title: `View as ${label(u)}?`,
      note: 'You’ll use the site as them for up to an hour. Stop any time from the bar at the top.',
      action: 'View as',
      run: async () => {
        await api.impersonate(u.id);
        location.assign(u.username ? profileUrl(u.username) : '/');
      },
    });
  }
}

function notAllowed(): void {
  const signedIn = Boolean(account.me ?? account.pending);
  $('admin-app').innerHTML = `<section class="box"><div class="empty">
    <span class="art">${icon('lock', 40)}</span>
    <h2>Not allowed</h2>
    <p>This page is for admins.</p>
    ${signedIn ? '' : `<button class="btn" type="button" id="admin-in">${icon('user')} Sign in</button>`}
  </div></section>`;
  document.getElementById('admin-in')?.addEventListener('click', () => void account.openAuth());
}

function dashboard(): void {
  $('admin-app').innerHTML = `
    <section class="box">
      <div class="box-head"><h2>${icon('users', 22)} Players <span class="count" id="admin-count"></span></h2></div>
      <label class="search" for="admin-q">
        ${icon('search', 20)}
        <span class="visually-hidden">Search accounts</span>
        <input id="admin-q" type="search" autocomplete="off" autocapitalize="off" spellcheck="false" maxlength="64"
          placeholder="Username or email" enterkeyhint="search" />
      </label>
      <p class="search-note err" id="admin-err" role="alert"></p>
      <div id="admin-list" aria-live="polite">${adminListSkeleton()}</div>
      <div class="admin-more" id="admin-more"></div>
    </section>`;
  const input = $<HTMLInputElement>('admin-q');
  let timer = 0;
  input.addEventListener('input', () => {
    query = input.value;
    clearTimeout(timer);
    timer = window.setTimeout(() => void load(), 250);
  });
  void load();
}

export async function start(): Promise<void> {
  $('admin-app').addEventListener('click', (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-act]');
    if (!btn) return;
    if (btn.dataset.act === 'more') void loadMore();
    else if (btn.dataset.id) void act(btn.dataset.act!, btn.dataset.id, btn);
  });
  await account.ready;
  // Only an owner or admin gets the dashboard; the server checks again on every request.
  const draw = () => ((account.me ?? account.pending)?.role ? dashboard() : notAllowed());
  let role = (account.me ?? account.pending)?.role ?? null;
  draw();
  window.addEventListener('globechan-account', () => {
    const now = (account.me ?? account.pending)?.role ?? null;
    if (now === role) return;
    role = now;
    draw();
  });
}
