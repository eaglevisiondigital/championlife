// The existing Hub is the only entry point. Explicitly opt in on TEST builds.
// No changes to the production file manifest or production login redirects.
export const kidsBranch = 'codex/gp-kids-family-hub-20261216';

export const kidsAssets = [
  'assets/js/app-shell.js', 'assets/css/app-shell.css',
  'assets/js/family-kids-games.js', 'assets/css/family-kids-games.css',
  'assets/js/family-kids-staff.js', 'assets/css/family-kids-staff.css',
  'assets/js/family-kids.js', 'assets/css/family-kids.css'
];

export const hubDependencies = [
  'family-hub.html', 'assets/js/family-hub.js', 'assets/css/family-hub.css',
  'assets/js/giving-utils.js', 'assets/css/classroom-checkin-family.css',
  'assets/js/classroom-checkin-profile.js', 'assets/js/partner-platform-access.js',
  'assets/js/partner-platform-navigation.js', 'assets/images/champion-kids-logo-lion-bw.png',
  'assets/images/champion-kids-logo-crown-bw.png'
];

export function kidsPage(html) {
  const styles = kidsAssets.filter(x => x.endsWith('.css') && !x.includes('app-shell'))
    .map(x => '  <link rel="stylesheet" href="/' + x + '">').join('\n');
  const scripts = kidsAssets.filter(x => x.endsWith('.js') && !x.includes('app-shell'))
    .map(x => '  <script defer src="/' + x + '"></script>').join('\n');
  const actions = '    <a id="family-intake"';
  const last = '  <script defer src="assets/js/family-hub.js">';
  if (!html.includes(actions) || !html.includes(last)) throw new Error('Family Hub integration point missing.');
  return html.replace('</head>', styles + '\n</head>')
    .replace(actions, '    <section id="family-kids" aria-label="Kids" hidden></section>\n' + actions)
    .replace(last, scripts + '\n' + last);
}
