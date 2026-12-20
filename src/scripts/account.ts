/**
 * The header's account button and menu, and the sign-in dialog. Runs on every page.
 * Other scripts read the signed-in player through `account` and hear about changes
 * through the `globechan-account` window event.
 *
 * Signing in uses a full-page redirect that comes back to the same
 * page. A first sign-in then has to pick a username; until then the player is `pending`
 * and doesn't count as signed in (`account.me` stays null). Just before leaving for the provider
 * a `globechan-before-auth` event fires, so a page can remember what it needs afterwards.
 *
 * Owners and admins get an "Admin" row in the menu. While an owner is impersonating someone,
 * a bar under the header says so on every page, with a button to stop (docs/admin.md).
 */
import type { Me } from '../lib/api-types';
import { api, ApiError, providerNames, type Provider } from '../lib/api';
import { icon } from '../lib/icons';
import { avatar, esc, profileUrl } from './ui';

/** Set just before the provider redirect, so the page we come back to knows to finish up. */
const RETURN_KEY = 'globechan:auth-return';

/** A signed-in player: one with a username. */
export type Player = Me & { username: string };

let me: Player | null = null;
let pending: Me | null = null;
let resolveReady: (m: Player | null) => void;
const ready = new Promise<Player | null>((r) => (resolveReady = r));

export const account = {
  /** Resolves once we know whether someone is signed in. */
  ready,
  /** The signed-in player, with a username. */
  get me() {
    return me;
  },
  /** Signed in but no username yet. */
  get pending() {
    return pending;
  },
  /** Re-fetch the player (e.g. after a run, for new personal bests). */
  async refresh(): Promise<Me | null> {
    try {
      set(await api.me(), false);
    } catch {
      /* offline: keep what we had */
    }
    return me;
  },
  openAuth,
};

function set(m: Me | null, announce = true): void {
  const full = m?.username ? (m as Player) : null;
  const changed = (full?.username ?? null) !== (me?.username ?? null);
  me = full;
  pending = m && !m.username ? m : null;
  renderButton();
  renderImpersonating(m?.impersonating ? m : null);
  if (announce || changed) window.dispatchEvent(new CustomEvent('globechan-account', { detail: me }));
}

/** Google's "G", as its sign-in branding guidelines ask. */
const GOOGLE_G = `<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
</svg>`;

let root: HTMLElement | null;
let menu: HTMLElement;
let toggle: HTMLButtonElement;

function renderButton(): void {
  if (!root) return;
  const who = me ?? pending;
  toggle.disabled = false;
  toggle.innerHTML = who
    ? avatar(me?.username ?? null, who.avatar)
    : `${icon('user', 19)}<span class="label">Sign in</span>`;
  toggle.classList.toggle('guest', !who);
  toggle.classList.toggle('signed-in', !!who);
  toggle.classList.toggle('has-pic', !!who?.avatar);
  toggle.classList.toggle('needs-name', !!pending);
  const requests = me?.requests ?? 0;
  // A small dot while friend requests are waiting.
  toggle.classList.toggle('has-dot', requests > 0);
  const label = me
    ? `Account: ${me.username}${requests ? ` (${requests} friend request${requests === 1 ? '' : 's'})` : ''}`
    : pending
      ? 'Pick a username'
      : 'Sign in';
  toggle.setAttribute('aria-label', label);
  toggle.title = me ? me.username : label;
  // Only a signed-in player has a menu; otherwise the button opens the dialog.
  toggle.setAttribute('aria-haspopup', me ? 'menu' : 'dialog');
  menu.innerHTML = me
    ? `<div class="acct-who">${avatar(me.username, me.avatar)}<span>${esc(me.username)}</span></div>
       <a class="menu-row" role="menuitem" href="${profileUrl(me.username)}">${icon('user', 20)} Your profile</a>
       <a class="menu-row" role="menuitem" href="/friends/">${icon('users', 20)} Friends${
         requests ? `<span class="menu-count" aria-label="${requests} waiting">${requests > 99 ? '99+' : requests}</span>` : ''
       }</a>
       ${me.impersonating ? '' : `<a class="menu-row" role="menuitem" href="/settings/">${icon('settings', 20)} Settings</a>`}
       ${me.role ? `<a class="menu-row" role="menuitem" href="/admin/">${icon('shield', 20)} Admin</a>` : ''}
       ${
         me.impersonating
           ? `<button class="menu-row" role="menuitem" type="button" data-act="stop-impersonating">${icon('eye', 20)} Stop viewing as ${esc(me.username)}</button>`
           : `<button class="menu-row" role="menuitem" type="button" data-act="logout">${icon('logout', 20)} Sign out</button>`
       }`
    : '';
}

// --- impersonation -----------------------------------------------------------------

let impBar: HTMLElement | null = null;

/** The "viewing as" bar while an owner is impersonating someone (or nothing). */
function renderImpersonating(m: Me | null): void {
  if (!m) {
    impBar?.remove();
    impBar = null;
    return;
  }
  if (!impBar) {
    impBar = document.createElement('div');
    impBar.className = 'imp-bar';
    impBar.setAttribute('role', 'status');
    impBar.addEventListener('click', (e) => {
      if ((e.target as HTMLElement).closest('[data-act="stop-impersonating"]')) void stopImpersonating();
    });
    document.body.appendChild(impBar);
  }
  impBar.innerHTML = `${icon('eye', 18)}<span>Viewing as <b>${esc(m.username ?? 'a new player')}</b></span>
    <button class="btn small" type="button" data-act="stop-impersonating">Stop</button>`;
}

/** Back to the owner's own session, on the admin page. */
async function stopImpersonating(): Promise<void> {
  try {
    await api.stopImpersonating();
  } catch (e) {
    if (e instanceof ApiError && e.status === 0) return; // offline: stay put
    // 401: the hour is up, nothing to go back to. (A 400 means another tab already stopped.)
    if (e instanceof ApiError && e.status === 401) await api.logout().catch(() => {});
  }
  location.assign('/admin/');
}

function openMenu(on: boolean): void {
  menu.hidden = !on;
  toggle.setAttribute('aria-expanded', String(on));
}

// --- dialog ------------------------------------------------------------------------

let dialog: HTMLDialogElement | null = null;

/**
 * Opens the sign-in dialog: provider buttons or the username picker for someone who
 * signed in but hasn't picked one. Resolves with the player once they're fully signed in,
 * or null if they closed it. (Continuing with a provider leaves the page, so that path never
 * resolves; the page we come back to picks up from there.)
 */
export function openAuth(error = ''): Promise<Me | null> {
  dialog?.remove();
  const d = document.createElement('dialog');
  d.className = 'auth';
  dialog = d;
  document.body.appendChild(d);

  return new Promise((resolve) => {
    let done: Me | null = null;

    const close = `<button class="icon-btn auth-x" type="button" data-act="close" aria-label="Close">${icon('close', 22)}</button>`;

    const drawProviders = () => {
      d.setAttribute('aria-label', 'Sign in');
      d.innerHTML = `
        <div class="auth-card">
          ${close}
          <p class="auth-brand"><img class="auth-art" src="/favicon.svg" alt="" width="52" height="52" /><span>globe<b>chan</b></span></p>
          <button class="btn secondary social" type="button" data-act="google" autofocus>${GOOGLE_G}<span>Continue with Google</span></button>
          <button class="btn secondary social" type="button" data-act="discord">
            <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true" fill="#5865f2">
              <path d="M20 5a18 18 0 0 0-4.6-1.5l-.6 1.3a17 17 0 0 0-5.6 0l-.6-1.3A18 18 0 0 0 4 5Q.3 10.4.6 17.4A18 18 0 0 0 6 20l1.2-1.9-1.9-.9.5-.4a14 14 0 0 0 12.4 0l.5.4-1.9.9L18 20a18 18 0 0 0 5.4-2.6Q23.7 10.4 20 5"/>
              <g fill="white"><ellipse cx="8" cy="12.4" rx="2" ry="2.3"/><ellipse cx="16" cy="12.4" rx="2" ry="2.3"/></g>
            </svg><span>Continue with Discord</span>
          </button>
          <button class="btn secondary social" type="button" data-act="github">
            <svg viewBox="0 0 16 16" width="20" height="20" aria-hidden="true"><path d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27.68 0 1.36.09 2 .27 1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.013 8.013 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>
            <span>Continue with GitHub</span>
          </button>
          <p class="auth-err" role="alert">${esc(error)}</p>
        </div>`;
    };

    const drawUsername = () => {
      d.setAttribute('aria-label', 'Pick a username');
      d.innerHTML = `
        <form class="auth-card" novalidate>
          ${close}
          <div id="avatar-preview">${avatar(null, null, 'big')}</div>
          <h2>Pick a username</h2>
          <label class="visually-hidden" for="auth-username">Username</label>
          <input id="auth-username" autofocus name="username" autocomplete="username" autocapitalize="off" spellcheck="false" required
            minlength="3" maxlength="20" pattern="[A-Za-z0-9_]+" placeholder="username" enterkeyhint="done" />
          <p class="auth-note">3–20 letters, numbers or _ · can’t be changed</p>
          <div id="avatar-choice"></div>
          <p class="auth-note">Your initial is public by default. If you choose a picture, it will be public instead.</p>
          <p class="auth-err" role="alert"></p>
          <button class="btn" type="submit">Save</button>
        </form>`;
      const form = d.querySelector('form')!;
      const input = form.elements.namedItem('username') as HTMLInputElement;
      const err = d.querySelector<HTMLElement>('.auth-err')!;
      const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
      let selected: Provider | null = null;
      const preview = form.querySelector<HTMLElement>('#avatar-preview')!;
      const choice = form.querySelector<HTMLElement>('#avatar-choice')!;
      const showPreview = (url: string | null) => {
        preview.innerHTML = avatar(input.value.trim(), url, 'big');
      };
      void api.avatarOptions().then(({ providers }) => {
        const available = providers.filter((p) => p.avatar);
        if (!available.length) return;
        choice.innerHTML = available.map(({ id }) =>
          `<label class="auth-picture"><input type="checkbox" value="${id}" /> Use my ${providerNames[id]} picture</label>`
        ).join('');
        const boxes = choice.querySelectorAll('input');
        boxes.forEach((box, index) => box.addEventListener('change', () => {
          boxes.forEach((other) => { if (other !== box) other.checked = false; });
          selected = box.checked ? available[index].id : null;
          showPreview(selected ? available[index].avatar : null);
        }));
      }).catch(() => {
        choice.textContent = 'Pictures unavailable. You can choose one later.';
      });
      input.focus();
      input.addEventListener('input', () => {
        err.textContent = '';
        if (!selected) showPreview(null);
      });
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = input.value.trim();
        if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return void (err.textContent = 'Use 3–20 letters, numbers or _');
        submit.disabled = true;
        err.textContent = '';
        try {
          await api.pickUsername(username, selected);
          done = await api.me();
          set(done);
          d.close();
        } catch (ex) {
          err.textContent = ex instanceof ApiError ? ex.message : 'Something went wrong';
          submit.disabled = false;
          input.focus();
        }
      });
    };

    d.addEventListener('click', async (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-act]');
      const act = btn?.dataset.act;
      if (act === 'close' || e.target === d) d.close();
      if (act === 'logout') {
        await logout();
        d.close();
      }
      if (act === 'google' || act === 'discord' || act === 'github') {
        const buttons = d.querySelectorAll<HTMLButtonElement>('.social');
        buttons.forEach((b) => (b.disabled = true));
        const err = d.querySelector<HTMLElement>('.auth-err')!;
        err.textContent = '';
        try {
          const { url } = await api.socialSignIn(act, location.pathname + location.search);
          window.dispatchEvent(new Event('globechan-before-auth'));
          sessionStorage.setItem(RETURN_KEY, '1');
          location.assign(url);
        } catch (ex) {
          err.textContent = ex instanceof ApiError ? ex.message : 'Something went wrong';
          buttons.forEach((b) => (b.disabled = false));
        }
      }
    });
    d.addEventListener('close', () => {
      d.remove();
      if (dialog === d) dialog = null;
      resolve(done);
    });
    if (pending) drawUsername();
    else drawProviders();
    d.showModal();
  });
}

async function logout(): Promise<void> {
  await api.logout().catch(() => {});
  set(null);
}

/**
 * Back from the provider: Better Auth adds ?error=… when sign-in failed. Strips it from the
 * address bar and says what happened, or asks a new player for a username.
 */
function afterRedirect(): void {
  let returning = false;
  try {
    returning = sessionStorage.getItem(RETURN_KEY) === '1';
    sessionStorage.removeItem(RETURN_KEY);
  } catch {
    /* storage blocked */
  }
  const url = new URL(location.href);
  const error = url.searchParams.get('error');
  if (error !== null) {
    url.searchParams.delete('error');
    url.searchParams.delete('error_description');
    history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  }
  if (!returning) return;
  if (error !== null && !me && !pending) {
    let message = 'Couldn’t sign in. Try again?';
    if (error === 'access_denied') message = '';
    if (error === 'BANNED_USER') message = 'This account is banned.';
    if (error === 'email_not_verified') message = 'Verify your email with your sign-in provider first.';
    void openAuth(message);
  } else if (pending) void openAuth();
}

// --- boot --------------------------------------------------------------------------

function init(): void {
  // A profile picture that won't load (expired URL, offline) falls back to the initial.
  document.addEventListener(
    'error',
    (e) => {
      const img = e.target;
      if (!(img instanceof HTMLImageElement) || !img.classList.contains('av')) return;
      const s = document.createElement('span');
      s.className = `${img.className} av-letter`;
      s.setAttribute('aria-hidden', 'true');
      s.textContent = img.dataset.initial ?? '?';
      img.replaceWith(s);
    },
    true
  );

  root = document.getElementById('account');
  if (root) {
    root.insertAdjacentHTML('beforeend', '<div class="popover acct-menu" id="acct-menu" role="menu" hidden></div>');
    toggle = root.querySelector('button')!;
    toggle.setAttribute('aria-controls', 'acct-menu');
    menu = root.querySelector<HTMLElement>('.acct-menu')!;
    toggle.addEventListener('click', () => {
      if (me) openMenu(Boolean(menu.hidden));
      else void openAuth();
    });
    menu.addEventListener('click', async (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
      if (!act) return;
      openMenu(false);
      if (act === 'logout') await logout();
      if (act === 'stop-impersonating') await stopImpersonating();
    });
    document.addEventListener('pointerdown', (e) => {
      if (!menu.hidden && !root!.contains(e.target as Node)) openMenu(false);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !menu.hidden) {
        openMenu(false);
        toggle.focus();
      }
    });
  }
  api
    .me()
    .then((m) => set(m, false))
    .catch(() => set(null, false))
    .finally(() => {
      resolveReady(me);
      afterRedirect();
    });
}

init();
