/** The header's "?" button: opens the rules dialog for this game page. */
const dialog = document.getElementById('help-dialog') as HTMLDialogElement | null;
const button = document.getElementById('help-btn');

if (dialog && button) {
  button.addEventListener('click', () => {
    dialog.showModal();
    dialog.querySelector<HTMLElement>('.help-body')!.scrollTop = 0;
  });
  // Close on the ✕ or a click on the backdrop (a click whose target is the dialog itself).
  dialog.addEventListener('click', (e) => {
    const t = e.target as HTMLElement;
    if (t === dialog || t.closest('[data-close]')) dialog.close();
  });
}
