import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import vm from 'node:vm';
const read=p=>readFileSync(new URL('../../'+p,import.meta.url),'utf8');
const source=readFileSync(new URL('../../booklets/light-be-part-two/index.html',import.meta.url));
const text=source.toString('utf8');
const target='/booklets/light-be-part-two/index.html';
const hash=createHash('sha256').update(source).digest('hex');
assert.equal(hash,'9465d539bc7c267a68cc24031d9de5f84a37bfec51037c15571931e89d72e4e1','Exact byte-for-byte Pastor Roddy source, including embedded artwork');
assert.equal((text.match(/class="face page\b/g)||[]).length,6,'Exactly six original booklet pages');
for(const id of ['book','prevBtn','nextBtn','counter','flipper','dots'])assert(text.includes('id="'+id+'"'),'Required page control '+id);
const scripts=[...text.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)];
assert.equal(scripts.length,1);new vm.Script(scripts[0][1],{filename:'light-be-part-two-original.js'});
assert(text.includes('data:image/png;base64,')&&text.includes('data:image/webp;base64,'),'Original image assets remain embedded');
assert(text.includes('Light Be — Part Two'));
const manifest=JSON.parse(read('tools/site-build/public-files.json'));
assert.equal(manifest.filter(v=>v===target.replace(/^\//,'')).length,1,'Sunday booklet appears once in the explicit public manifest');
const coordinator=['staff-outreach-access.html','assets/js/staff-outreach-access.js','assets/css/staff-outreach-access.css'];
const prechecklist=[
 'outreach-prechecklist.html','staff-outreach-prechecklist.html',
 'assets/css/outreach-prechecklist-public.css','assets/css/outreach-prechecklist-staff.css',
 'assets/js/outreach-prechecklist-navigation.js',
 'assets/js/outreach-prechecklist-public.js','assets/js/outreach-prechecklist-staff.js','assets/js/outreach-prechecklist-template.js'
];
const priorManifest=manifest.filter(file=>!prechecklist.includes(file));
assert.equal(manifest.length,514+prechecklist.length,'Prior public files and the explicit outreach Pre-Checklist files');
// Canonical JSON of the 511-entry c50 production manifest preserves every prior path and its order.
assert.equal(createHash('sha256').update(JSON.stringify(priorManifest.slice(0,-coordinator.length))).digest('hex'),'597d38432276ea625eed57854c094a0a0d4c891f2ca26c9266c050f2987a4a3e','All 511 prior public entries remain unchanged');
assert.equal(new Set(manifest).size,manifest.length,'No duplicate public manifest entries');
const p1=['outreach-login.html','assets/css/outreach-login.css','assets/js/outreach-staff-session.js','outreach-team.html','assets/css/outreach-team-portal.css','assets/js/outreach-team-portal.js','staff-outreach-team-travel.html','assets/css/outreach-team-travel.css','assets/js/outreach-team-travel.js'];
assert.deepEqual(priorManifest.slice(-(p1.length+coordinator.length)),[...p1,...coordinator],'Existing protected P1 entries remain exact, followed only by the three reviewed coordinator setup files');
for(const file of coordinator)assert.equal(manifest.filter(v=>v===file).length,1,'Exactly one reviewed coordinator setup entry: '+file);
for(const file of prechecklist)assert.equal(manifest.filter(v=>v===file).length,1,'Exactly one Pre-Checklist entry: '+file);
const notes=read('sermon-notes.html');
assert(notes.includes('src="'+target+'"')&&notes.includes('href="'+target+'"')&&!notes.includes('https://www.inrevival.com/sermon'),'Current notes embed and direct link use only the new Sunday booklet');
for(const prior of ['wednesday-2026-11-18-service-notes/','light-be-part-one/'])assert(notes.includes(prior),'Archive unchanged '+prior);
const bridge=read('worship/public-bridge.mjs');
assert(bridge.includes("date:'2026-11-22',title:'Light Be — Part Two',url:'"+target+"'"),'Current Watch service selects new booklet');
assert(bridge.includes("date:'2026-11-15'")&&bridge.includes("date:'2026-11-18'"),'Sunday and Wednesday archives preserved');
const watch=read('worship/watch.mjs');assert(watch.includes("frame.setAttribute('sandbox','allow-scripts')"),'Live notebook retains isolated sermon iframe');
const headers=read('netlify.toml');assert.equal((headers.match(/frame-src 'self' about:/g)||[]).length,2,'Watch CSP allows only same-origin booklets plus existing providers');
console.log('PASS: exact Pastor HTML SHA256, six interactive pages, full script syntax, archives, current links, explicit manifest, protected P1 tail, and Watch iframe boundaries');
