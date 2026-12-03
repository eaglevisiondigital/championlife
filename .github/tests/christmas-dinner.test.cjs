const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {JSDOM}=require('jsdom');
const root=path.resolve(__dirname,'../..');
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const script=read('assets/js/christmas-dinner-2026.js');
const core=require(path.join(root,'assets/js/christmas-dinner-2026.js'));
let checks=0;const check=(a,b,label)=>{assert.deepEqual(a,b,label);checks++};
for(const [date,tier]of [
 ['2026-10-04T04:59:59Z','upcoming'],['2026-10-04T05:00:00Z','early'],
 ['2026-11-08T18:00:00Z','early'],['2026-11-09T05:59:59Z','early'],['2026-11-09T06:00:00Z','regular'],
 ['2026-11-29T18:00:00Z','regular'],['2026-11-30T05:59:59Z','regular'],['2026-11-30T06:00:00Z','closed']])check(core.tierAt(new Date(date)),tier,date);
for(const tier of ['early','regular'])for(const [age,cents]of [[0,0],[5,0],[6,500],[12,500],[13,tier==='early'?1000:1500],[120,tier==='early'?1000:1500]])check(core.ageRate(String(age),tier),cents,`${age}/${tier}`);
for(const age of ['','-1','1.5','121','Infinity','abc','2e1']){assert.throws(()=>core.ageRate(age,'early'));checks++}
const household={primary_first_name:'John',primary_last_name:'Smith',spouse_selected:true,spouse_first_name:'Jane',spouse_last_name:'Smith',family:[{first_name:'Sarah',last_name:'Smith',age:'8'},{first_name:'Luke',last_name:'Smith',age:'3'}]};
check(core.calculate(household,new Date('2026-10-04T18:00Z')).cents,2500,'example family early');
check(core.calculate(household,new Date('2026-11-09T18:00Z')).cents,3500,'example family regular');
assert.throws(()=>core.calculate(household,new Date('2026-11-30T06:00Z')),/closed/);checks++;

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
const NativeDate = window.Date;
window.Date = class extends NativeDate {
  constructor(...args) { super(...(args.length ? args : ['2026-12-02T18:00:00Z'])); }
};
window.eval(script);
check(document.querySelector('[data-tier-label]').textContent, 'Online registration closed');
check(document.querySelector('[data-registration-cta], a[href*="christmas-dinner-2026"]'), null, 'script leaves registration link removed');
window.close();

const manifest = new JSDOM(read('netlify-forms.html'));
const expected=['form-name','bot-field','primary_first_name','primary_last_name','email','phone','spouse_selected','spouse_first_name','spouse_last_name','attendees_json','attendee_count','pricing_tier','calculated_total','submitted_at','source_page'].sort();
check([...manifest.window.document.querySelector('form[name="christmas-dinner-2026"]').elements].map(e=>e.name).sort(),expected,'static capture manifest');
manifest.window.close();
console.log(`PASS ${checks} Christmas pricing, Chicago boundaries, closure and site integration checks`);
