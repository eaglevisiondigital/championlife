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

const prechecklistFiles = [
  'assets/css/outreach-prechecklist-public.css',
  'assets/css/outreach-prechecklist-staff.css',
  'assets/js/outreach-prechecklist-navigation.js',
  'assets/js/outreach-prechecklist-public.js',
  'assets/js/outreach-prechecklist-staff.js',
  'assets/js/outreach-prechecklist-template.js',
  'outreach-prechecklist.html',
  'staff-outreach-prechecklist.html'
];

export function withoutOutreachPrechecklistFiles(manifest) {
  const additions = manifest.filter(file => prechecklistFiles.includes(file));
  assert.deepEqual(additions.sort(), prechecklistFiles, 'Exactly eight Pre-Checklist entries appear once');
  return manifest.filter(file => !prechecklistFiles.includes(file));
}

const partnerPlatformFiles = [
  'assets/css/partner-platform.css',
  'assets/js/partner-courses.js',
  'assets/js/partner-platform-access.js',
  'assets/js/partner-platform-navigation.js',
  'assets/js/partner-platform.js',
  'partner-platform.html'
];

export function withoutPartnerPlatformFiles(manifest) {
  const additions = manifest.filter(file => partnerPlatformFiles.includes(file));
  assert.deepEqual(additions.sort(), partnerPlatformFiles, 'Exactly six Partner Platform entries appear once');
  return manifest.filter(file => !partnerPlatformFiles.includes(file));
}

const guestFlowFiles = [
  'assets/css/guest-flow-public.css',
  'assets/css/staff-guests.css',
  'assets/js/guest-dream-track.js',
  'assets/js/guest-flow-config.js',
  'assets/js/guest-flow-public.js',
  'assets/js/guest-team-navigation.js',
  'assets/js/staff-guests.js',
  'guest-dream-track.html',
  'guest-visit-connection-card.html',
  'staff-guests.html'
];

export function withoutGuestFlowFiles(manifest) {
  const additions = manifest.filter(file => guestFlowFiles.includes(file));
  assert.deepEqual(additions.sort(), guestFlowFiles, 'Exactly ten guest flow entries appear once');
  return manifest.filter(file => !guestFlowFiles.includes(file));
}

export function withoutMindenFollowUpPage(manifest) {
  const page = 'minden/index.html';
  assert.equal(manifest.filter(file => file === page).length, 1, 'The Minden follow-up page appears once');
  return manifest.filter(file => file !== page);
}

export function withoutDecember6SermonBooklet(manifest) {
  const page = 'booklets/light-be-part-three/index.html';
  assert.equal(manifest.filter(file => file === page).length, 1, 'The December 6 booklet appears once');
  return manifest.filter(file => file !== page);
}

const guestIntakeFiles = [
  'assets/css/connection-card.css',
  'assets/js/connection-card.js',
  'connection-card.html'
];

export function withoutGuestIntakeFiles(manifest) {
  const additions = manifest.filter(file => guestIntakeFiles.includes(file));
  assert.deepEqual(additions.sort(), guestIntakeFiles, 'Exactly three guest intake entries appear once');
  return manifest.filter(file => !guestIntakeFiles.includes(file));
}

const classroomCheckInFiles = [
  'assets/css/classroom-checkin-family.css',
  'assets/css/classroom-checkin-kiosk.css',
  'assets/css/classroom-checkin.css',
  'assets/images/champion-kids-logo-crown-bw.png',
  'assets/images/champion-kids-logo-lion-bw.png',
  'assets/js/classroom-checkin-family.js',
  'assets/js/classroom-checkin-geofence.js',
  'assets/js/classroom-checkin-import.js',
  'assets/js/classroom-checkin-kiosk.js',
  'assets/js/classroom-checkin-print.js',
  'assets/js/classroom-checkin-profile.js',
  'assets/js/classroom-checkin-qr.js',
  'assets/js/classroom-checkin-room-configuration.js',
  'assets/js/classroom-checkin-staff.js',
  'assets/js/vendor/qrcode-generator.js',
  'classroom-check-in.html',
  'classroom-kiosk.html',
  'staff-classroom-check-in.html',
  'staff-classroom-import.html'
];

export function withoutClassroomCheckInFiles(manifest) {
  const additions = manifest.filter(file => classroomCheckInFiles.includes(file));
  assert.deepEqual(additions.sort(), classroomCheckInFiles, 'Exactly the reviewed Classroom Check-In entries appear once');
  return manifest.filter(file => !classroomCheckInFiles.includes(file));
}

const serveTeamsFiles = [
  'assets/css/my-serving.css',
  'assets/css/serve-teams.css',
  'assets/js/my-serving.js',
  'assets/js/serve-teams.js',
  'my-serving.html',
  'serve-teams.html'
];

export function withoutServeTeamsFiles(manifest) {
  const additions = manifest.filter(file => serveTeamsFiles.includes(file));
  assert.deepEqual(additions.sort(), serveTeamsFiles, 'Exactly six Serve Teams entries appear once');
  return manifest.filter(file => !serveTeamsFiles.includes(file));
}
