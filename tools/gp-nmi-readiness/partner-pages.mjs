// Preview only. Each link picks an approved accounting fund by frequency.
// Where Most Needed is a historical record and has no mapping to 1211.
const church = {
  name: 'Champion Life',
  route: 'online',
  logo: 'logo-gold.png',
  codes: {monthly:'1211', once:'1211'},
  heading: 'Give to Champion Life',
  description: 'Support the ministries of Champion Life Church. Choose how often to give, then enter your own amount.',
  other: '/outreach-partner.html',
  otherName: 'SowGo Outreach'
};
const outreach = {
  name: 'SowGo Outreach',
  route: 'sowgo',
  logo: 'sowgo-logo-light.png',
  codes: {monthly:'21132', once:'21131'},
  heading: 'Partner with SowGo',
  description: 'Support SowGo Outreach. Choose how often to give, then enter your own amount.',
  other: '/give.html',
  otherName: 'Champion Life'
};

function page(partner, titles) {
  const link = (frequency, label) => {
    const code = partner.codes[frequency];
    if (!titles.some(([key]) => key === code)) throw Error('Missing TEST partner fund');
    const path = '/giving-test/' + partner.route + '/?frequency=' + frequency + '&fund=' + code;
    return `<a href="${path.replaceAll('&', '&amp;')}" aria-describedby="details">${label}<span aria-hidden="true">→</span></a>`;
  };
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width,initial-scale=1">
  <meta name="robots" content="noindex,nofollow">
  <title>${partner.name} · Test giving</title>
  <style>
    * { box-sizing:border-box }
    body { margin:0; color:#052843; background:#f7f7f3; font:1.0625rem/1.55 system-ui,sans-serif }
    header { background:#052843; color:white }
    header div, main { max-width:39rem; margin:auto; padding:1.5rem }
    header div { display:flex; align-items:center; flex-wrap:wrap; justify-content:space-between; gap:1rem }
    img { width:min(50%,12rem); height:auto }
    header span { font-size:.8125rem; font-weight:700; letter-spacing:.1em }
    main { padding-block:clamp(2rem,7vh,5rem) }
    h1 { margin:0; font-size:clamp(2rem,6vw,3.25rem); line-height:1.1; letter-spacing:-.045em }
    a { color:inherit; text-underline-offset:.2em }
    a:focus-visible { outline:3px solid #a54515; outline-offset:4px }
    nav { display:grid; gap:.75rem; margin-block:1.75rem }
    nav a { display:flex; justify-content:space-between; padding:1rem 1.25rem; border-radius:.5rem;
      text-decoration:none; border:1px solid #052843; font-weight:650; background:white }
    nav a:first-child { background:#052843; color:white }
    nav a:hover { text-decoration:underline }
    #details, footer { font-size:.9375rem; color:#405667 }
    #details p { margin:.35rem 0 }
    footer { margin-top:2rem; border-top:1px solid #c3ced6; padding-top:1.25rem;
      display:flex; flex-wrap:wrap; justify-content:space-between; gap:1rem }
  </style>
</head>
<body>
  <header><div><img src="/assets/images/${partner.logo}" alt="${partner.name}"><span>TEST ONLY</span></div></header>
  <main>
    <h1>${partner.heading}</h1>
    <p>${partner.description}</p>
    <p><strong>Test preview.</strong> Use test details only. No real donation will be made.</p>
    <nav aria-label="Giving frequency">
      ${link('monthly', 'Give monthly')}
      ${link('once', 'Make a one-time gift')}
    </nav>
    <div id="details">
      <p>Eligible gifts are tax-deductible to the extent allowed by law. Test gifts have no tax value.</p>
      <p>Preview hosted by Living Faith Christian Center INC DBA Champion Life.</p>
    </div>
    <footer><a href="/">Test checkout</a><a href="${partner.other}">${partner.otherName} giving</a></footer>
  </main>
</body>
</html>
`;
}

export function partnerPages(titles) {
  const sowgo = page(outreach, titles);
  return {
    'give.html': page(church, titles),
    'outreach-giving.html': sowgo,
    'outreach-partner.html': sowgo,
    'outreach-give/index.html': sowgo
  };
}
