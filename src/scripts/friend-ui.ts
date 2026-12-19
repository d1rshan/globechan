/**
 * The friend button and its states, shared by the friends page and profiles (docs/friends.md):
 * Add friend → Requested (tap to cancel); Accept / Decline; Friends (a small menu with Remove).
 */
import type { FriendAction, FriendState } from '../lib/api-types';
import { api, ApiError } from '../lib/api';
import { icon } from '../lib/icons';
import { sfx } from '../lib/sound';
import { account } from './account';
import { esc } from './ui';

export interface FriendButtonOpts {
  /** "Add" instead of "Add friend", for rows. */
  short?: boolean;
  /** Friends get a "⋯" button rather than a "Friends" one (the friends list, where it's obvious). */
  menuOnly?: boolean;
}

export function friendButtons(state: FriendState, username: string, opts: FriendButtonOpts = {}): string {
  const u = `data-user="${esc(username)}"`;
  switch (state) {
    case 'none':
      return `<button class="btn small" type="button" data-friend="request" ${u}>${icon('user-plus', 18)}${opts.short ? 'Add' : 'Add friend'}</button>`;
    case 'outgoing':
      return `<button class="btn small secondary" type="button" data-friend="cancel" ${u} title="Tap to cancel" aria-label="Requested. Tap to cancel">${icon('clock', 18)}Requested</button>`;
    case 'incoming':
      return `<button class="btn small" type="button" data-friend="accept" ${u}>${icon('check', 18)}Accept</button>
        <button class="btn small secondary" type="button" data-friend="decline" ${u}>Decline</button>`;
    case 'friends':
      return `<span class="friend-menu">
        ${
          opts.menuOnly
            ? `<button class="icon-btn" type="button" data-friend="menu" aria-haspopup="menu" aria-expanded="false" aria-label="More for ${esc(username)}">${icon('more', 22)}</button>`
            : `<button class="btn small secondary" type="button" data-friend="menu" aria-haspopup="menu" aria-expanded="false">${icon('user-check', 18)}Friends</button>`
        }
        <div class="popover friend-pop" role="menu" hidden>
          <button class="menu-row danger" type="button" role="menuitem" data-friend="remove" ${u}>${icon('close', 20)} Remove friend</button>
        </div>
      </span>`;
  }
}

function closeMenus(except?: Element): void {
  document.querySelectorAll<HTMLElement>('.friend-pop:not([hidden])').forEach((p) => {
    if (p === except) return;
    p.hidden = true;
    p.previousElementSibling?.setAttribute('aria-expanded', 'false');
  });
}

let globalBound = false;

/**
 * Handles friend buttons inside `root`. `onChange` gets the new state after an action;
 * `onError` a message to show.
 */
export function bindFriendButtons(
  root: HTMLElement,
  onChange: (username: string, state: FriendState) => void,
  onError: (message: string) => void
): void {
  if (!globalBound) {
    globalBound = true;
    document.addEventListener('pointerdown', (e) => {
      if (!(e.target as Element).closest('.friend-menu')) closeMenus();
    });
    document.addEventListener('keydown', (e) => e.key === 'Escape' && closeMenus());
  }
  root.addEventListener('click', async (e) => {
    const btn = (e.target as HTMLElement).closest<HTMLButtonElement>('[data-friend]');
    if (!btn || btn.disabled) return;
    const act = btn.dataset.friend!;
    sfx.tap();
    if (act === 'menu') {
      const pop = btn.nextElementSibling as HTMLElement;
      closeMenus(pop);
      pop.hidden = !pop.hidden;
      btn.setAttribute('aria-expanded', String(!pop.hidden));
      return;
    }
    const username = btn.dataset.user!;
    const group = btn.closest('.friend-menu, .person-acts, .friend-acts') ?? btn.parentElement!;
    const buttons = group.querySelectorAll<HTMLButtonElement>('button');
    buttons.forEach((b) => (b.disabled = true));
    closeMenus();
    try {
      const { state } = await api.friend(act as FriendAction, username);
      onChange(username, state);
      // The account button's dot counts incoming requests.
      if (act === 'accept' || act === 'decline' || act === 'request') void account.refresh();
    } catch (ex) {
      buttons.forEach((b) => (b.disabled = false));
      onError(ex instanceof ApiError ? ex.message : 'Something went wrong');
    }
  });
}
