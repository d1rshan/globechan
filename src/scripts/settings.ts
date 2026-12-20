import { api, ApiError, providerNames, type Provider, type AvatarOptions } from '../lib/api';
import { account, type Player } from './account';
import { $, avatar, esc } from './ui';

export async function start() {
  const root = $('settings-app');
  await account.ready;
  let generation = 0;

  async function load() {
    const current = ++generation;
    const player = account.me;
    if (!player) {
      root.innerHTML = '<section class="box"><p>Sign in to manage your account.</p><button class="btn">Sign in</button></section>';
      root.querySelector('button')!.onclick = () => void account.openAuth();
      return;
    }
    if (player.impersonating) {
      root.innerHTML = '<section class="box">Settings are unavailable while viewing another player.</section>';
      return;
    }
    try {
      const options = await api.avatarOptions();
      if (current === generation) render(root, player, options);
    } catch {
      if (current !== generation) return;
      root.innerHTML = '<section class="box"><p>Couldn’t load settings.</p><button class="btn">Try again</button></section>';
      root.querySelector('button')!.onclick = () => void load();
    }
  }

  window.addEventListener('globechan-account', () => void load());
  await load();
}

function render(root: HTMLElement, player: Player, { providers, selected }: AvatarOptions) {
  const choices = [{ id: null, avatar: null }, ...providers.filter((p) => p.avatar)];
  const ids = Object.keys(providerNames) as Provider[];
  root.innerHTML = `
    <section class="box">
      <div class="box-head"><h2>${esc(player.username)}</h2></div>
      <p>Your username is permanent.</p>
    </section>
    <form class="box">
      <div class="box-head"><h2 id="picture-title">Public profile picture</h2></div>
      <p>Your picture appears on your profile and leaderboards. Choose your initial to keep your photo private.</p>
      <div class="picture-row">
        <div id="picture-preview">${avatar(player.username, player.avatar, 'big')}</div>
        <div role="radiogroup" aria-labelledby="picture-title">
          ${choices.map(({ id }, index) => `
            <label><input type="radio" name="picture" value="${index}" ${id === selected ? 'checked' : ''} />
              ${id ? providerNames[id] : 'Default initial'}
            </label>`).join('')}
        </div>
      </div>
      <button type="button" class="btn secondary" hidden>Preview latest picture</button>
      <button type="submit" class="btn" disabled>Save picture</button>
      <p role="status"></p>
    </form>
    <section class="box">
      <div class="box-head"><h2>Connected accounts</h2></div>
      ${ids.map((id) => `<div class="provider-row"><b>${providerNames[id]}</b>
        ${providers.some((p) => p.id === id) ? '<span class="linked">Connected</span>' : '<span>Not connected</span>'}
      </div>`).join('')}
      <p>Signing in with the same verified email automatically connects your accounts.</p>
      <p>To refresh a picture, sign out and sign back in with that provider, then update it here.</p>
    </section>`;

  const form = root.querySelector('form')!;
  const refresh = form.querySelector<HTMLButtonElement>('button[type=button]')!;
  const save = form.querySelector<HTMLButtonElement>('button[type=submit]')!;
  const status = form.querySelector<HTMLElement>('[role=status]')!;
  const inputs = form.querySelectorAll('input');
  const preview = $('picture-preview');
  let saved = player.avatar;
  let choice = choices.find((p) => p.id === selected);

  function update(previewing = false) {
    const newer = choice?.id && choice.id === selected && choice.avatar !== saved;
    refresh.hidden = !newer || previewing;
    save.hidden = !refresh.hidden;
    save.disabled = !choice || (choice.id === selected && !newer);
  }
  refresh.onclick = () => {
    if (!choice) return;
    preview.innerHTML = avatar(player.username, choice.avatar, 'big');
    update(true);
  };
  update();
  inputs.forEach((input, index) => input.addEventListener('change', () => {
    choice = choices[index];
    preview.innerHTML = avatar(player.username, choice.avatar, 'big');
    status.textContent = '';
    update(true);
  }));
  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (!choice || save.disabled || save.hidden) return;
    save.disabled = true;
    inputs.forEach((input) => (input.disabled = true));
    status.textContent = 'Saving…';
    try {
      const result = await api.setAvatar(choice.id);
      saved = result.avatar;
      selected = choice.id;
      preview.innerHTML = avatar(player.username, saved, 'big');
      status.textContent = 'Picture saved.';
      await account.refresh();
    } catch (e) {
      status.textContent = e instanceof ApiError ? e.message : 'Couldn’t save your picture.';
    } finally {
      inputs.forEach((input) => (input.disabled = false));
      update(true);
    }
  });
}
