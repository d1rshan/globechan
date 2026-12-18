/**
 * The header's account button and menu, and the sign-in dialog. Runs on every page.
 * Other scripts read the signed-in player through `account` and hear about changes
 * through the `globechan-account` window event.
 *
 * Signing in is "Continue with Google", a full-page redirect that comes back to the same
 * page. A first sign-in then has to pick a username; until then the player is `pending`
 * and doesn't count as signed in (`account.me` stays null). Just before leaving for Google
 * a `globechan-before-auth` event fires, so a page can remember what it needs afterwards.
 */
import type { Me } from '../lib/api-types';
import { api, ApiError } from '../lib/api';
import { avatar, esc } from './ui';

/** Set just before the Google redirect, so the page we come back to knows to finish up. */
const RETURN_KEY = 'globechan:auth-return';

/** A signed-in player: one with a username. */
export type Player = Me & { username: string };

let me: Player | null = null;
let pending: Me | null = null;
let resolveReady: (m: Player | null) => void;
const ready = new Promise<Player | null>((r) => (resolveReady = r));

export interface AuthOptions {
  /** One line under the title, e.g. why signing in helps right now. */
  reason?: string;
}

export const account = {
  /** Resolves once we know whether someone is signed in. */
  ready,
  /** The signed-in player, with a username. */
  get me() {
    return me;
  },
  /** Signed in with Google but no username yet. */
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
  if (announce || changed) window.dispatchEvent(new CustomEvent('globechan-account', { detail: me }));
}

const svg = (d: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PERSON = svg('<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5c.9-4 3.9-6 7.5-6s6.6 2 7.5 6"/>');
/** Google's "G", as its sign-in branding guidelines ask. */
const GOOGLE_G = `<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
  <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
  <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
  <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
  <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
</svg>`;

// Game pages have the "?" button instead of a How to play link.
const LINKS = `<a class="acct-row narrow-only" href="/leaderboard/">🏆 Leaderboard</a>
  ${document.body.classList.contains('app') ? '' : '<a class="acct-row narrow-only" href="/how-to-play/">📖 How to play</a>'}
  <a class="acct-row" href="/about/">💌 About</a>`;

let root: HTMLElement | null;
let menu: HTMLElement;
let toggle: HTMLButtonElement;

function renderButton(): void {
  if (!root) return;
  const who = me ?? pending;
  toggle.innerHTML = who ? avatar(me?.username ?? null, who.avatar) : PERSON;
  toggle.classList.toggle('signed-in', !!who);
  toggle.classList.toggle('has-pic', !!who?.avatar);
  toggle.classList.toggle('needs-name', !!pending);
  const label = me ? `Account: ${me.username}` : pending ? 'Pick a username' : 'Sign in';
  toggle.setAttribute('aria-label', label);
  toggle.title = me ? me.username : label;
  menu.innerHTML = me
    ? `<p class="acct-who">Signed in as <b>${esc(me.username)}</b></p>
       ${LINKS}
       <button class="acct-row" type="button" data-act="logout">👋 Log out</button>`
    : pending
      ? `<p class="acct-who">One more step: pick a username for the leaderboard.</p>
         <div class="acct-btns"><button class="btn small" type="button" data-act="username">Pick a username</button></div>
         ${LINKS}
         <button class="acct-row" type="button" data-act="logout">👋 Log out</button>`
      : `<p class="acct-who">Sign in to put your blitz scores on the leaderboard.</p>
         <div class="acct-btns"><button class="btn small" type="button" data-act="login">Sign in</button></div>
         ${LINKS}`;
}

function openMenu(on: boolean): void {
  menu.hidden = !on;
  toggle.setAttribute('aria-expanded', String(on));
  toggle.classList.toggle('on', on);
}

// --- dialog ------------------------------------------------------------------------

let dialog: HTMLDialogElement | null = null;

/**
 * Opens the sign-in dialog: "Continue with Google", or the username picker for someone who
 * signed in but hasn't picked one. Resolves with the player once they're fully signed in,
 * or null if they closed it. (Continuing with Google leaves the page, so that path never
 * resolves; the page we come back to picks up from there.)
 */
export function openAuth(opts: AuthOptions = {}, error = ''): Promise<Me | null> {
  dialog?.remove();
  const d = document.createElement('dialog');
  d.className = 'auth';
  dialog = d;
  document.body.appendChild(d);

  return new Promise((resolve) => {
    let done: Me | null = null;

    const drawGoogle = () => {
      d.innerHTML = `
        <div class="auth-card">
          <button class="auth-x" type="button" data-act="close" aria-label="Close">✕</button>
          <h2>Sign in 👋</h2>
          <p class="muted">${esc(opts.reason || 'Put your blitz scores on the leaderboard.')}</p>
          <button class="btn secondary google" type="button" data-act="google">${GOOGLE_G}<span>Continue with Google</span></button>
          <p class="auth-err" role="alert">${esc(error)}</p>
          <p class="auth-note">Only your username and Google picture are shown, never your name or email.</p>
        </div>`;
      d.querySelector<HTMLButtonElement>('[data-act=google]')!.focus();
    };

    const drawUsername = () => {
      d.innerHTML = `
        <form class="auth-card" novalidate>
          <button class="auth-x" type="button" data-act="close" aria-label="Close">✕</button>
          <div class="auth-hello">${avatar(null, pending?.avatar ?? null, 'big')}<h2>Pick a username ✨</h2></div>
          <p class="muted">${esc(opts.reason || 'It’s how you’ll show up on the leaderboard.')}</p>
          <label>Username
            <input name="username" autocomplete="username" autocapitalize="off" spellcheck="false" required
              minlength="3" maxlength="20" pattern="[A-Za-z0-9_]+" />
          </label>
          <p class="auth-note">3–20 letters, numbers or _. You can’t change it later.</p>
          <p class="auth-err" role="alert"></p>
          <button class="btn" type="submit">Save username</button>
          <p class="auth-switch">Not you? <button type="button" data-act="logout">Log out</button></p>
        </form>`;
      const form = d.querySelector('form')!;
      const input = form.elements.namedItem('username') as HTMLInputElement;
      const err = d.querySelector<HTMLElement>('.auth-err')!;
      const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
      input.focus();
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = input.value.trim();
        if (!/^[A-Za-z0-9_]{3,20}$/.test(username)) return void (err.textContent = 'Usernames are 3–20 letters, numbers or _');
        submit.disabled = true;
        err.textContent = '';
        try {
          await api.pickUsername(username);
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
      if (act === 'google' && btn) {
        btn.disabled = true;
        const err = d.querySelector<HTMLElement>('.auth-err')!;
        err.textContent = '';
        try {
          const { url } = await api.googleSignIn(location.pathname + location.search);
          window.dispatchEvent(new Event('globechan-before-auth'));
          sessionStorage.setItem(RETURN_KEY, '1');
          location.assign(url);
        } catch (ex) {
          err.textContent = ex instanceof ApiError ? ex.message : 'Something went wrong';
          btn.disabled = false;
        }
      }
    });
    d.addEventListener('close', () => {
      d.remove();
      if (dialog === d) dialog = null;
      resolve(done);
    });
    if (pending) drawUsername();
    else drawGoogle();
    d.showModal();
  });
}

async function logout(): Promise<void> {
  await api.logout().catch(() => {});
  set(null);
}

/**
 * Back from Google: Better Auth adds ?error=… when sign-in failed. Strips it from the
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
    void openAuth({}, error === 'access_denied' ? '' : 'Couldn’t sign in with Google. Try again?');
  } else if (pending) void openAuth();
}

// --- boot --------------------------------------------------------------------------

function init(): void {
  // A Google picture that won't load (expired URL, offline) falls back to the initial.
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
    root.innerHTML = `
      <button class="settings-toggle acct-toggle" type="button" aria-expanded="false" aria-controls="acct-menu"></button>
      <div class="acct-menu" id="acct-menu" hidden></div>`;
    toggle = root.querySelector('button')!;
    menu = root.querySelector<HTMLElement>('.acct-menu')!;
    renderButton();
    toggle.addEventListener('click', () => openMenu(toggle.getAttribute('aria-expanded') !== 'true'));
    menu.addEventListener('click', async (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
      if (!act) return;
      openMenu(false);
      if (act === 'logout') await logout();
      else void openAuth();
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
