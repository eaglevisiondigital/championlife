const CHAMPION_LIFE = 'https://championlifefwb.com';
const SOWGO = 'https://sowgo.org';
const NEXT_STEPS = `${SOWGO}/next-steps/`;
const WATCH_A_SERVICE = 'https://www.youtube.com/@ChampionLifeFWB';
const SENDER_NAME = 'Pastor Roddy and Pastor Danielle Shaffer';
const CHURCH_NAME = 'Champion Life Church';
const SIGN_OFF = 'With love and gratitude,';
const NAVY = '#1d2a4a';
const GOLD = '#b8862f';

const TEMPLATES = {
  'first-visit': {
    subject: 'Thank you for being our guest today at Champion Life',
    headline: 'We Are So Thankful You Came',
    paragraphs: [
      'Thank you for being our guest in service today at Champion Life. We are so thankful you came, and it was our joy to worship with you. Our prayer is that you were encouraged, strengthened, and reminded of just how much God loves you.',
      'We would love to see you again. Come back next week, or at your earliest convenience, and join us for another power-packed service. There is a place for you here, and we believe God has something special in store for you and your family.',
      'When you come back, be sure to stop by the <strong>Connect Center</strong>. We have gifts waiting for you there, including books from Pastor Roddy and a couple of gift cards, just to say thank you for being with us.',
      'And whenever you are ready, take a moment to explore your next steps with us. It is the best way to see what is happening at Champion Life and how you can be part of it.'
    ],
    buttons: [{ label: 'Explore Next Steps', href: NEXT_STEPS, color: GOLD }]
  },
  'second-visit': {
    subject: 'You came back - welcome back to Champion Life',
    headline: 'Welcome Back, We Saved You a Seat',
    paragraphs: [
      'You came back, and that means the world to us. Thank you for joining us for a second service at Champion Life. Twice is not an accident, and we believe God is drawing you into something good here.',
      'Your next step is <strong>Dream Track</strong>. Dream Track is where you will find out who we are, what we believe, and how you can get involved and find your place in this family. You can register right now and watch the videos at your own pace.',
      'Here is something to look forward to: as soon as you complete the Dream Track videos, you will receive a personal invitation from us to join us at our next <strong>Get to Know Us luncheon</strong>. We would love to sit down with you, hear your story, and get to know you better.',
      'You can also explore our Next Steps page any time to see everything happening at Champion Life.'
    ],
    buttons: [
      { label: 'Register for Dream Track', color: NAVY },
      { label: 'Explore Next Steps', href: NEXT_STEPS, color: GOLD }
    ]
  },
  'partner-welcome': {
    subject: 'Welcome to the family, Partner',
    headline: 'The Power of Partnership',
    paragraphs: [
      'Welcome to the family of partners. We want you to know, from our hearts, how thankful we are for you. When you chose to partner with SowGo, you did far more than fill out a form. You linked arms with us in what God has called us to do, and there is real power in that partnership.',
      'Every month, your partnership goes to work. It helps us carry out the Raise, Reign, Reach vision God has given Champion Life, and the portion your partnership accomplishes is the REACH. Because you give, we get to go out into our cities and into the world, reaching the lost and introducing them to the Savior, the One who has set them up to reign in life. People you may never meet this side of heaven will know Jesus because you chose to partner. That is the power of partnership, and we never take it lightly.',
      'We want you connected to everything happening at Champion Life, so here are your links to all things Champion Life: our website, our services online, SowGo outreach, and your Next Steps.',
      'And there is more coming for you. As a partner, you will be receiving access to our <strong>Partner Platform</strong> as soon as it is available, a special place built just for our partners, with resources to strengthen your faith and keep you close to everything God is doing through this ministry. Watch your inbox, because your invitation is coming.',
      'Thank you for standing with us, believing with us, and reaching with us. We love you, we are praying for you, and we are honored to call you partner.'
    ],
    buttons: [
      { label: 'Champion Life Website', href: CHAMPION_LIFE, color: NAVY },
      { label: 'Watch a Service', href: WATCH_A_SERVICE, color: GOLD }
    ],
    links: [
      { label: 'SowGo', href: SOWGO },
      { label: 'Next Steps', href: NEXT_STEPS },
      { label: 'Dream Track' }
    ]
  }
};

function escapeHtml(value) {
  return value.replace(/[&<>"']/g, char => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
  })[char]);
}

function httpsUrl(value) {
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid email URL');
  return url;
}

function pastorVideoSlot(value, showPending) {
  let href;
  if (value) {
    try {
      href = httpsUrl(value).href;
    } catch {
      // Keep the guest follow-up deliverable when an optional URL is invalid.
    }
  }
  if (!href && !showPending) return null;

  const title = 'A video from Pastor Roddy';
  const status = 'Awaiting David’s link';
  const content = href
    ? `<a href="${escapeHtml(href)}" style="color:${NAVY};font-weight:bold;">${title}</a>`
    : `<strong>${title}</strong><br><span style="font-size:14px;color:#555;">${status}</span>`;
  return {
    text: `${title}\n${href ?? status}`,
    html: `
    <tr><td class="card-cell" style="padding:6px 42px 0;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
        <tr><td align="center" bgcolor="#f4f2ec" style="padding:14px;border:1px solid #e3e3e3;border-radius:6px;font-family:Arial,sans-serif;font-size:16px;line-height:1.5;color:${NAVY};">${content}</td></tr>
      </table>
    </td></tr>`
  };
}

export function renderGuestPartnerEmail(kind, {
  firstName, siteOrigin = CHAMPION_LIFE, pastorRoddyVideoUrl, showPendingVideo = false
} = {}) {
  if (!Object.hasOwn(TEMPLATES, kind)) throw new Error('Unknown guest or partner email');
  const { subject, headline, paragraphs, buttons, links = [] } = TEMPLATES[kind];
  const origin = httpsUrl(siteOrigin).origin;
  const logoUrl = `${origin}/assets/images/logo-gold.png`;
  const registrationUrl = `${origin}/dream-track-access.html`;
  const name = typeof firstName === 'string' ? firstName.trim().replace(/\s+/gu, ' ') : '';
  const greeting = `Dear ${name || 'friend'},`;
  const video = kind === 'first-visit' ? pastorVideoSlot(pastorRoddyVideoUrl, showPendingVideo) : null;
  const hrefFor = link => link.href ?? registrationUrl;
  const buttonHtml = buttons.map(button => `
    <table role="presentation" cellpadding="0" cellspacing="0" style="display:inline-table;margin:6px 4px;">
      <tr><td align="center" bgcolor="${button.color}" style="border-radius:6px;mso-padding-alt:13px 28px;">
        <a href="${escapeHtml(hrefFor(button))}" style="display:inline-block;background:${button.color};color:#ffffff;text-decoration:none;font-weight:bold;padding:13px 28px;border-radius:6px;font-size:15px;mso-padding-alt:0;">${button.label}</a>
      </td></tr>
    </table>`).join('');
  const linkHtml = links.map(link => `<a href="${escapeHtml(hrefFor(link))}" style="color:${NAVY};font-weight:bold;">${link.label}</a>`).join(' &nbsp;|&nbsp; ');

  return {
    subject,
    senderName: SENDER_NAME,
    text: [headline, greeting, ...paragraphs.map(paragraph => paragraph.replace(/<\/?strong>/g, '')),
      ...(video ? [video.text] : []),
      [...buttons, ...links].map(link => `${link.label}: ${hrefFor(link)}`).join('\n'),
      `${SIGN_OFF}\n${SENDER_NAME}\n${CHURCH_NAME}`].join('\n\n'),
    html: `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${escapeHtml(subject)}</title>
<style>@media (max-width:480px){.card-cell{padding-left:24px!important;padding-right:24px!important;}}</style></head>
<body style="margin:0;padding:0;background:#f4f2ec;">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#f4f2ec"><tr><td align="center" style="padding:28px 16px 48px;">
  <!--[if mso]><table role="presentation" width="620" cellpadding="0" cellspacing="0"><tr><td><![endif]-->
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" bgcolor="#ffffff" style="max-width:620px;border:1px solid #e3e3e3;border-radius:10px;">
    <tr><td class="card-cell" align="center" style="padding:28px 36px 6px;">
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:300px;"><tr><td align="center" bgcolor="#000000" style="padding:7px 8px 10px;">
        <img src="${escapeHtml(logoUrl)}" alt="${CHURCH_NAME}" width="284" style="display:block;margin:0 auto;width:100%;max-width:284px;height:auto;color:#ffffff;">
      </td></tr></table>
    </td></tr>
    <tr><td class="card-cell" align="center" style="padding:10px 42px 0;"><h1 style="font-family:Georgia,serif;font-size:24px;color:${NAVY};margin:8px 0 4px;">${headline}</h1></td></tr>
    <tr><td class="card-cell" style="padding:8px 42px 0;font-family:Arial,sans-serif;font-size:16px;line-height:1.65;color:#333;">
      <p>${escapeHtml(greeting)}</p>
      ${paragraphs.map(paragraph => `<p>${paragraph}</p>`).join('\n      ')}
    </td></tr>${video?.html ?? ''}
    <tr><td class="card-cell" align="center" style="padding:18px 42px 6px;">${buttonHtml}
      ${linkHtml ? `<p style="margin:10px 0 0;font-family:Arial,sans-serif;font-size:14px;">${linkHtml}</p>` : ''}
    </td></tr>
    <tr><td class="card-cell" style="padding:14px 42px 30px;font-family:Arial,sans-serif;font-size:16px;line-height:1.6;color:#333;">
      <p style="margin:0;">${SIGN_OFF}</p>
      <p style="margin:6px 0 0;"><strong>${SENDER_NAME}</strong><br>${CHURCH_NAME}</p>
    </td></tr>
  </table>
  <!--[if mso]></td></tr></table><![endif]-->
</td></tr></table>
</body></html>`
  };
}
