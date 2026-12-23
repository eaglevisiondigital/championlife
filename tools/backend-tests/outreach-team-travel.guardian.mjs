// Synthetic local regression for guardian correction and complete confirmation.
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import assert from'node:assert/strict';import{randomUUID as uuid}from'node:crypto';import{fixture}from'./outreach-team-travel.fixture.mjs';
const f=await fixture(process.env.TEST_NATIVE_PG==='1'),{db,q,as,call,member,leg,vehicle,qualify,campaign,org,owner}=f;let n=0;
const ok=(v,m)=>{assert.ok(v,m);n++;console.log('PASS '+m)},reject=async(fn,p,m)=>{await assert.rejects(fn,p);ok(true,m)};
const admin=async(s,p=[])=>{await db.exec('reset role');try{return await q(s,p)}finally{await db.exec('set role authenticated')}};
const historyCount=async()=>(await admin('select count(*)::int n from outreach_team_history')).rows[0].n;
const seatRow=async id=>(await admin('select state,revision,confirmed_at,confirmed_by from outreach_team_vehicle_assignments where id=$1',[id])).rows[0];
try{
 const a=await member('Synthetic Guardian A',35),b=await member('Synthetic Guardian B',37),driver=await member('Synthetic Driver',40),minor=await member('Synthetic Minor',12),hh=uuid();
 await admin("insert into households(id,organization_id,name)values($1,$2,'Synthetic shared guardian household')",[hh,org]);
 for(const[p,r]of[[a.person,'adult'],[b.person,'adult'],[minor.person,'child']])await admin('insert into household_members(organization_id,household_id,person_id,relationship)values($1,$2,$3,$4)',[org,hh,p,r]);
 await as(owner);const review=guardian=>call('guardian_review',{member_id:minor.id,revision:minor.revision,guardian_member_id:guardian.id,household_id:hh,reason:'Synthetic explicit legal guardian review'});
 await review(a);minor.revision++;const l=await leg('Synthetic confirmed leg',true),v=await vehicle('Synthetic guardian van',5,4);await qualify(driver,v);
 const assign=m=>call('assignment_save',{member_id:m.id,leg_id:l,vehicle_id:v,seat_role:'passenger'});
 await call('assignment_save',{member_id:driver.id,leg_id:l,vehicle_id:v,seat_role:'driver'});await assign(a);let seat=(await assign(minor)).id;
 let count=await historyCount();await reject(()=>review(b),/Release travel assignments before guardian correction/,'guardian correction refused while minor has assigned travel');
 ok((await admin('select guardian_member_id,revision from outreach_team_members where id=$1',[minor.id])).rows[0].guardian_member_id===a.id,'rejected correction preserves original guardian');
 ok(await historyCount()===count,'rejected correction creates no review audit');
 // Recreate only in the synthetic fixture the legacy state the old RPC allowed:
 // guardian B is reviewed, but has no seat in this vehicle. Do not weaken the RPC.
 await admin('update outreach_team_members set guardian_member_id=$1,revision=revision+1 where id=$2',[b.id,minor.id]);minor.revision++;
 count=await historyCount();await reject(()=>call('assignment_confirm',{assignment_id:seat,revision:1}),/Current travel arrangement requires review/,'complete confirmation gate rejects missing current guardian in same vehicle/leg');
 const failed=await seatRow(seat);ok(failed.state==='assigned'&&failed.revision===1&&failed.confirmed_at===null&&failed.confirmed_by===null,'failed tentative confirmation rolls back state/revision/timestamps');
 ok(await historyCount()===count,'failed confirmation records no successful operation audit');
 await call('assignment_cancel',{assignment_id:seat,revision:1,reason:'Synthetic explicit dependent seat release'});await review(a);minor.revision++;
 ok((await admin('select guardian_member_id from outreach_team_members where id=$1',[minor.id])).rows[0].guardian_member_id===a.id,'guardian review remains available after explicit seat release');
 seat=(await assign(minor)).id;await call('assignment_confirm',{assignment_id:seat,revision:1});
 ok((await call('manifest',{leg_id:l})).find(x=>x.assignment_id===seat).confirmation_valid===true,'legitimate current guardian arrangement still confirms');
 const before=(await admin('select guardian_member_id,revision from outreach_team_members where id=$1',[minor.id])).rows[0];count=await historyCount();
 await reject(()=>review(b),/Release travel assignments before guardian correction/,'guardian correction refused while minor has confirmed travel');
 await reject(()=>review(a),/Release travel assignments before guardian correction/,'even same-guardian correction requires releasing active travel');
 const unchanged=(await admin('select guardian_member_id,revision from outreach_team_members where id=$1',[minor.id])).rows[0];assert.deepEqual(unchanged,before);ok(await historyCount()===count,'rejected confirmed-travel corrections preserve guardian/revision/audit');
 ok((await call('manifest',{leg_id:l})).find(x=>x.assignment_id===seat).confirmation_valid===true,'blocked correction preserves valid existing itinerary');
 await call('assignment_cancel',{assignment_id:seat,revision:2,reason:'Synthetic explicit dependent seat release'});await review(b);minor.revision++;
 await reject(()=>assign(minor),/same vehicle\/leg/,'new guardian must occupy same vehicle before new seat reservation');
 await assign(b);seat=(await assign(minor)).id;await call('assignment_confirm',{assignment_id:seat,revision:1});
 ok((await call('manifest',{leg_id:l})).find(x=>x.assignment_id===seat).confirmation_valid===true,'explicit release/review/reassignment under new guardian succeeds');
 await linkedApplicationDecisions();
 console.log(n+' guardian correction/complete-confirmation checks passed ('+(process.env.TEST_NATIVE_PG==='1'?'native PostgreSQL':'PGlite')+')');
}finally{await db.close()}

async function linkedApplicationDecisions() {
 // The volunteer RPC requires a supported campaign. Use the local Minden seed,
 // separate from the correction cases above, and keep every delivery on hold.
 await db.exec('reset role');
 for (const file of [
  'release/outreach-staff-access-v1-forward-candidate.sql',
  'migrations/20261220174416_st_thomas_mission_signup.sql',
  'migrations/20261220175613_st_thomas_volunteer_applications.sql',
  'release/staff-volunteer-application-decisions.sql'
 ]) await db.exec(readFileSync(new URL('../../supabase/' + file, import.meta.url), 'utf8'));
 const {rows:[{id:minden}]} = await q("select id from public.outreach_campaigns where organization_id=$1 and code='minden_la_2026'", [org]);
 const team = (action, data) => call(action, data, minden);
 const volunteer = async (action, data) => (await q('select public.outreach_volunteer_workspace($1,$2) result',
  [action, {campaign_id:minden, ...data}])).rows[0].result;
 const driver = await member('Linked driver', 39, minden);
 const guardian = await member('Linked guardian', 35, minden);
 const minor = await member('Linked passenger', 12, minden);
 const riders = new Map([[driver, f.viewer], [guardian, f.outsider], [minor, f.learner]]);
 const household = uuid();
 await admin("insert into households(id,organization_id,name) values ($1,$2,'Linked household')", [household,org]);
 for (const [person,account] of riders) {
  await admin(`insert into portal_account_links(organization_id,person_id,user_id,verification_note)
   values ($1,$2,$3,'Synthetic independently verified account')`, [org,person.person,account]);
  await admin("insert into private.outreach_volunteer_mail(application_id,payload,state) values ($1,'{}','held')", [person.application]);
  if (person !== driver) await admin(`insert into household_members(organization_id,household_id,person_id,relationship)
   values ($1,$2,$3,$4)`, [org,household,person.person,person === minor ? 'child' : 'adult']);
 }
 await as(owner);
 await team('guardian_review', {member_id:minor.id, revision:minor.revision, guardian_member_id:guardian.id,
  household_id:household, reason:'Synthetic guardian verification'});
 const itinerary = {departure_at:'2026-12-19T14:00:00.000Z', departure_location:'Synthetic meeting point', destination:'Synthetic destination'};
 const {id:leg_id} = await team('leg_save', {label:'Outbound', itinerary_confirmed:true, ...itinerary});
 const {id:vehicle_id} = await team('vehicle_save', {label:'Linked van', vehicle_type:'Van', total_capacity:3, passenger_capacity:2});
 await team('driver_review', {member_id:driver.id, vehicle_id, qualified:true, revision:0, reason:'Synthetic qualified driver'});
 for (const person of riders.keys()) {
  const {id} = await team('assignment_save', {member_id:person.id, leg_id, vehicle_id, seat_role:person === driver ? 'driver' : 'passenger'});
  await team('assignment_confirm', {assignment_id:id, revision:1});
 }
 const snapshot = async () => ({
  members:(await admin('select * from public.outreach_team_members where campaign_id=$1 order by id', [minden])).rows,
  seats:(await admin('select * from public.outreach_team_vehicle_assignments where campaign_id=$1 order by id', [minden])).rows,
  history:(await admin('select * from public.outreach_team_history where campaign_id=$1 order by id', [minden])).rows
 });
 const original = await snapshot();
 const list = await volunteer('list');
 assert.equal(list.application_decisions, true);
 assert.equal(list.applications.length, 3);
 const applications = new Map();
 for (const {id,revision,status} of list.applications) {
  const annotated = await volunteer('review', {id,revision,status,note:'Synthetic private note'});
  applications.set(id,annotated);
 }

 // Keep each participant's page open across decisions. The local Auth adapter
 // feeds the actual scoped RPC result to the unchanged participant renderer.
 const portal = readFileSync(new URL('../../assets/js/outreach-team-portal.js', import.meta.url), 'utf8');
 const html = readFileSync(new URL('../../outreach-team.html', import.meta.url), 'utf8');
 const pages = new Map();
 let renders = 0;
 async function verifyPortal(account, data, visible) {
  const user = {id:account};
  const win = pages.get(account) || new JSDOM(html, {
   runScripts:'outside-only', url:'https://example.test/outreach-team.html?campaign='+minden
  }).window;
  const root = win.document.getElementById('outreach-team-portal');
  let reads = 0;
  const rpc = async (name,args) => {
   assert.equal(name, 'outreach_team_own');
   assert.equal(args.p_campaign, minden);
   reads++;
   return {data};
  };
  if (pages.has(account)) {
   win.ChampionLifeAuth.client.rpc = rpc;
   root.querySelector('button').click();
  } else {
   pages.set(account,win);
   win.ChampionLifeAuth = {getUser:async()=>user, getSession:async()=>({user}), client:{rpc,auth:{onAuthStateChange(){}}}};
   win.eval(portal);
  }
  await new Promise(resolve=>setImmediate(resolve));
  assert.equal(reads, 1);
  const status = data[0].source_application_status;
  const labels = {pending:'Received', under_review:'Under Review', not_selected:'Not Selected', application_approved:'Application Approved'};
  const declined = status === 'not_selected';
  assert.equal(root.querySelector('.trip-badge').textContent, declined ? 'Not Selected' : 'Approved to Serve');
  assert.deepEqual([...root.querySelectorAll('article > section:first-child dt, article > section:first-child dd')].map(node=>node.textContent),
   ['Application Record', labels[status], declined ? 'Previous Team Decision' : 'Team Decision', 'Approved to Serve']);
  const departure = new Intl.DateTimeFormat(undefined,{dateStyle:'medium',timeStyle:'short'}).format(new Date(itinerary.departure_at));
  for (const value of ['Confirmed Itinerary','Outbound','Linked van',departure,itinerary.departure_location,itinerary.destination]) {
   assert.equal(root.textContent.includes(value), visible, 'participant itinerary visibility for '+value);
  }
  if (!visible) assert.match(root.textContent, /Travel details will appear here after the outreach team confirms them/);
  renders++;
 }
 async function verifyTrips(declined = null) {
  for (const [person,account] of riders) {
   await as(account);
   const {rows:[{result}]} = await q('select public.outreach_team_own($1) result', [minden]);
   assert.equal(result.length, 1);
   const [own] = result;
   assert.equal(own.member_id, person.id);
   assert.equal(own.status, 'approved');
   assert.equal(own.source_application_status, applications.get(person.application).status);
   const ready = person !== declined && !(person === minor && declined === guardian);
   const visible = ready && declined !== driver;
   assert.equal(own.travel_ready, ready);
   assert.equal(own.travel.length, 1);
   const [trip] = own.travel;
   assert.equal(trip.leg, 'Outbound');
   assert.equal(trip.vehicle, 'Linked van');
   assert.equal(trip.state, 'confirmed');
   assert.equal(trip.itinerary_confirmed, visible);
   assert.equal(trip.departure_location, visible ? itinerary.departure_location : null);
   assert.equal(trip.destination, visible ? itinerary.destination : null);
   if (visible) assert.equal(new Date(trip.departure_at).toISOString(), itinerary.departure_at);
   else assert.equal(trip.departure_at, null);
   await verifyPortal(account, result, visible);
  }
  assert.deepEqual(await snapshot(), original, 'Team approvals, assignments, confirmations and history are unchanged');
 }
 await verifyTrips();
 ok(true, 'all three linked participants initially receive their confirmed itinerary');
 for (const [person,role] of [[minor,'passenger'], [guardian,'guardian'], [driver,'driver']]) {
  for (const status of ['not_selected','application_approved']) {
   await as(owner);
   const {id,revision,status:before} = applications.get(person.application);
   const saved = await volunteer('decision', {id,revision,status});
   assert.deepEqual(saved, {campaign_id:minden, id, revision:revision+1, status});
   applications.set(id,saved);
   const detail = await volunteer('detail', {id});
   const reviews = detail.history.filter(entry => entry.kind === 'volunteer.application.review');
   assert.equal(reviews.length, status === 'not_selected' ? 2 : 3);
   assert.ok(reviews.some(entry => entry.actor_user_id === owner && entry.metadata.before === before && entry.metadata.after === status));
   await verifyTrips(status === 'not_selected' ? person : null);
   ok(true, role+' '+status+' updates only the affected itinerary disclosures and records the application review');
  }
 }
 ok(true, 'participant pages refresh application and Team labels and hide or restore confirmed itinerary details');

 // Distinct synthetic reviewer decisions, never a blanket status conversion.
 const rollback = readFileSync(new URL('../../supabase/release/staff-volunteer-application-decisions-rollback.sql', import.meta.url), 'utf8');
 const records = async () => ({
  applications:(await admin('select * from public.outreach_volunteer_applications where campaign_id=$1 order by id', [minden])).rows,
  audit:(await admin('select * from public.outreach_campaign_audit where campaign_id=$1 order by id', [minden])).rows
 });
 async function reconcile(person, status) {
  await as(owner);
  const {id,revision,review_note:note,status:before} = await volunteer('detail', {id:person.application});
  assert.equal(before, 'application_approved');
  assert.equal(note, 'Synthetic private note');
  const saved = await volunteer('review', {id,revision,status,note});
  assert.equal(saved.revision, revision+1);
  assert.equal(saved.status, status);
  assert.equal(saved.review_note, note);
  assert.ok(saved.history.some(entry => entry.kind === 'volunteer.application.review' && entry.actor_user_id === owner
   && entry.metadata.before === before && entry.metadata.after === status && entry.metadata.note === note));
  applications.set(id,saved);
  await verifyTrips(status === 'not_selected' ? person : null);
 }
 await reconcile(driver, 'under_review');
 await reconcile(minor, 'under_review');
 const blocked = await records();
 assert.equal(blocked.applications.filter(row => row.status === 'application_approved').length, 1);
 await db.exec('reset role');
 await assert.rejects(db.exec(rollback), /Reconcile application_approved/);
 await db.exec('rollback');
 assert.deepEqual(await records(), blocked);
 assert.deepEqual(await snapshot(), original);
 ok(true, 'one remaining Minden approval blocks rollback without changing applications, audit or travel');

 await reconcile(guardian, 'not_selected');
 const reviewed = await records();
 assert.equal(reviewed.applications.some(row => row.status === 'application_approved'), false);
 ok(true, 'individual reviews preserve notes and record the three decisions, leaving zero Minden approvals');
 await db.exec('reset role');
 await db.exec(rollback);
 assert.deepEqual(await records(), reviewed);
 await as(owner);
 assert.equal(Object.hasOwn(await volunteer('list'), 'application_decisions'), false);
 await verifyTrips(guardian);
 assert.equal(renders, 33);
 ok(true, 'rollback preserves decisions, audit, Team and seats. Guardian and minor itineraries stay hidden, driver itinerary stays visible');
 console.log(renders+' linked participant page renders verified through rollback');
 for (const win of pages.values()) win.close();
}
