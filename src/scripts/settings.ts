/**
 * /settings: the player's public picture, their sign-in methods, and "Delete my game data"
 * (docs/auth.md#settings).
 */
import { api, ApiError, providerNames, type Provider, type AvatarOptions } from '../lib/api';
import { avatarPath, builtInAvatar, defaultAvatar } from '../lib/avatars';
import { addProviderPictures, avatarPicker, avatarPickerValue } from './avatar-picker';
import { icon, type IconName } from '../lib/icons';
import { providerLogo } from '../lib/provider-logos';
import { clearLocalGameData } from '../lib/storage';
import { account, type Player } from './account';
import { $, avatar, esc } from './ui';

export async function start() {
  const root = $('settings-app');
  await account.ready;
  let generation = 0;

  const empty = (art: IconName, title: string, button?: { label: string; onclick: () => void }) => {
    root.innerHTML = `<section class="box"><div class="empty"><div class="art">${icon(art, 40)}</div><h2>${title}</h2>
      ${button ? `<button class="btn" type="button">${button.label}</button>` : ''}</div></section>`;
    if (button) root.querySelector('button')!.onclick = button.onclick;
  };

  async function load() {
    const current = ++generation;
    const player = account.me;
    if (!player) return empty('user', 'Sign in to see your settings', { label: 'Sign in', onclick: () => void account.openAuth() });
    if (player.impersonating) return empty('eye', 'Not while viewing as someone else');
    try {
      const options = await api.avatarOptions();
      if (current === generation) render(root, player, options);
    } catch {
      if (current === generation) empty('globe', 'Couldn’t load settings', { label: 'Try again', onclick: () => void load() });
    }
  }

  window.addEventListener('globechan-account', () => void load());
  await load();
}

function render(root: HTMLElement, player: Player, { providers, selected, password }: AvatarOptions) {
  const linked = new Set(providers.map((p) => p.id));
  root.innerHTML = `
    <form class="box">
      <div class="me">
        <div id="picture-preview">${avatar(player.username, player.avatar, 'huge')}</div>
        <div class="me-name">
          <h2>${esc(player.username)}</h2>
          <span class="chip">${icon('lock', 14)} Username can’t change</span>
        </div>
      </div>
      ${avatarPicker(selected ? undefined : builtInAvatar(player.avatar) ?? (player.avatar ? undefined : defaultAvatar(player.username)))}
      <div class="pic-save" hidden>
        <button type="submit" class="btn small">Save picture</button>
        <p role="status"></p>
      </div>
    </form>
    <section class="box">
      <div class="box-head"><h2>Sign-in methods</h2></div>
      <ul class="providers">
        ${password ? `<li><span class="logo-tile">${icon('lock', 22)}</span><b>Email and password</b><span class="state on">${icon('check', 16)} Linked</span></li>` : ''}
        ${(Object.keys(providerNames) as Provider[]).map((id) => `
          <li><span class="logo-tile">${providerLogo(id, 22)}</span><b>${providerNames[id]}</b>
            ${linked.has(id) ? `<span class="state on">${icon('check', 16)} Linked</span>` : '<span class="state">Not linked</span>'}
          </li>`).join('')}
      </ul>
      <p class="note">Sign in with a social provider using your verified email to link it.</p>
    </section>
    <section class="box danger-box">
      <div class="box-head"><h2>${icon('trash', 22)} Delete game data</h2></div>
      <p>Erase every daily game, timed run and leaderboard spot. This can’t be undone.</p>
      <button type="button" class="btn danger small" data-act="delete">Delete my game data</button>
    </section>`;

  // --- picture ---
  const form = root.querySelector('form')!;
  const picker = form.querySelector<HTMLFieldSetElement>('.avatar-picker')!;
  const saveRow = form.querySelector<HTMLElement>('.pic-save')!;
  const save = saveRow.querySelector('button')!;
  const status = saveRow.querySelector<HTMLElement>('[role=status]')!;
  const preview = $('picture-preview');
  let saved = player.avatar ?? avatarPath(defaultAvatar(player.username));
  addProviderPictures(form, providers, selected, player.username);

  const update = () => {
    const choice = avatarPickerValue(form);
    const provider = choice && 'avatarProvider' in choice ? choice.avatarProvider : null;
    const url = choice && 'avatarId' in choice
      ? avatarPath(choice.avatarId)
      : providers.find((p) => p.id === provider)?.avatar;
    const changed = Boolean(url && (provider !== selected || url !== saved));
    saveRow.hidden = !changed && !status.textContent;
    save.hidden = !changed;
    save.textContent = provider && provider === selected ? 'Use new picture' : 'Save picture';
    const next = url ?? saved;
    if (preview.querySelector('img')?.getAttribute('src') !== next) {
      preview.innerHTML = avatar(player.username, next, 'huge');
    }
  };
  form.addEventListener('change', () => {
    status.textContent = '';
    update();
  });
  update();
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    const choice = avatarPickerValue(form);
    if (!choice || save.hidden || save.disabled) return;
    save.disabled = picker.disabled = true;
    try {
      const result = await api.setAvatar(choice);
      saved = result.avatar ?? avatarPath(defaultAvatar(player.username));
      selected = 'avatarProvider' in choice ? choice.avatarProvider : null;
      status.textContent = 'Saved';
      await account.refresh();
    } catch (e) {
      status.textContent = e instanceof ApiError ? e.message : 'Couldn’t save your picture';
    } finally {
      save.disabled = picker.disabled = false;
      update();
    }
  });

  root.querySelector<HTMLButtonElement>('[data-act=delete]')!.onclick = () => openDelete(player.username);
}

/**
 * The confirmation for "Delete my game data": says what goes and what stays, and only
 * deletes once the player has typed their username (the server checks it too).
 */
function openDelete(username: string): void {
  document.querySelector('dialog.delete')?.remove();
  const d = document.createElement('dialog');
  d.className = 'auth delete';
  d.setAttribute('aria-label', 'Delete game data');
  document.body.appendChild(d);
  let busy = false;
  const gone = (ic: IconName, text: string) => `<li>${icon(ic, 18)} ${text}</li>`;

  d.innerHTML = `
    <form class="auth-card" novalidate>
      <button class="icon-btn auth-x" type="button" data-act="close" aria-label="Close">${icon('close', 22)}</button>
      <div class="warn-art">${icon('alert', 34)}</div>
      <h2>Delete all your game data?</h2>
      <ul class="gone">
        ${gone('passport', 'Your Learn progress and passport')}
        ${gone('calendar', 'Every daily game and your streak')}
        ${gone('bolt', 'Every timed run and best')}
        ${gone('trophy', 'Your leaderboard spots')}
      </ul>
      <p class="forever">${icon('lock', 16)} Permanent: this can’t be undone.</p>
      <p class="auth-note keep">Your account, username and friends stay.</p>
      <label class="confirm-label" for="delete-confirm">Type <b>${esc(username)}</b> to confirm</label>
      <input id="delete-confirm" autocomplete="off" autocapitalize="off" spellcheck="false" enterkeyhint="done" />
      <p class="auth-err" role="alert"></p>
      <button class="btn danger" type="submit" disabled>Delete forever</button>
      <button class="btn secondary" type="button" data-act="close">Cancel</button>
    </form>`;

  const form = d.querySelector('form')!;
  const input = form.querySelector('input')!;
  const submit = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const err = form.querySelector<HTMLElement>('.auth-err')!;
  input.addEventListener('input', () => {
    err.textContent = '';
    submit.disabled = input.value.trim() !== username;
  });
  d.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (!busy && (act === 'close' || e.target === d)) d.close();
  });
  // Esc mustn't close it halfway through a delete.
  d.addEventListener('cancel', (e) => {
    if (busy) e.preventDefault();
  });
  d.addEventListener('close', () => d.remove());

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (submit.disabled || input.value.trim() !== username) return;
    busy = true;
    submit.disabled = input.disabled = true;
    submit.textContent = 'Deleting…';
    try {
      await api.deleteData(input.value.trim());
      clearLocalGameData();
      await account.refresh();
      d.setAttribute('aria-label', 'Game data deleted');
      form.innerHTML = `
        <div class="done-art">${icon('check', 36)}</div>
        <h2>All gone</h2>
        <p class="auth-note">Your game data is deleted. Fresh start!</p>
        <button class="btn" type="button" data-act="close">Done</button>`;
      form.querySelector('button')!.focus();
    } catch (ex) {
      err.textContent = ex instanceof ApiError ? ex.message : 'Couldn’t delete. Try again?';
      submit.textContent = 'Delete forever';
      submit.disabled = input.disabled = false;
    } finally {
      busy = false;
    }
  });
  d.showModal();
  input.focus();
}
