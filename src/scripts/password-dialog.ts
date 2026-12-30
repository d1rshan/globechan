import { api, ApiError, providerNames, type Provider } from '../lib/api';
import { MAX_PASSWORD_LENGTH, MIN_PASSWORD_LENGTH } from '../lib/password-auth';
import { providerLogo } from '../lib/provider-logos';
import { esc } from './ui';

export type AccountLink = { mode: 'verify'; email: string; token: string } | { mode: 'reset'; token: string };

type Mode = 'sign-in' | 'sign-up' | 'resend' | 'forgot' | 'check-email' | 'verify' | 'reset';
const headings: Record<Mode, string> = {
  'sign-in': 'Sign in',
  'sign-up': 'Create your account',
  resend: 'Resend verification',
  forgot: 'Forgot your password?',
  'check-email': 'Check your inbox',
  verify: 'Verify your email',
  reset: 'Choose a new password',
};

/** Email links carry private values in the fragment. Keep them only in this dialog's memory. */
export function takeAccountLink(): AccountLink | undefined {
  const params = new URLSearchParams(location.hash.slice(1));
  const mode = params.get('account');
  if (mode !== 'verify' && mode !== 'reset') return;
  history.replaceState(history.state, '', location.pathname + location.search);
  const token = params.get('token') ?? '';
  return mode === 'verify' ? { mode, token, email: params.get('email') ?? '' } : { mode, token };
}

export function passwordDialog(
  dialog: HTMLDialogElement,
  close: string,
  signedIn: () => Promise<void>,
  signInError: string,
  link?: AccountLink
): void {
  let mode: Mode = link?.mode ?? 'sign-in';
  let email = link?.mode === 'verify' ? link.email : '';
  let login = '';
  let canSend: boolean | undefined;
  let verificationSent = false;
  let needsVerification = false;
  let status = '';
  let submitting = false;
  const brand = `<p class="auth-brand"><img class="auth-art" src="/favicon.svg" alt="" width="42" height="42" /><span class="wordmark">globe<b>chan</b></span></p>`;
  const emailField = () => `<label>Email <input name="email" type="email" autocomplete="email" maxlength="254" required value="${esc(email)}" /></label>`;
  const passwordField = (fresh = false) => `<label>${fresh && mode === 'reset' ? 'New password' : 'Password'}
    <input name="password" type="password" autocomplete="${fresh ? 'new-password' : 'current-password'}" maxlength="${MAX_PASSWORD_LENGTH}" ${fresh ? `minlength="${MIN_PASSWORD_LENGTH}" aria-describedby="password-length"` : ''} required /></label>`;
  const hint = `<p class="auth-field-note" id="password-length">Use at least ${MIN_PASSWORD_LENGTH} characters.</p>`;
  const back = `<button type="button" class="auth-text-btn" data-mode="sign-in">Back to sign in</button>`;
  const mailButton = (target: Mode, label: string) => `<button type="button" class="auth-text-btn" data-mode="${target}" data-mail-only disabled>${label}</button>`;
  const submit = (label: string) => `<button class="btn auth-submit" type="submit">${label}</button>`;
  const forms: Partial<Record<Mode, () => string>> = {
    'sign-in': () => `<label>Email or username <input name="login" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="254" required value="${esc(login)}" /></label>
      ${passwordField()}${submit('Sign in')}
      <div class="auth-actions">${mailButton('sign-up', 'Create account')}${mailButton('forgot', 'Forgot password?')}</div>
      ${needsVerification ? mailButton('resend', 'Resend verification email') : ''}
      <p class="auth-note auth-mail-off" hidden>Email signup and recovery are temporarily unavailable.</p>`,
    'sign-up': () => `<label>Username <input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" required minlength="3" maxlength="20" pattern="[A-Za-z0-9_]+" aria-describedby="signup-username" /></label>
      <p class="auth-field-note" id="signup-username">3–20 letters, numbers or _. This is permanent.</p>
      ${emailField()}${passwordField(true)}${hint}${submit('Create account')}${back}`,
    forgot: () => `${emailField()}${submit('Send reset link')}${back}`,
    resend: () => `${emailField()}${submit('Send verification link')}${back}`,
    verify: () => `<p class="auth-note">Enter the password you chose at signup to verify <strong>${esc(email)}</strong>.</p>
      ${passwordField()}${submit('Verify and sign in')}${mailButton('resend', 'Request a new link')}${back}`,
    reset: () => `${passwordField(true)}${hint}<label>Confirm new password
      <input name="confirm" type="password" autocomplete="new-password" maxlength="${MAX_PASSWORD_LENGTH}" required /></label>
      ${submit('Save new password')}${mailButton('forgot', 'Request a new link')}${back}`,
  };

  function mailAvailability() {
    for (const button of dialog.querySelectorAll<HTMLButtonElement>('[data-mail-only]')) button.disabled = canSend !== true;
    const note = dialog.querySelector<HTMLElement>('.auth-mail-off');
    if (note) note.hidden = canSend !== false;
  }

  function draw(focus = true) {
    const heading = headings[mode];
    const form = forms[mode]?.();
    dialog.setAttribute('aria-labelledby', 'credential-title');
    dialog.innerHTML = `<div class="auth-card credential-card">
      ${close}${brand}<h2 id="credential-title" tabindex="-1">${heading}</h2>
      ${status ? `<p class="auth-status" role="status">${esc(status)}</p>` : ''}
      <p class="auth-err" role="alert"></p>
      ${form ? `<form class="credential-form">${form}</form>` : `<div class="credential-form">
        <p class="auth-note">If ${verificationSent ? 'signup can continue' : 'that email has a password account'}, a ${verificationSent ? 'verification' : 'reset'} link will arrive at <strong>${esc(email)}</strong>. Check your spam folder too.</p>
        ${verificationSent ? mailButton('resend', 'Resend verification email') : mailButton('forgot', 'Try another email')}${back}</div>`}
      ${mode === 'sign-in' ? `<p class="auth-divider">or continue with</p><div class="auth-providers">
        ${(Object.keys(providerNames) as Provider[]).map((id) => `<button class="btn secondary social" type="button" data-act="${id}" aria-label="Continue with ${providerNames[id]}">${providerLogo(id)}<span>${providerNames[id]}</span></button>`).join('')}
      </div>` : ''}
    </div>`;
    mailAvailability();
    if (focus) dialog.querySelector<HTMLElement>('#credential-title')?.focus();
  }

  function showError(message: string) {
    dialog.querySelector<HTMLElement>('.auth-err')!.textContent = message;
  }

  dialog.addEventListener('click', (e) => {
    const button = (e.target as HTMLElement).closest<HTMLButtonElement>('button[data-mode]');
    if (!button || submitting) return;
    const entered = dialog.querySelector<HTMLInputElement>('input[name="login"]')?.value.trim();
    if (entered) {
      login = entered;
      if (entered.includes('@')) email = entered;
    }
    status = '';
    mode = button.dataset.mode as Mode;
    draw();
  });

  dialog.addEventListener('submit', async (e) => {
    const form = e.target as HTMLFormElement;
    if (!form.classList.contains('credential-form')) return;
    e.preventDefault();
    if (submitting) return;
    const data = new FormData(form);
    const password = String(data.get('password') ?? '');
    const button = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
    const label = button.textContent;
    submitting = button.disabled = true;
    button.textContent = 'One moment…';
    showError('');
    status = '';
    try {
      switch (mode) {
        case 'sign-in':
          login = String(data.get('login')).trim();
          await api.passwordSignIn(login, password);
          await signedIn();
          return;
        case 'verify':
          await api.verifyEmail(email, link?.token ?? '', password);
          await signedIn();
          return;
        case 'reset':
          if (data.get('confirm') !== password) {
            showError('The passwords don’t match.');
            form.querySelector<HTMLInputElement>('[name="confirm"]')?.focus();
            return;
          }
          await api.resetPassword(link?.token ?? '', password);
          status = 'Password saved. You can sign in with it now.';
          mode = 'sign-in';
          break;
        case 'sign-up':
        case 'resend':
        case 'forgot':
          email = String(data.get('email')).trim();
          if (mode === 'sign-up') await api.passwordSignUp(String(data.get('username')).trim(), email, password);
          if (mode === 'resend') await api.resendVerification(email);
          if (mode === 'forgot') await api.forgotPassword(email);
          verificationSent = mode !== 'forgot';
          mode = 'check-email';
          break;
      }
      draw();
    } catch (e) {
      if (!dialog.open) return;
      if (e instanceof ApiError && e.code === 'EMAIL_NOT_VERIFIED') {
        needsVerification = true;
        draw();
      }
      showError(e instanceof ApiError ? e.message : 'Something went wrong. Try again.');
    } finally {
      button.disabled = submitting = false;
      button.textContent = label;
    }
  });

  draw(false);
  if (signInError) showError(signInError);
  void api.passwordMail().then(({ mail }) => { canSend = mail; }, () => { canSend = false; }).then(mailAvailability);
}
