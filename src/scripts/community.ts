import { api, ApiError } from '../lib/api';
import { CATEGORIES, STATUSES, isCategory, isIdeaStatus, type BoardQuery, type Idea, type Moderation } from '../lib/community';
import { icon } from '../lib/icons';
import { account } from './account';
import { $, esc } from './ui';

const DRAFT_KEY = 'globechan:community-draft';
const list = $('idea-list');
const heading = $('ideas-title');
const message = $('board-message');
const sort = $<HTMLSelectElement>('idea-sort');
const filters = Array.from(document.querySelectorAll<HTMLButtonElement>('.idea-filters button'));
const hiddenIdeas = $<HTMLLabelElement>('hidden-ideas');
const hiddenToggle = hiddenIdeas.querySelector('input')!;
const pages = $('idea-pages');
const prev = $<HTMLButtonElement>('ideas-prev');
const next = $<HTMLButtonElement>('ideas-next');
const share = $<HTMLButtonElement>('share-idea');
const dialog = $<HTMLDialogElement>('idea-dialog');
const form = $<HTMLFormElement>('idea-form');
const categoryInput = $<HTMLSelectElement>('idea-category');
const titleInput = $<HTMLInputElement>('idea-title');
const descriptionInput = $<HTMLTextAreaElement>('idea-description');
const question = $<HTMLLabelElement>('owner-question');
const questionInput = question.querySelector('input')!;
const post = $<HTMLButtonElement>('post-idea');
const formError = $('idea-error');

const url = new URL(location.href);
const category = url.searchParams.get('category');
const page = Number(url.searchParams.get('page') ?? 0);
const query: BoardQuery = {
  category: isCategory(category) ? category : null,
  sort: url.searchParams.get('sort') === 'new' ? 'new' : 'top',
  hidden: false,
  page: Number.isSafeInteger(page) && page > 0 ? page : 0,
};
let ideas: Idea[] = [];
let revision = 0;
let requestId = crypto.randomUUID();
let posting = false;
let attempted = false;
let resumeComposer = url.searchParams.get('idea') === '1';

const isOwner = () => account.me?.role === 'owner' && !account.me.impersonating;
const errorText = (error: unknown, fallback: string) => error instanceof ApiError ? error.message : fallback;

function updateUrl(): void {
  const url = new URL(location.href);
  if (query.category) url.searchParams.set('category', query.category);
  else url.searchParams.delete('category');
  if (query.sort === 'new') url.searchParams.set('sort', 'new');
  else url.searchParams.delete('sort');
  if (query.page && !query.hidden) url.searchParams.set('page', String(query.page));
  else url.searchParams.delete('page');
  if (dialog.open || resumeComposer) url.searchParams.set('idea', '1');
  else url.searchParams.delete('idea');
  history.replaceState(history.state, '', url);
}

function card(idea: Idea): string {
  const title = esc(idea.title);
  const disabled = account.me?.impersonating ? 'disabled' : '';
  const voteLabel = account.me ? 'Upvote' : 'Sign in to upvote';
  const votes = query.hidden ? `<span class="idea-vote idea-vote-total">${idea.votes}<span class="visually-hidden"> votes</span></span>` :
    `<button class="idea-vote" type="button" data-action="vote" aria-pressed="${idea.voted}"
      aria-label="${voteLabel} ${title} (${idea.votes} votes)" ${disabled}>
      ${icon('chevron-down', 19)}<span aria-hidden="true">${idea.votes}</span>
    </button>`;
  return `<article class="idea-card${idea.pinned ? ' is-pinned' : ''}" data-id="${idea.id}">
    ${votes}
    <div class="idea-content">
      <div class="idea-tags">
        ${idea.pinned ? `<span class="idea-tag tag-pin">${icon('pin', 13)} Pinned question</span>` :
          idea.question ? '<span class="idea-tag tag-pin">Community question</span>' : ''}
        <span class="idea-tag tag-${idea.category}">${CATEGORIES[idea.category]}</span>
        <span class="idea-tag status-${idea.status}">${STATUSES[idea.status]}</span>
      </div>
      <h3>${title}</h3>
      <p class="idea-description">${esc(idea.description)}</p>
      ${isOwner() ? `<details class="idea-moderation">
        <summary>Moderate ${icon('chevron-down', 14)}</summary>
        <div class="mod-actions">
          <div class="mod-status">
            <label for="status-${idea.id}">Status</label>
            <select id="status-${idea.id}" data-action="status">
              ${Object.entries(STATUSES).map(([key, label]) =>
                `<option value="${key}"${key === idea.status ? ' selected' : ''}>${label}</option>`).join('')}
            </select>
          </div>
          <button class="btn small secondary" type="button" data-action="visibility">${query.hidden ? 'Restore' : 'Hide idea'}</button>
          ${idea.question && !query.hidden ? `<button class="btn small secondary" type="button" data-action="pin">
            ${idea.pinned ? 'Unpin' : 'Pin question'}</button>` : ''}
        </div>
      </details>` : ''}
    </div>
  </article>`;
}

type ReturnFocus = { id: string; action: string };

function render(more: boolean, focus?: ReturnFocus): void {
  if (ideas.length) list.innerHTML = ideas.map(card).join('');
  else drawEmpty();
  pages.hidden = query.page === 0 && !more;
  next.disabled = !more;
  prev.disabled = query.page === 0;
  if (focus) {
    const card = list.querySelector<HTMLElement>(`[data-id="${focus.id}"]`);
    const details = card?.querySelector('details');
    if (details && focus.action !== 'vote') details.open = true;
    (card?.querySelector<HTMLElement>(`[data-action="${focus.action}"]`) ?? heading).focus({ preventScroll: true });
  }
}

function drawEmpty(): void {
  const label = query.hidden ? 'No hidden ideas' : query.category ? 'No ideas in this category yet' : 'Every idea starts somewhere';
  const hint = query.hidden ? '' : query.category ? 'Try another category or share the first idea here.' : 'What would you like to see in globechan?';
  list.innerHTML = `<div class="ideas-state">
    <span class="idea-emblem">${icon(query.hidden ? 'eye' : 'bulb', 25)}</span>
    <h3>${label}</h3>${hint ? `<p>${hint}</p>` : ''}
    ${query.hidden ? '' : '<button class="btn small secondary" type="button" data-action="compose">Share an idea</button>'}
  </div>`;
}

async function loadBoard(focus?: ReturnFocus): Promise<void> {
  const load = ++revision;
  list.setAttribute('aria-busy', 'true');
  ideas = [];
  list.innerHTML = '<div class="ideas-state"><p>Finding ideas…</p></div>';
  pages.hidden = true;
  try {
    const board = await api.community(query);
    if (load !== revision) return;
    if (!board.ideas.length && query.page > 0) {
      query.page = 0;
      updateUrl();
      await loadBoard(focus);
      return;
    }
    ideas = board.ideas;
    render(board.more, focus);
  } catch (error) {
    if (load !== revision) return;
    list.innerHTML = `<div class="ideas-state">
      <h3>Couldn’t load ideas</h3>
      <p>${esc(errorText(error, 'Try again in a moment.'))}</p>
      <button class="btn small secondary" type="button" data-action="retry">Try again</button>
    </div>`;
    if (focus) heading.focus({ preventScroll: true });
  } finally {
    if (load === revision) list.setAttribute('aria-busy', 'false');
  }
}

function resetBoard(page = 0): void {
  query.page = page;
  message.textContent = '';
  updateUrl();
  sort.value = query.sort;
  for (const chip of filters) chip.setAttribute('aria-pressed', String(chip.dataset.category === (query.category ?? '')));
  void loadBoard();
}

function saveDraft(): void {
  try {
    sessionStorage.setItem(DRAFT_KEY, JSON.stringify({
      requestId, attempted, category: categoryInput.value, title: titleInput.value,
      description: descriptionInput.value, question: questionInput.checked,
    }));
  } catch { /* The open form still keeps its draft if storage is blocked. */ }
}

function openComposer(): void {
  resumeComposer = false;
  if (!categoryInput.value && !titleInput.value && !descriptionInput.value) categoryInput.value = query.category ?? '';
  formError.textContent = '';
  syncComposer();
  if (!dialog.open) dialog.showModal();
  $('idea-dialog-title').focus();
  updateUrl();
}

function syncComposer(): void {
  question.hidden = !isOwner();
  post.disabled = posting || Boolean(account.me?.impersonating);
  post.textContent = posting ? 'Posting…' : account.me ? 'Post idea' : 'Sign in to post';
  if (account.me?.impersonating) formError.textContent = 'Posting is unavailable while viewing as another player.';
}

async function signIn(): Promise<void> {
  saveDraft();
  await account.openAuth();
}

share.addEventListener('click', openComposer);
$('close-idea').addEventListener('click', () => dialog.close());
dialog.addEventListener('close', updateUrl);
window.addEventListener('globechan-before-auth', saveDraft);
form.addEventListener('input', () => {
  if (attempted) {
    requestId = crypto.randomUUID();
    attempted = false;
  }
  formError.textContent = '';
  saveDraft();
});
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (posting || account.me?.impersonating) return;
  if (!account.me) return signIn();
  const category = categoryInput.value;
  if (!isCategory(category)) return;
  posting = true;
  attempted = true;
  formError.textContent = '';
  syncComposer();
  saveDraft();
  const fields = [titleInput, categoryInput, descriptionInput, questionInput];
  fields.forEach(field => { field.disabled = true; });
  try {
    await api.postIdea({
      category, title: titleInput.value, description: descriptionInput.value,
      question: isOwner() && questionInput.checked,
    }, requestId);
    form.reset();
    requestId = crypto.randomUUID();
    attempted = false;
    saveDraft();
    dialog.close();
    query.category = null;
    query.sort = 'new';
    query.hidden = hiddenToggle.checked = false;
    resetBoard();
    message.textContent = 'Your idea is on the board!';
  } catch (error) {
    formError.textContent = errorText(error, 'Couldn’t post your idea. Your draft is still here.');
    if (error instanceof ApiError && error.status === 401) await signIn();
  } finally {
    posting = false;
    syncComposer();
    fields.forEach(field => { field.disabled = false; });
  }
});

for (const chip of filters) {
  chip.addEventListener('click', () => {
    const category = chip.dataset.category;
    query.category = isCategory(category) ? category : null;
    resetBoard();
  });
}
sort.addEventListener('change', () => {
  query.sort = sort.value === 'new' ? 'new' : 'top';
  resetBoard();
});
hiddenToggle.addEventListener('change', () => {
  query.hidden = hiddenToggle.checked;
  resetBoard();
});
for (const [btn, step] of [[prev, -1], [next, 1]] as const) {
  btn.addEventListener('click', () => {
    query.page += step;
    updateUrl();
    heading.focus();
    void loadBoard();
  });
}

async function vote(button: HTMLButtonElement, idea: Idea): Promise<void> {
  if (!account.me) {
    await signIn();
    return;
  }
  if (button.getAttribute('aria-disabled') === 'true') return;
  button.setAttribute('aria-disabled', 'true');
  message.textContent = '';
  try {
    const state = await api.voteOnIdea(idea.id, !idea.voted);
    Object.assign(idea, state);
    if (button.isConnected) {
      button.setAttribute('aria-pressed', String(state.voted));
      button.querySelector('span')!.textContent = String(state.votes);
      button.setAttribute('aria-label', `Upvote ${idea.title} (${state.votes} votes)`);
    }
    message.textContent = state.voted ? 'Upvote added.' : 'Upvote removed.';
  } catch (error) {
    message.textContent = errorText(error, 'Couldn’t save your vote. Try again?');
    if (error instanceof ApiError && error.status === 401) await signIn();
  } finally {
    button.removeAttribute('aria-disabled');
  }
}

async function moderate(control: HTMLButtonElement | HTMLSelectElement, idea: Idea, change: Moderation): Promise<void> {
  const details = control.closest('details')!;
  const related = Array.from(details.querySelectorAll('button, select')) as (HTMLButtonElement | HTMLSelectElement)[];
  related.forEach(field => { field.disabled = true; });
  message.textContent = '';
  try {
    await api.moderateIdea(idea.id, change);
    message.textContent = 'Idea updated.';
    await loadBoard({ id: idea.id, action: control.dataset.action! });
  } catch (error) {
    if (control instanceof HTMLSelectElement) control.value = idea.status;
    message.textContent = errorText(error, 'Couldn’t update this idea. Try again?');
    if (control.isConnected) {
      control.disabled = false;
      control.focus();
    }
  } finally {
    related.forEach(field => { field.disabled = false; });
  }
}

function selectedIdea(control: HTMLElement): Idea | undefined {
  const id = control.closest<HTMLElement>('[data-id]')?.dataset.id;
  return ideas.find(idea => idea.id === id);
}
list.addEventListener('click', (event) => {
  const button = (event.target as HTMLElement).closest<HTMLButtonElement>('button[data-action]');
  if (!button) return;
  const action = button.dataset.action;
  if (action === 'retry') {
    void loadBoard().then(() => heading.focus({ preventScroll: true }));
    return;
  }
  if (action === 'compose') {
    openComposer();
    return;
  }
  const idea = selectedIdea(button);
  if (!idea) return;
  if (action === 'vote') void vote(button, idea);
  if (action === 'visibility') void moderate(button, idea, { hidden: !query.hidden });
  if (action === 'pin') void moderate(button, idea, { pinned: !idea.pinned });
});
list.addEventListener('change', (event) => {
  const select = event.target as HTMLSelectElement;
  const idea = selectedIdea(select);
  if (idea && select.dataset.action === 'status' && isIdeaStatus(select.value)) {
    void moderate(select, idea, { status: select.value });
  }
});

function refreshAccount(): void {
  hiddenIdeas.hidden = !isOwner();
  if (hiddenIdeas.hidden) query.hidden = hiddenToggle.checked = false;
  syncComposer();
  resetBoard(query.page);
}

void account.ready.then(() => {
  try {
    const draft = JSON.parse(sessionStorage.getItem(DRAFT_KEY) ?? 'null');
    if (draft) {
      categoryInput.value = isCategory(draft.category) ? draft.category : '';
      titleInput.value = typeof draft.title === 'string' ? draft.title.slice(0, titleInput.maxLength) : '';
      descriptionInput.value = typeof draft.description === 'string' ? draft.description.slice(0, descriptionInput.maxLength) : '';
      questionInput.checked = draft.question === true;
      if (typeof draft.requestId === 'string') requestId = draft.requestId;
      attempted = draft.attempted === true;
    }
  } catch { /* Ignore unreadable drafts. */ }
  share.disabled = false;
  if (resumeComposer) {
    // The account script may already have opened an auth error or username dialog.
    const authDialog = document.querySelector<HTMLDialogElement>('dialog.auth[open]');
    if (authDialog) authDialog.addEventListener('close', openComposer, { once: true });
    else openComposer();
  }
  refreshAccount();
  window.addEventListener('globechan-account', refreshAccount);
});
