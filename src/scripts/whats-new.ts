/**
 * Shows the what's-new dialog (src/components/WhatsNew.astro) once per release with
 * features, on page load. localStorage only: no requests.
 */
export const SEEN_KEY = 'globechan:seen-release';

/** Whether to show the dialog for `tag`, given the tag last seen. */
export const shouldShow = (seen: string | null, tag: string): boolean => seen !== tag;

export function initWhatsNew(): void {
  const d = document.querySelector<HTMLDialogElement>('dialog.whats-new');
  const tag = d?.dataset.tag;
  if (!d || !tag) return;
  let seen: string | null;
  try {
    seen = localStorage.getItem(SEEN_KEY);
  } catch {
    return; // storage blocked: it could never be dismissed for good, so don't show it at all
  }
  const markSeen = () => {
    try {
      localStorage.setItem(SEEN_KEY, tag);
    } catch {
      /* nothing to do */
    }
  };
  // Reading the changelog counts as seeing what's new.
  if (location.pathname.startsWith('/changelog')) return markSeen();
  if (!shouldShow(seen, tag)) return;
  // Another dialog (the username picker after a first sign-in) goes first; this waits for the next page.
  if (document.querySelector('dialog[open]')) return;

  d.addEventListener('click', (e) => {
    const act = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')?.dataset.act;
    if (act === 'close' || e.target === d) d.close();
    if (act === 'changelog') markSeen();
  });
  d.addEventListener('close', markSeen);
  d.showModal();
  // The card, not its first button: no focus ring on load, and Tab still starts at the top.
  d.querySelector<HTMLElement>('.auth-card')?.focus({ preventScroll: true });
}
