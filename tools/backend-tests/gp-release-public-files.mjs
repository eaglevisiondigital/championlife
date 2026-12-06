import assert from 'node:assert/strict';

const addedPublicFiles = [
  'assets/css/connection-card.css',
  'assets/css/family-hub.css',
  'assets/css/partner-platform.css',
  'assets/js/connection-card.js',
  'assets/js/family-hub.js',
  'assets/js/partner-courses.js',
  'assets/js/partner-platform-access.js',
  'assets/js/partner-platform-navigation.js',
  'assets/js/partner-platform.js',
  'assets/js/partner-watch-bridge.js',
  'assets/js/partner-watch-workspace.html',
  'assets/js/partner-watch.js',
  'connection-card.html',
  'family-hub.html',
  'partner-platform.html'
];
const december6Booklet = 'booklets/light-be-part-three/index.html';

export function historicalPublicFiles(manifest) {
  const added = new Set([...addedPublicFiles, december6Booklet]);
  assert.deepEqual(manifest.filter(file => added.has(file)).sort(), [...added].sort(),
    'The December 6 booklet and the scoped release files each appear once');
  return manifest.filter(file => !added.has(file));
}
