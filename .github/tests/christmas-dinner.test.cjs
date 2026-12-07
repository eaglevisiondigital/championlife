const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
let checks=0;const check=(a,b,label)=>{assert.deepEqual(a,b,label);checks++};

const events = new JSDOM(read('events.html'), {runScripts: 'outside-only'});
const {window} = events;
const {document} = window;
check(document.querySelectorAll('.grid.three .card').length, 3, 'weekly cards retained');
for (const title of ['Sunday Worship', 'Wednesday Night', '6 AM Prayer']) {
  assert(document.body.textContent.includes(title));
  checks++;
}
check(document.body.textContent.includes('Expanded Event Calendar Coming This Week'), false);
check(document.querySelector('[data-registration-cta], a[href*="christmas-dinner-2026"]'), null, 'registration link removed');
check(document.querySelector('.christmas-date').getAttribute('aria-label'), 'Sunday, December 6, 2026');
check(document.querySelector('.christmas-event-time').textContent, 'Sunday, December 6 · 5:00 PM–8:00 PM');
assert.match(document.querySelector('.christmas-feature-copy').textContent, /650 Denton Blvd NW\s*Fort Walton Beach, FL 32547/);
checks++;
check(document.querySelectorAll('script[src="assets/js/site.js"]').length, 1);
check(document.querySelector('[src*="christmas-dinner-2026"], [href*="christmas-dinner-2026"]'), null, 'retired assets are not loaded');
check(window.getComputedStyle(document.querySelector('.christmas-feature')).display, 'grid', 'event card is still styled');

const NativeDate = window.Date;
let now = '2026-10-04T04:59:59Z';
window.Date = class extends NativeDate {
  constructor(...args) { super(...(args.length ? args : [now])); }
};
let update;
window.setInterval = (callback, delay) => {
  check(delay, 30000, 'status refresh interval');
  update = callback;
};
window.eval(document.querySelector('#christmas-event-status').textContent);
const heading = document.querySelector('[data-tier-label]');
const pricing = document.querySelector('[data-current-pricing]');
const upcoming = ['Registration opens October 4', 'Early registration: ages 13+ $10 · ages 6–12 $5 · ages 0–5 FREE'];
const early = ['Early registration · through November 8', 'Ages 13+: $10.00 · Ages 6–12: $5.00 · Ages 0–5: FREE'];
const regular = ['Regular registration · through November 29', 'Ages 13+: $15.00 · Ages 6–12: $5.00 · Ages 0–5: FREE'];
const closed = ['Online registration closed', 'Online registration for the 2026 Champion Life Christmas Dinner is now closed.'];
const status = () => [heading.textContent, pricing.textContent];
check(status(), upcoming, 'initial pricing copy');
for (const [date, expected] of [
  ['2026-10-04T04:59:59Z', upcoming], ['2026-10-04T05:00:00Z', early],
  ['2026-11-08T18:00:00Z', early], ['2026-11-09T05:59:59Z', early],
  ['2026-11-09T06:00:00Z', regular], ['2026-11-29T18:00:00Z', regular],
  ['2026-11-30T05:59:59Z', regular], ['2026-11-30T06:00:00Z', closed]
]) {
  now = date;
  update();
  check(status(), expected, date);
}
now = '2026-11-30T05:59:59Z';
window.dispatchEvent(new window.Event('pageshow'));
check(status(), regular, 'returning to an open page refreshes the status');
now = '2026-11-30T06:00:00Z';
Object.defineProperty(document, 'hidden', {value: false});
document.dispatchEvent(new window.Event('visibilitychange'));
check(status(), closed, 'showing the tab refreshes the status');
check(document.querySelector('[data-registration-cta], a[href*="christmas-dinner-2026"]'), null, 'script leaves registration link removed');
window.close();

const manifest = new JSDOM(read('netlify-forms.html'));
const expected=['form-name','bot-field','primary_first_name','primary_last_name','email','phone','spouse_selected','spouse_first_name','spouse_last_name','attendees_json','attendee_count','pricing_tier','calculated_total','submitted_at','source_page'].sort();
check([...manifest.window.document.querySelector('form[name="christmas-dinner-2026"]').elements].map(e=>e.name).sort(),expected,'static capture manifest');
manifest.window.close();
console.log(`PASS ${checks} Christmas pricing, Chicago boundaries, closure and site integration checks`);
