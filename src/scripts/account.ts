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
import { providerLogo } from '../lib/provider-logos';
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
          <p class="auth-brand"><img class="auth-art" src="/favicon.svg" alt="" width="52" height="52" /><span class="wordmark">globe<b>chan</b></span></p>
          ${(Object.keys(providerNames) as Provider[]).map((id, i) => `
            <button class="btn secondary social" type="button" data-act="${id}"${i ? '' : ' autofocus'}>${providerLogo(id)}<span>Continue with ${providerNames[id]}</span></button>`).join('')}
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
      if (act && Object.hasOwn(providerNames, act)) {
        const buttons = d.querySelectorAll<HTMLButtonElement>('.social');
        buttons.forEach((b) => (b.disabled = true));
        const err = d.querySelector<HTMLElement>('.auth-err')!;
        err.textContent = '';
        try {
          const { url } = await api.socialSignIn(act as Provider, location.pathname + location.search);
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
