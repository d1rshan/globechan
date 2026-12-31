export interface MailEnv {
  RESEND_API_KEY?: string;
  AUTH_EMAIL_FROM?: string;
}

export const VERIFY_MINUTES = 60;
export const RESET_MINUTES = 30;

export function mailConfig(env: MailEnv) {
  const key = env.RESEND_API_KEY?.trim();
  const sender = env.AUTH_EMAIL_FROM?.trim();
  if (!key || !/^re_[\w-]+$/.test(key) || !sender || !/^[\w.+-]+@[\w-]+(?:\.[\w-]+)+$/.test(sender)) return null;
  return { key, from: `globechan <${sender}>` };
}

export function authMailLink(origin: string, kind: 'verify' | 'reset', token: string, email?: string): string {
  const url = new URL('/', origin);
  // Fragments stay out of web server logs and Referer headers. The client removes them on load.
  const params = new URLSearchParams({ account: kind, token });
  if (email) params.set('email', email);
  url.hash = params.toString();
  return url.href;
}

const copy = {
  verify: {
    subject: 'Verify your globechan email',
    title: 'Welcome to globechan!',
    intro: 'Verify your email to finish setting up your player account. Have the password you chose at signup handy.',
    action: 'Verify email',
    expiry: 'This link expires in 1 hour.',
  },
  reset: {
    subject: 'Reset your globechan password',
    title: 'Let’s get you back in',
    intro: 'Use the link below to choose a new password for your globechan account.',
    action: 'Reset password',
    expiry: 'This link expires in 30 minutes.',
  },
} as const;

export function renderAuthMail(kind: keyof typeof copy, link: string) {
  const { subject, title, intro, action, expiry } = copy[kind];
  const url = link.replaceAll('&', '&amp;').replaceAll('"', '&quot;').replaceAll('<', '&lt;').replaceAll('>', '&gt;');
  const ignore = 'If you didn’t request this, you can ignore this email.';
  const text = [title, intro, `${action}: ${link}`, expiry, ignore, 'globechan · geography games'].join('\n\n');
  const mascot = new URL('/email-mascot.png', link).href;
  const headingFont = "'Fredoka', 'Arial Rounded MT Bold', 'Trebuchet MS', Arial, sans-serif";
  const bodyFont = "'Nunito', 'Trebuchet MS', Arial, sans-serif";
  const panel = kind === 'verify' ? '#e1f5ed' : '#edf0ff';
  const edge = kind === 'verify' ? '#7abfb0' : '#a2aee1';
  const html = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${subject}</title>
<!--[if !mso]><!-->
<style>
  @import url('https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600&family=Nunito:wght@400;700;800&display=swap');
</style>
<!--<![endif]-->
</head>
<body style="margin:0;background:#f7f5ef;color:#34405a;font-family:${bodyFont}">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f7f5ef"><tr><td align="center" style="padding:24px 12px;font-family:${bodyFont}">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:504px;border:1px solid #dbe3e8;border-bottom:6px solid #dbe3e8;border-radius:22px;overflow:hidden">
      <tr><td align="center" bgcolor="${panel}" style="padding:16px 20px 14px;border-top:5px solid ${edge};color:#34405a">
        <img src="${mascot}" width="88" height="88" alt="Globechan, the little globe mascot" style="display:block;width:88px;height:88px;margin:0 auto 3px;color:#34405a;font-family:${bodyFont};font-size:12px;line-height:15px" />
        <div style="font-family:${headingFont};font-size:26px;line-height:1.15;font-weight:600">globe<span style="color:#117368">chan</span></div>
      </td></tr>
      <tr><td align="center" style="padding:22px 22px 24px">
        <h1 style="margin:0 0 12px;font-family:${headingFont};font-size:29px;font-weight:600;line-height:1.15;color:#34405a">${title}</h1>
        <p style="margin:0 0 24px;font-size:16px;line-height:1.55">${intro}</p>
        <table role="presentation" cellspacing="0" cellpadding="0"><tr><td bgcolor="#a6e3d4" style="border-radius:14px;border-bottom:5px solid #77b8a8;mso-padding-alt:13px 24px">
          <a href="${url}" style="display:inline-block;padding:13px 24px;color:#173b39;font-family:${headingFont};font-size:17px;font-weight:600;text-decoration:none;border-radius:14px">${action}</a>
        </td></tr></table>
        <p style="margin:20px 0 6px;font-size:14px;line-height:1.5">${expiry}</p>
        <p style="margin:0;font-size:14px;line-height:1.5">${ignore}</p>
      </td></tr>
      <tr><td align="center" bgcolor="#f3f5fa" style="padding:14px 18px;color:#475573;font-size:13px">globechan · geography games</td></tr>
    </table>
  </td></tr></table>
</body></html>`;
  return { subject, text, html };
}

export async function sendAuthMail(config: NonNullable<ReturnType<typeof mailConfig>>, to: string, kind: keyof typeof copy, link: string) {
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: { Authorization: `Bearer ${config.key}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ from: config.from, to: [to], ...renderAuthMail(kind, link) }),
      redirect: 'manual',
      signal: AbortSignal.timeout(5000),
    });
    await res.body?.cancel();
    if (!res.ok) console.error('Resend rejected an account email', res.status);
  } catch {
    // Keep addresses, links and provider response bodies out of Worker logs.
    console.error('Resend account email request failed');
  }
}
