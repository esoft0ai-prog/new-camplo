/** Transactional email: SMTP when SMTP_HOST is set (ADL §5), else the Resend HTTP API, else console. */
import type { Transporter } from 'nodemailer';
import { config } from './config.js';
import { platform, type PlatformSettings } from './platform.js';

export interface Mail { to: string; subject: string; text: string; html?: string }
/** Last messages sent — inspected by tests and useful in local dev. */
export const outbox: Mail[] = [];

function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]!);
}

export async function sendMail(m: Mail): Promise<boolean> {
  const p = await platform();
  // Branding: the Super Admin's product name replaces "Camplo" in every template.
  const brand = p.branding.productName;
  if (brand && brand !== 'Camplo') {
    const re = /\bCamplo\b/g;
    m = { ...m, subject: m.subject.replace(re, brand), text: m.text.replace(re, brand), html: m.html?.replace(re, brand) };
  }
  outbox.push(m);
  if (outbox.length > 200) outbox.shift();
  const e = p.email;
  const from = /</.test(e.fromAddress) ? e.fromAddress : `${p.branding.emailFromName || brand} <${e.fromAddress}>`;
  if (e.smtpHost) {
    try {
      const t = await smtp(e);
      await t.sendMail({ from, to: m.to, subject: m.subject, text: m.text, html: m.html });
      return true;
    } catch (err) {
      console.error('[mail] smtp send failed', (err as Error).message);
      return false;
    }
  }
  if (!e.resendApiKey) {
    if (config.env !== 'test') console.info(`[mail] to=${m.to} subject="${m.subject}"`);
    return false;
  }
  const res = await fetch('https://api.resend.com/emails', {
    method: 'POST',
    headers: { Authorization: `Bearer ${e.resendApiKey}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ from, to: m.to, subject: m.subject, text: m.text, html: m.html }),
  });
  if (!res.ok) { console.error(`[mail] send failed ${res.status}`); return false; }
  return true;
}

/** Sends one message and reports failure to the caller (Super Admin "send test email"). */
export async function sendTestMail(to: string): Promise<{ ok: boolean; via: 'smtp' | 'resend' | 'console'; error?: string }> {
  const p = await platform();
  const e = p.email;
  const via = e.smtpHost ? 'smtp' : e.resendApiKey ? 'resend' : 'console';
  const from = /</.test(e.fromAddress) ? e.fromAddress : `${p.branding.emailFromName || p.branding.productName} <${e.fromAddress}>`;
  const msg = { from, to, subject: `${p.branding.productName} test email`, text: 'Email delivery is configured correctly.' };
  try {
    if (via === 'smtp') await (await smtp(e)).sendMail(msg);
    else if (via === 'resend') {
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: `Bearer ${e.resendApiKey}`, 'Content-Type': 'application/json' }, body: JSON.stringify(msg) });
      if (!r.ok) return { ok: false, via, error: `Resend answered ${r.status}` };
    }
    return { ok: true, via };
  } catch (err) {
    return { ok: false, via, error: (err as Error).message };
  }
}

let transport: { key: string; t: Transporter } | null = null;
async function smtp(e: PlatformSettings['email']): Promise<Transporter> {
  const key = `${e.smtpHost}|${e.smtpPort}|${e.smtpUser}|${e.smtpPass}`;
  if (transport?.key === key) return transport.t;
  const { createTransport } = await import('nodemailer');
  const t = createTransport({
    host: e.smtpHost, port: e.smtpPort, secure: e.smtpPort === 465,
    ...(e.smtpUser ? { auth: { user: e.smtpUser, pass: e.smtpPass } } : {}),
  });
  transport = { key, t };
  return t;
}

export const emails = {
  signupVerification: (to: string, code: string): Mail => ({
    to, subject: 'Your Camplo sign-up code',
    text: `Finish setting up your Camplo workspace\n\nEnter this confirmation code in Camplo:\n\n${code}\n\nThis code expires in 10 minutes and can only be used once. If you did not start creating a Camplo account, you can ignore this email.`,
    html: (() => {
      const safeCode = escapeHtml(code);
      const cells = Array.from(safeCode).map((digit) =>
        `<td align="center" valign="middle" style="width:48px;height:58px;border:1px solid #35353a;border-radius:8px;background:#19191c;color:#f4f4f5;font-family:Arial,Helvetica,sans-serif;font-size:27px;font-weight:700;line-height:58px;letter-spacing:0">${digit}</td>`,
      ).join('<td width="8" style="font-size:0;line-height:0">&nbsp;</td>');
      const verifyUrl = escapeHtml(`${config.appUrl}/#/verify-signup`);
      return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light"><title>Your Camplo sign-up code</title></head>
<body style="margin:0;padding:0;background:#f1f1ef;color:#202024;font-family:Arial,Helvetica,sans-serif">
<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">Your secure Camplo confirmation code. It expires in 10 minutes.</div>
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="background:#f1f1ef"><tr><td align="center" style="padding:36px 16px">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0" style="max-width:560px">
<tr><td style="padding:0 0 18px 4px">
<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr>
<td align="center" valign="middle" width="36" height="36" style="width:36px;height:36px;border:1px solid #d8d8d4;border-radius:9px;background:#fff;color:#171719;font-family:Arial,Helvetica,sans-serif;font-size:20px;font-weight:700;letter-spacing:-2px">c<span style="color:#ff8a1f">.</span></td>
<td style="padding-left:10px;color:#202024;font-family:Arial,Helvetica,sans-serif;font-size:18px;font-weight:700;letter-spacing:-.4px">Camplo</td>
</tr></table></td></tr>
<tr><td style="padding:0;border:1px solid #dededb;border-radius:14px;background:#fff">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0">
<tr><td style="height:4px;border-radius:14px 14px 0 0;background:#ff8a1f;font-size:0;line-height:0">&nbsp;</td></tr>
<tr><td style="padding:34px 34px 10px">
<div style="margin:0 0 12px;color:#a0520a;font-size:11px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase">EMAIL CONFIRMATION</div>
<h1 style="margin:0;color:#18181b;font-size:27px;line-height:1.25;font-weight:700;letter-spacing:-.7px">Finish setting up your workspace.</h1>
<p style="margin:15px 0 0;color:#626269;font-size:15px;line-height:1.65">Enter the confirmation code below in Camplo to verify this email address and continue.</p>
</td></tr>
<tr><td align="center" style="padding:22px 20px 8px">
<table role="presentation" cellspacing="0" cellpadding="0" border="0" dir="ltr"><tr>${cells}</tr></table>
</td></tr>
<tr><td align="center" style="padding:9px 24px 20px;color:#77777e;font-size:13px;line-height:1.5">This code expires in <strong style="color:#35353a">10 minutes</strong> and can only be used once.</td></tr>
<tr><td align="center" style="padding:2px 24px 28px">
<table role="presentation" cellspacing="0" cellpadding="0" border="0"><tr><td align="center" style="border-radius:8px;background:#ff8a1f"><a href="${verifyUrl}" style="display:inline-block;padding:14px 22px;border:1px solid #ff8a1f;border-radius:8px;color:#17120d;text-decoration:none;font-size:14px;font-weight:700">Return to Camplo&nbsp; &#8599;</a></td></tr></table>
</td></tr>
<tr><td style="padding:0 34px"><div style="height:1px;background:#ededeb;font-size:0;line-height:0">&nbsp;</div></td></tr>
<tr><td style="padding:18px 34px 25px;color:#77777e;font-size:12px;line-height:1.6">If you didn’t start creating a Camplo account, you can safely ignore this email. No account will be confirmed without the code.</td></tr>
</table></td></tr>
<tr><td align="center" style="padding:19px 10px 0;color:#85858d;font-size:11px;line-height:1.6">Camplo &nbsp;·&nbsp; Campaign context. Clearer decisions.<br><a href="${verifyUrl}" style="color:#77777e;text-decoration:underline">Open Camplo</a></td></tr>
</table></td></tr></table>
</body></html>`;
    })(),
  }),
  resetPassword: (to: string, link: string): Mail => ({
    to, subject: 'Reset your Camplo password',
    text: `Click the link below to choose a new password. This link expires in ${Math.round(config.passwordResetExpirySeconds / 60)} minutes.\n\n${link}`,
  }),
  invite: (to: string, ownerName: string, business: string, link: string): Mail => ({
    to, subject: `You've been invited to ${business} on Camplo`,
    text: `${ownerName} invited you to ${business} on Camplo — the watchtower for your campaigns and leads.\n\nAccept invite: ${link}`,
  }),
  slaAlert: (to: string, leadName: string, deployment: string, minutes: number, ackLink: string): Mail => ({
    to, subject: `Urgent: ${leadName} has not been acknowledged — ${minutes} minutes waiting`,
    text: `${leadName} (from ${deployment}) has been waiting ${minutes} minutes.\n\nAcknowledge now: ${ackLink}\nOpen dashboard: ${config.appUrl}/#/leads`,
  }),
  dailySummary: (to: string, lines: string[], avg: string): Mail => ({
    to, subject: `Camplo Daily Summary — ${lines.length} leads unacknowledged`,
    text: `Unacknowledged leads:\n${lines.join('\n')}\n\nAverage response time today: ${avg}\n\nGo to Inbox: ${config.appUrl}/#/leads`,
  }),
  newLead: (to: string, leadName: string, deployment: string, link: string): Mail => ({
    to, subject: `New lead: ${leadName}`,
    text: `${leadName} just arrived from ${deployment}. The SLA clock is running.\n\nOpen lead: ${link}`,
  }),
  magicLink: (to: string, link: string): Mail => ({
    to, subject: 'Your Camplo sign-in link',
    text: `Click the link below to sign in to Camplo. It works once and expires in ${Math.round(config.magicLinkExpirySeconds / 60)} minutes.\n\n${link}\n\nIf you didn't ask for this, you can ignore this email.`,
  }),
  activated: (to: string): Mail => ({
    to, subject: 'Your Camplo account is active', text: `Your account is active. Set up your account: ${config.appUrl}/#/login`,
  }),
  paymentReceived: (to: string, amount: string): Mail => ({
    to, subject: 'Payment received — your Camplo account is under review',
    text: `We received your payment of ${amount}. Your account is under review and is usually activated within one business day.`,
  }),
};
