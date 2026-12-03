import assert from 'node:assert/strict';

const peopleFiles = [
  'assets/css/family-hub.css',
  'assets/css/member-intake.css',
  'assets/js/family-hub.js',
  'assets/js/giving-utils.js',
  'assets/js/member-intake.js',
  'assets/js/staff-serving.js',
  'family-hub.html',
  'member-intake.html',
  'staff-member-intake.html',
  'staff-serving.html'
];

// The historical site inventory tests retain their exact order and hash.
export function charterPublicFiles(manifest) {
  const additions = manifest.filter(file => peopleFiles.includes(file));
  assert.deepEqual(additions.sort(), peopleFiles, 'Exactly the ten Round 1 entries appear once');
  return manifest.filter(file => !peopleFiles.includes(file));
}
