import { providerNames, type AvatarChoice, type AvatarOptions, type Provider } from '../lib/api';
import { avatarIds, avatarPath, avatars, isAvatarId } from '../lib/avatars';
import { icon } from '../lib/icons';
import { providerLogo } from '../lib/provider-logos';
import { avatar } from './ui';

type Picture = { id: string; name: string; url: string; provider?: Provider };

function tile({ id, name, url, provider }: Picture, selected?: string, username: string | null = null) {
  return `<label class="pic">
    <input class="visually-hidden" type="radio" name="profile-picture" value="${id}" ${id === selected ? 'checked' : ''} />
    <span class="pic-tile">
      <span class="pic-art">${avatar(username, url, 'big', true)}${provider ? `<span class="pic-logo">${providerLogo(provider, 14)}</span>` : ''}</span>
      <span${provider ? '' : ' class="visually-hidden"'}>${name}</span>
      <span class="pic-check" aria-hidden="true">${icon('check', 13)}</span>
      ${provider ? '<small class="pic-unavailable" hidden>Unavailable</small>' : ''}
    </span>
  </label>`;
}

export function avatarPicker(selected?: string) {
  return `<fieldset class="avatar-picker">
    <legend>Profile picture</legend>
    <div class="pics">
      ${avatarIds.map((id) => tile({ id, name: avatars[id], url: avatarPath(id) }, selected)).join('')}
    </div>
    <div class="provider-pics" hidden></div>
  </fieldset>`;
}

export function avatarPickerValue(form: HTMLFormElement): AvatarChoice | undefined {
  const input = form.querySelector<HTMLInputElement>('input[name="profile-picture"]:checked:not(:disabled)');
  if (!input) return undefined;
  if (isAvatarId(input.value)) return { avatarId: input.value };
  if (Object.hasOwn(providerNames, input.value)) return { avatarProvider: input.value as Provider };
}

export function addProviderPictures(
  form: HTMLFormElement,
  providers: AvatarOptions['providers'],
  selected?: Provider | null,
  username: string | null = null,
) {
  const group = form.querySelector<HTMLElement>('.provider-pics')!;
  const pictures = providers.flatMap(({ id, avatar: url }) => url ? [{ id, name: providerNames[id], url, provider: id }] : []);
  if (!pictures.length) return;
  // Broken images still have a readable label, but can't be selected in the picker.
  group.addEventListener('error', (event) => {
    const img = event.target;
    if (!(img instanceof HTMLImageElement)) return;
    const label = img.closest('label')!;
    const input = label.querySelector('input')!;
    if (input.disabled) return;
    input.disabled = true;
    label.querySelector<HTMLElement>('.pic-unavailable')!.hidden = false;
    if (!input.checked) return;
    input.checked = false;
    form.dispatchEvent(new Event('change', { bubbles: true }));
  }, true);
  group.innerHTML = `<p>Sign-in pictures</p><div class="pics">${pictures.map((picture) => tile(picture, selected ?? undefined, username)).join('')}</div>`;
  group.hidden = false;
}
