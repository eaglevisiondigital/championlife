// Server-side TEST rendering only. No address, mail transport or link token.
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { logoSha256 } from '../giving-email.mjs';

const signIn = 'https://deploy-preview-237--championlifechurch.netlify.app/giving-care/';
const dba = 'Preview hosted by Living Faith Christian Center INC DBA Champion Life.';
const tax = 'Eligible gifts are tax-deductible to the extent allowed by law. Test gifts have no tax value.';
const frequencies = { monthly: 'Monthly', weekly: 'Weekly', biweekly: 'Every two weeks' };
const brands = ['Champion Life', 'Global Propel', 'SowGo Outreach'];
const titles = {
  failed: 'Your gift did not go through',
  lapsed: 'Your recurring gift has stopped',
  receipt: 'Thank you for your gift',
  expiry: 'Your card expires soon',
  update_link: 'Update your card',
  card_changed: 'Your card has changed',
  cancelled: 'Your recurring gift was cancelled'
};

function requireValid(ok) {
  if (!ok) throw new Error('Invalid recurring TEST notice. Hold for review.');
}

const logo = readFileSync(new URL('../../../assets/images/logo-gold.png', import.meta.url));
requireValid(createHash('sha256').update(logo).digest('hex') === logoSha256);
const attachment = Object.freeze({
  filename: 'logo-gold.png', contentId: 'champion-life-gold',
  contentType: 'image/png', content: logo.toString('base64')
});
const escape = s => s.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;')
  .replaceAll('"', '&quot;').replaceAll("'", '&#39;');
const date = s => typeof s === 'string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0, 10) === s;

// Only the donor-facing fields below enter the message. Routing identifiers,
// failure details and payment handles stay in the service.
export function renderNotice({ kind, brand, fund, currency, cents, frequency, expiry,
  last4, nextDue, retryOn, reference, occurredOn }) {
  requireValid(brands.includes(brand) && typeof kind === 'string' && Object.hasOwn(titles, kind) &&
    typeof frequency === 'string' && Object.hasOwn(frequencies, frequency));
  requireValid(typeof fund === 'string' && fund === fund.trim() && fund.length <= 100 &&
    /^[\p{L}\p{N} &'’(),/#-]+$/u.test(fund) && !/(?:\d[ -]*){12}/.test(fund));
  requireValid(['USD', 'CAD'].includes(currency) && Number.isSafeInteger(cents) && cents > 0 && cents <= 1e12);
  requireValid(date(occurredOn) && (nextDue == null || date(nextDue)) && (retryOn == null || date(retryOn)));
  requireValid(last4 == null || (typeof last4 === 'string' && /^\d{4}$/.test(last4)));
  requireValid(expiry == null || (typeof expiry === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(expiry)));

  const title = titles[kind];
  const subject = '[TEST] ' + brand + ' · ' + (kind === 'receipt' ? 'Recurring gift receipt' : title);
  const amount = currency + ' ' + Math.floor(cents / 100).toLocaleString('en-US') + '.' + String(cents % 100).padStart(2, '0');
  const rows = [['Fund', fund], ['Frequency', frequencies[frequency]], ['Date', occurredOn]];
  let action = 'Sign in to update your card';
  let copy;
  switch (kind) {
    case 'failed':
      copy = 'We could not process this scheduled gift. Please check your card details.' +
        (retryOn ? ' We will try again on ' + retryOn + '.' : '');
      break;
    case 'lapsed':
      copy = 'Our last attempt did not go through. Automatic retries have stopped. Sign in to update your card. You can still choose to give one time.';
      break;
    case 'receipt':
      requireValid(typeof reference === 'string' && /^[a-zA-Z0-9_-]{1,100}$/.test(reference) &&
        (/^[a-f0-9]{8}(-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(reference) || !/(?:\d[ -]*){12}/.test(reference)));
      copy = 'This TEST receipt covers one recurring gift. Your schedule is active.';
      rows.push(['Receipt reference', reference]);
      if (nextDue) rows.push(['Next scheduled gift', nextDue]);
      action = 'Sign in to review your giving';
      break;
    case 'expiry':
      requireValid(expiry != null);
      copy = 'The card' + (last4 ? ' ending in ' + last4 : '') + ' for this gift expires in ' +
        expiry + '. Please update it before it expires to keep your gift on schedule.';
      break;
    case 'update_link':
      copy = 'Sign in to your giving page and choose this recurring gift to update your card.';
      break;
    case 'card_changed':
      copy = 'The card for this recurring gift has changed. If you did not make this change, contact the giving team.';
      action = 'Sign in to review your giving';
      break;
    case 'cancelled':
      copy = 'There are no more payments on this schedule. Your past gifts have not changed.';
      action = 'Sign in to review your giving';
      break;
  }

  const warning = 'Use TEST details only. Never send card details by email.';
  const footer = ['TEST merchant 1376550. No live payment was made. This is not a tax receipt.',
    ...(kind === 'receipt' ? [tax] : []), dba];
  const text = [subject, '', title, copy, '', amount, ...rows.map(([k, v]) => k + '  ' + v),
    '', action, signIn, warning, '', ...footer].join('\n');
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><title>${escape(subject)}</title></head>
<body style="background:#f1efea;margin:0;font:16px/1.5 Arial,Helvetica,sans-serif;color:#191815">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin:auto;max-width:600px;background:#fff">
<tr><td bgcolor="#10100f" style="padding:24px;border-bottom:4px solid #c59c60">
<img alt="Champion Life Church" src="cid:${attachment.contentId}" width="212" style="display:block;width:212px;max-width:100%;height:auto;color:white">
<p style="margin:16px 0 0;color:#e4c48d;font-size:14px;font-weight:bold">${escape(brand)} · TEST</p></td></tr>
<tr><td style="padding:24px">
<h1 style="font:normal 32px/1.2 Georgia,serif;margin:0">${escape(title)}</h1>
<p>${escape(copy)}</p>
<p style="padding:12px 16px;border-left:3px solid #b38c4d;background:#f7f3ea;font-size:24px;font-weight:bold">${amount}</p>
<table width="100%" cellpadding="5" cellspacing="0" style="table-layout:fixed;font-size:14px">
${rows.map(([k, v]) => `<tr><th scope="row" align="left" width="40%">${escape(k)}</th><td align="right" style="overflow-wrap:anywhere">${escape(v)}</td></tr>`).join('')}
</table>
<p style="margin:24px 0 12px"><a href="${signIn}" style="display:inline-block;padding:12px 18px;background:#10100f;color:#e4c48d;font-weight:bold">${action}</a></p>
<p style="margin:0;color:#59564e;font-size:14px">${warning}</p>
</td></tr><tr><td bgcolor="#161512" style="padding:18px 24px;color:#eeebe4;font-size:13px">
${footer.map(line => `<p style="margin:6px 0">${escape(line)}</p>`).join('')}
</td></tr></table></body></html>`;
  return { subject, html, text, attachments: [{ ...attachment }] };
}
