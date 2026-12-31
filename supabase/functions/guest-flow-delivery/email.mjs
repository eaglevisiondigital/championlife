import images from './brand-assets.mjs';

// Match the homepage's .section.light, .btn.gold, headings and footer. Keep
// essential styles inline for Gmail, with a table layout for desktop Outlook.
const fonts = "Inter,ui-sans-serif,system-ui,-apple-system,BlinkMacSystemFont,'Segoe UI',sans-serif";
const church = 'Champion Life Church';
const address = '650 Denton Blvd NW\nFort Walton Beach, FL 32547';
const phone = '(850) 778-5322';
export const directions = 'https://maps.google.com/?q=650+Denton+Blvd+NW+Fort+Walton+Beach+FL+32547';
const escape = value => value.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');

export function brandedEmail({ subject, eyebrow, heading, paragraphs, label, href }) {
  const copy = paragraphs.map(line => `<p style="margin:0 0 16px">${escape(line)}</p>`).join('');
  return {
    subject,
    text: [heading, ...paragraphs, `${label}: ${href}`, [church, address, phone].join('\n')].join('\n\n'),
    attachments: images,
    html: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escape(subject)}</title>
<style>
.gold:hover{background:#e6cb78!important}
@media only screen and (max-width:540px){
  .frame{padding:0!important}.copy{padding:28px 22px 34px!important}
  .headline{font-size:34px!important}.logo{width:234px!important}
}
</style></head>
<body style="margin:0;padding:0;background:#111214">
<div style="display:none;max-height:0;overflow:hidden;mso-hide:all">${escape(paragraphs[0])}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#111214">
<tr><td class="frame" align="center" style="padding:24px 8px">
<!--[if mso]><table role="presentation" width="620"><tr><td><![endif]-->
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:620px;border-collapse:collapse">
<tr><td align="center" bgcolor="#080808" style="padding:22px 16px">
<img class="logo" src="cid:champion-logo" alt="${church}" width="278" style="display:block;width:278px;max-width:100%;height:auto;border:0;color:#e6cb78">
</td></tr>
<tr><td bgcolor="#080808" style="font-size:0;line-height:0">
<img src="cid:champion-fellowship" alt="A hug between friends at Champion Life" width="620" style="display:block;width:100%;max-width:620px;height:auto;border:0">
</td></tr>
<tr><td class="copy" bgcolor="#f4f2ed" align="left" style="padding:36px 46px 42px;font-family:${fonts};color:#151515;font-size:17px;line-height:1.6">
<p style="margin:0 0 12px;font-size:12px;font-weight:800;letter-spacing:.18em;text-transform:uppercase;color:#8c6918">${escape(eyebrow)}</p>
<h1 class="headline" style="margin:0 0 18px;font-size:44px;font-weight:700;line-height:1.05;letter-spacing:-.035em;color:#151515">${escape(heading)}</h1>
${copy}
<table role="presentation" cellpadding="0" cellspacing="0" border="0" style="margin-top:24px">
<tr><td align="center" bgcolor="#c8a54b" style="border-radius:999px;mso-padding-alt:14px 22px">
<a class="gold" href="${escape(href)}" style="display:inline-block;background:#c8a54b;color:#111;border:1px solid transparent;padding:14px 22px;border-radius:999px;font:800 16px/1.6 ${fonts};text-decoration:none">${escape(label)}</a>
</td></tr></table>
</td></tr>
<tr><td bgcolor="#050505" align="center" style="padding:28px 16px 32px;font-family:${fonts};font-size:14px;line-height:1.6;color:#bbb">
<p style="margin:0 0 12px;color:#e6cb78;font-size:12px;font-weight:800;letter-spacing:.18em;text-transform:uppercase">Raise. Reign. Reach.</p>
<strong style="color:#fff;font-size:16px">${church}</strong><br>
<a href="${directions}" style="color:#bbb;text-decoration:none">${address.replace('\n','<br>')}</a><br>
<a href="tel:+18507785322" style="text-decoration:none;color:#e6cb78">${phone}</a>
</td></tr></table>
<!--[if mso]></td></tr></table><![endif]-->
</td></tr></table></body></html>`
  };
}
