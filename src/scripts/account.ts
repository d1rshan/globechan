/**
 * The header's account button and menu, and the log in / sign up dialog. Runs on every
 * page. Other scripts read the signed-in player through `account` and hear about changes
 * through the `globechan-account` window event.
 */
import type { Me } from '../lib/api-types';
import { api, ApiError } from '../lib/api';
import { esc } from './ui';

let me: Me | null = null;
let resolveReady: (m: Me | null) => void;
const ready = new Promise<Me | null>((r) => (resolveReady = r));

export const account = {
  /** Resolves once we know whether someone is signed in. */
  ready,
  get me() {
    return me;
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
  const changed = (m?.username ?? null) !== (me?.username ?? null);
  me = m;
  renderButton();
  if (announce || changed) window.dispatchEvent(new CustomEvent('globechan-account', { detail: me }));
}

const svg = (d: string) =>
  `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.2"
    stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const PERSON = svg('<circle cx="12" cy="8.5" r="3.8"/><path d="M4.5 20.5c.9-4 3.9-6 7.5-6s6.6 2 7.5 6"/>');

let root: HTMLElement | null;
let menu: HTMLElement;
let toggle: HTMLButtonElement;

function renderButton(): void {
  if (!root) return;
  toggle.innerHTML = me ? `<span class="avatar">${esc(me.username[0].toUpperCase())}</span>` : PERSON;
  toggle.classList.toggle('signed-in', !!me);
  toggle.setAttribute('aria-label', me ? `Account: ${me.username}` : 'Log in');
  toggle.title = me ? me.username : 'Log in';
  menu.innerHTML = me
    ? `<p class="acct-who">Signed in as <b>${esc(me.username)}</b></p>
       <a class="acct-row narrow-only" href="/leaderboard/">🏆 Leaderboard</a>
       <a class="acct-row narrow-only" href="/how-to-play/">📖 How to play</a>
       <a class="acct-row" href="/about/">💌 About</a>
       <button class="acct-row" type="button" data-act="logout">👋 Log out</button>`
    : `<p class="acct-who">Log in to put your blitz scores on the leaderboard.</p>
       <div class="acct-btns">
         <button class="btn small" type="button" data-act="login">Log in</button>
         <button class="btn small secondary" type="button" data-act="signup">Sign up</button>
       </div>
       <a class="acct-row narrow-only" href="/leaderboard/">🏆 Leaderboard</a>
       <a class="acct-row narrow-only" href="/how-to-play/">📖 How to play</a>
       <a class="acct-row" href="/about/">💌 About</a>`;
}

function openMenu(on: boolean): void {
  menu.hidden = !on;
  toggle.setAttribute('aria-expanded', String(on));
  toggle.classList.toggle('on', on);
}

// --- dialog ------------------------------------------------------------------------

let dialog: HTMLDialogElement | null = null;

/** Opens the log in / sign up dialog. Resolves with the player, or null if they closed it. */
export function openAuth(mode: 'login' | 'signup' = 'login', reason = ''): Promise<Me | null> {
  dialog?.remove();
  const d = document.createElement('dialog');
  d.className = 'auth';
  dialog = d;
  document.body.appendChild(d);

  return new Promise((resolve) => {
    let done: Me | null = null;
    const draw = () => {
      const signup = mode === 'signup';
      d.innerHTML = `
        <form method="dialog" class="auth-card" novalidate>
          <button class="auth-x" type="button" data-act="close" aria-label="Close">✕</button>
          <h2>${signup ? 'Make an account ✨' : 'Welcome back 👋'}</h2>
          <p class="muted">${esc(reason || (signup ? 'Just a username and a password. No email.' : 'Log in to save your blitz scores.'))}</p>
          <label>Username
            <input name="username" autocomplete="username" autocapitalize="off" spellcheck="false" required
              minlength="3" maxlength="20" pattern="[A-Za-z0-9_]+" />
          </label>
          <label>Password
            <input name="password" type="password" required minlength="${signup ? 8 : 1}" maxlength="200"
              autocomplete="${signup ? 'new-password' : 'current-password'}" />
          </label>
          ${signup ? '<p class="auth-note">3–20 letters, numbers or _ · password 8+ characters. There’s no password reset, so keep it somewhere safe.</p>' : ''}
          <p class="auth-err" role="alert"></p>
          <button class="btn" type="submit">${signup ? 'Create account' : 'Log in'}</button>
          <p class="auth-switch">${
            signup
              ? 'Have an account? <button type="button" data-act="switch">Log in</button>'
              : 'New here? <button type="button" data-act="switch">Make an account</button>'
          }</p>
        </form>`;
      const form = d.querySelector('form')!;
      const err = d.querySelector<HTMLElement>('.auth-err')!;
      const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
      (form.elements.namedItem('username') as HTMLInputElement).focus();
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        const username = (form.elements.namedItem('username') as HTMLInputElement).value.trim();
        const password = (form.elements.namedItem('password') as HTMLInputElement).value;
        if (!username || !password) return void (err.textContent = 'Username and password, please');
        if (signup && !/^[A-Za-z0-9_]{3,20}$/.test(username))
          return void (err.textContent = 'Usernames are 3–20 letters, numbers or _');
        if (signup && password.length < 8) return void (err.textContent = 'Passwords need at least 8 characters');
        submit.disabled = true;
        err.textContent = '';
        try {
          await (signup ? api.signup(username, password) : api.login(username, password));
          done = await api.me();
          set(done);
          d.close();
        } catch (ex) {
          err.textContent = ex instanceof ApiError ? ex.message : 'Something went wrong';
          submit.disabled = false;
        }
      });
    };
    d.addEventListener('click', (e) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
      if (act === 'close' || e.target === d) d.close();
      if (act === 'switch') {
        mode = mode === 'login' ? 'signup' : 'login';
        draw();
      }
    });
    d.addEventListener('close', () => {
      d.remove();
      if (dialog === d) dialog = null;
      resolve(done);
    });
    draw();
    d.showModal();
  });
}

// --- boot --------------------------------------------------------------------------

function init(): void {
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
      if (act === 'logout') {
        await api.logout().catch(() => {});
        set(null);
      } else openAuth(act as 'login' | 'signup');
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
    .finally(() => resolveReady(me));
}

init();
