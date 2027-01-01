// Disposable PGlite only. No project URL, provider client or outbound worker.
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { randomUUID as uuid } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const root = new URL('../../', import.meta.url);
const read = path => readFileSync(new URL(path, root), 'utf8');
const q = (sql, args = []) => db.query(sql,args);
const one = async (sql, args = []) => (await q(sql,args)).rows[0]?.value;
const auth = async (id, role = 'authenticated') => {
  await db.exec('reset role');
  await q("select set_config('request.jwt.claim.sub',$1,false)", [id || '']);
  if (role) await db.exec('set role ' + role);
};
const candidate = read('supabase/release/contact-communication-forward-candidate.sql');
const deny = async (request, code = '42501') => assert.rejects(request,{code});
const org = uuid(), other = uuid(), sender = uuid(), reviewer = uuid(), viewer = uuid();
const contact = uuid(), second = uuid(), teen = uuid(), minor = uuid(), unknown = uuid();
const task = uuid();
const preview = (person = contact, tenant = org) =>
  one('select public.contact_communication_history($1,$2) as value',[tenant,person]);
const record = ({ tenant=org, person=contact, request=uuid(), action='manual', channel='text',
  body='Synthetic message', workflow=null, taskId=null, subject=null, source=null } = {}) =>
  one('select public.contact_communication_record($1,$2,$3,$4,$5,$6,$7,$8,$9,$10) as value',
    [tenant,person,request,action,channel,body,workflow,taskId,subject,source]);
const automatic = (person,channel,id=uuid()) =>
  one("select private.contact_communication_workflow($1,$2,$3,'guest-follow-up',$4,$5) as value",
    [org,person,id,channel,channel==='video'?'https://media.example.test/watch/123':'A synthetic reminder']);
const url = 'https://media.example.test/video';
try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  const migrations = readdirSync(new URL('supabase/migrations/',root)).filter(f=>f.endsWith('.sql')).sort();
  const omitted = process.argv.includes('--without-tenant-and-partner') ? [
    '20261203160000_tenant_provisioning.sql',
    '20261203160100_tenant_legacy_isolation.sql',
    '20261203160200_partner_platform.sql',
    '20261203160300_partner_courses.sql'
  ] : [];
  for (const file of migrations) {
    if (omitted.includes(file)) continue;
    try { await db.exec(read('supabase/migrations/' + file)); }
    catch (error) { throw new Error(file + ' ' + error.message); }
  }
  if (omitted.length) {
    assert.equal(await one("select to_regclass('private.tenant_configurations') as value"),null);
    assert.equal(await one("select to_regclass('private.partner_platform_settings') as value"),null);
  }
  await assert.rejects(db.exec(candidate),/explicit acceptance/);
  await db.exec("begin; set local gp.communication_environment='gp-acceptance'; set local gp.communication_target='wrong';");
  await assert.rejects(db.exec(candidate),/explicit acceptance/);
  await db.exec('rollback');
  await db.exec("begin; set local gp.communication_environment='offline';");
  await db.exec(candidate);
  await db.exec('commit');
  console.log('PASS', migrations.length-omitted.length, 'migrations and simulation-only installation guard');

  await q("insert into public.organizations(id,slug,name,kind) values ($1,'fixture-church','TEST Church','church'),($2,'fixture-ministry','TEST Ministry','ministry')",[org,other]);
  for (const [id,staffName] of [[sender,'Pastor Sample'],[reviewer,'Lauren Example'],[viewer,'Read Only']]) {
    await q("insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())",[id,id+'@example.test']);
    await q('insert into public.organization_staff_directory(organization_id,user_id,display_name) values ($1,$2,$3)',[org,id,staffName]);
    const grants = id===viewer ? ['people.read'] : ['people.read','communications.send','people.create','people.update','followup.read','followup.manage'];
    await q('insert into public.organization_staff_permissions(organization_id,user_id,permission) select $1,$2,unnest($3::text[])',[org,id,grants]);
  }
  await auth(sender,null);
  for (const id of [contact,second,teen,minor,unknown]) {
    await q("insert into public.organization_people(id,organization_id,first_name,last_name,email,phone,is_child) values($1,$2,'Sample','Contact',$3,'+15555550101',$4)",[id,org,id+'@example.test',id===minor]);
  }
  await q("insert into public.followup_tasks(id,organization_id,person_id,title) values ($1,$2,$3,'Synthetic follow-up')",[task,org,contact]);
  assert.deepEqual((await preview()).channels,[]);
  await deny(record());
  for (const [id,age] of [[contact,20],[second,42],[teen,19],[minor,26],[unknown,null]]) {
    await q(`insert into private.contact_channel_reviews
      (organization_id,person_id,channel,destination,consent_at,evidence_ref,verified_birth_date,age_verified_at)
      select $1,$2,k,case when k='text' then '+15555550101' else $3 end,now(),'TEST only',
        case when k='video' then (current_date-make_interval(years=>$4::integer))::date end,
        case when k='video' and $4::integer is not null then now() end
      from unnest(array['text','email','video']) k`, [org,id,id+'@example.test',age]);
  }
  await auth(sender);
  const start = await preview();
  assert.equal(start.staff_name, 'Pastor Sample');
  assert.deepEqual(start.channels,['text','email','video']);
  assert.equal(start.video_allowed,true);
  assert.deepEqual(start.entries,[]);
  assert.deepEqual(start.tasks,[{id:task,title:'Synthetic follow-up'}]);
  console.log('PASS contact authority, explicit consent, age 20 and open follow-up');
  const request = uuid();
  const text = await record({ request });
  assert.equal(text.entry.staff_name,'Pastor Sample');
  assert.equal(text.entry.is_workflow,false);
  assert.equal(text.entry.status,'simulated');
  assert.equal(text.delivered,false);
  assert.equal(text.simulated,true);
  assert.equal(text.duplicate,false);
  const repeated = await record({ request });
  assert.equal(repeated.duplicate,true);
  assert.deepEqual(text.entry,repeated.entry);
  await deny(record({ request, body:'Changed' }),'22023');
  const email = await record({ channel:'email', subject:'Welcome' });
  const video = await record({ channel:'video', body:url });
  await deny(record({ channel:'video',body:'Not a video URL' }),'22023');
  await deny(record({ action:'workflow', workflow:'unsolicited' }),'22023');
  const trigger = await record({ action:'trigger', workflow:'guest-reminder' });
  assert.equal(trigger.entry.is_workflow,true);
  assert.equal(trigger.entry.workflow_key,'guest-reminder');
  await deny(record({ action:'trigger',workflow:'not a key' }),'22023');
  const followup = await record({ action:'resend',taskId:task });
  assert.equal(followup.entry.task_id,task);
  await deny(record({ action:'resend',taskId:task,person:second }));
  await deny(record({ action:'resend',taskId:uuid() }));
  await deny(record({ action:'resend',source:text.entry.id,person:second }),'22023');
  await deny(record({ action:'resend',source:video.entry.id,body:null }),'22023');
  await deny(record({ action:'resend',source:text.entry.id,body:'Modified' }),'22023');
  const resend = await record({ action:'resend',source:email.entry.id,channel:'email',body:null });
  assert.equal(resend.entry.subject,'Welcome');
  assert.equal(resend.entry.body,email.entry.body);
  assert.equal(resend.entry.source_id,email.entry.id);
  assert.equal((await preview()).entries.length,6);
  assert.equal((await preview(second)).entries.length,0);
  console.log('PASS three simulated channels, trigger, task and entry resend, retries and contact boundaries');

  await auth(reviewer);
  await deny(record({ request }),'22023');
  const secondStaff = await record({ channel:'email',body:'Second staff' });
  assert.equal(secondStaff.entry.staff_name,'Lauren Example');
  await auth(viewer);
  const view = await preview();
  assert.equal(view.entries.length,7);
  assert.equal(view.can_send,false);
  assert.deepEqual(view.tasks,[]);
  assert.deepEqual(new Set(view.entries.map(e=>e.staff_name)),new Set(['Pastor Sample','Lauren Example']));
  await deny(record());
  await auth(sender,null);
  await q("update public.organization_staff_directory set display_name='Pastor Renamed' where organization_id=$1 and user_id=$2",[org,sender]);
  const event = uuid();
  const automated = await automatic(contact,'video',event);
  assert.equal(automated.entry.action,'workflow');
  assert.equal(automated.entry.is_workflow,true);
  assert.equal(automated.entry.staff_name,'Pastor Renamed');
  assert.equal((await automatic(contact,'video',event)).duplicate,true);
  const history = await preview();
  assert.equal(history.entries.length,8);
  assert.equal(history.entries.at(-1).staff_name,'Pastor Sample');
  assert.equal(history.entries[0].staff_name,'Pastor Renamed');
  assert(history.entries.every(e=>e.status==='simulated' && !e.delivered && e.simulated));
  assert(!JSON.stringify(history).includes('@example.test'));
  console.log('PASS named sender snapshots, read-only staff, trusted workflow and one shared timeline');

  for (const person of [teen,minor,unknown]) {
    await auth(sender);
    assert.deepEqual((await preview(person)).channels,['text','email']);
    assert.equal((await preview(person)).video_allowed,false);
    for (const channel of ['text','email']) await record({channel,person});
    await deny(record({person,channel:'video',body:url}));
    await deny(record({person,channel:'video',action:'trigger',workflow:'guest',body:url}));
    await auth(sender,null);
    await deny(automatic(person,'video'));
    assert.equal((await preview(person)).entries.length,2);
  }
  for (const person of [teen,minor,unknown]) {
    for (const body of ['https://youtu.be/clip','https://example.test/clip.MP4?test=1','<video src="clip">',
      'https://player.vimeo.com/123','https://media.example.test/clip','//clip.test',
      'www.example.test/watch','<embed type="video">','[Clip](https://example.test/watch)',
      'data:video/mp4,TEST','clip.webm','www。example。test']) {
      await deny(record({person,channel:'text',body}),'22023');
      await deny(record({person,channel:'email',subject:body}),'22023');
      await deny(record({person,channel:'email',action:'trigger',workflow:'test',body}),'22023');
      await deny(one("select private.contact_communication_workflow($1,$2,$3,'test-flow','text',$4) as value",
        [org,person,uuid(),body]),'22023');
    }
    await record({person,channel:'text',body:'Welcome! We meet Sunday at 10:30 AM.'});
    assert.equal((await preview(person)).entries.length,3);
  }
  await deny(record({person:contact,channel:'email',body:'https://youtu.be/clip'}),'22023');
  const linked = await record({person:contact,channel:'text',body:'Meet at https://example.test/directions'});
  assert.equal(linked.entry.media_hidden,false);
  console.log('PASS plain text retained, links, media and embeds blocked on all routes without video approval');
  await q('insert into private.member_intake_person_details(organization_id,person_id,age) values($1,$2,17)',[org,contact]);
  const corrected = await preview();
  const hidden = corrected.entries.filter(e=>e.media_hidden);
  assert.equal(hidden.length,3);
  assert(hidden.every(e=>e.subject===null && e.body===null && e.workflow_key===null));
  assert.equal(hidden.filter(e=>e.channel==='video').length,2);
  assert.equal(corrected.entries.find(e=>e.id===text.entry.id).body,'Synthetic message');
  assert(!JSON.stringify(corrected).includes('https://'));
  await deny(record({action:'resend',source:linked.entry.id,channel:'text',body:null}),'22023');
  await deny(record({action:'resend',source:video.entry.id,channel:'video',body:null}));
  await deny(record({action:'resend',taskId:task,channel:'video',body:url}));
  await deny(automatic(contact,'video'));
  await q('update private.member_intake_person_details set age=null,birth_date=current_date-1 where organization_id=$1 and person_id=$2',[org,contact]);
  assert.equal((await preview()).video_allowed,false);
  await q("insert into private.guest_flow_people(organization_id,person_id,email,phone,communications_consent) select organization_id,id,email,phone,false from public.organization_people where id=$1",[second]);
  assert.deepEqual((await preview(second)).channels,[]);
  await deny(automatic(second,'text'));
  await q('update private.guest_flow_people set communications_consent=true where person_id=$1',[second]);
  await q("update private.contact_channel_reviews set revoked_at=now() where person_id=$1 and channel='text'",[second]);
  await deny(record({ person:second }));
  await q("update public.organization_people set email='new@example.test' where id=$1",[second]);
  assert.deepEqual((await preview(second)).channels,[]);
  console.log('PASS 19-year-old, child flag, missing and conflicting age, stale recipient and withdrawn consent');

  await q("update private.contact_communication_log set occurred_at=now()-interval '31 days' where id=$1",[text.entry.id]);
  assert.equal((await preview()).entries.length,8);
  await deny(record({action:'resend',source:text.entry.id,body:null}),'22023');
  for (let n=0;n<40;n++) await record({body:'Synthetic message '+n});
  assert.equal((await preview()).entries.length,48);
  await q("update public.followup_tasks set status='completed' where id=$1",[task]);
  await deny(record({action:'resend',source:followup.entry.id,body:null}));
  assert.equal((await preview()).tasks.length,0);
  await auth(sender);
  await deny(preview(contact,other));
  await deny(record({tenant:other}));
  await deny(automatic(contact,'email'));
  await auth(null,'anon');
  await deny(preview());
  for (const role of ['anon','authenticated','service_role']) {
    await auth(sender,role);
    await deny(q('select * from private.contact_communication_log'));
    await deny(q('select * from private.contact_channel_reviews'));
  }
  await auth(sender,null);
  await q("update public.organization_staff_permissions set revoked_at=now() where user_id=$1 and permission='communications.send'",[sender]);
  await deny(record());
  await deny(automatic(contact,'text'));
  assert.deepEqual((await preview()).channels,[]);
  await q('update public.organization_staff_directory set active=false where user_id=$1',[sender]);
  await deny(preview());
  console.log('PASS 30-day boundary without a row limit, closed tasks, tenant separation and staff revocation');
  const verification = read('tools/backend-tests/fixtures/contact-communication-acceptance.sql');
  await auth(null,null);
  const userCount = await one('select count(*) as value from auth.users');
  await db.exec("begin; set local gp.communication_environment='offline';");
  await db.exec(verification);
  const proof = await one("select current_setting('gp.communication_proof')::jsonb as value");
  assert.deepEqual(proof.map(t=>t.target),['test-church','test-ministry']);
  assert(proof.every(t=>t.history_media_hidden_after_correction && t.resend_after_correction_blocked));
  assert.equal(await one('select count(*) as value from auth.users'),userCount);
  assert.equal(await one('select auth.uid() as value'),null);
  await db.exec('rollback');
  await db.exec("begin; set local gp.communication_environment='gp-acceptance'; set local gp.communication_target='rypmibgtfdynbxcrdtvc';");
  await q("insert into public.organizations(id,slug,name,kind) values($1,'jim-hockaday-ministries','Jim Hockaday Ministries','ministry')",[uuid()]);
  await db.exec(verification);
  const jimProof = await one("select current_setting('gp.communication_proof')::jsonb as value");
  assert.deepEqual(jimProof.map(t=>t.target),['test-church','jim-hockaday-ministries']);
  assert.equal(await one('select count(*) as value from auth.users'),userCount);
  await db.exec('rollback');
  console.log('PASS rollback-only checks with new nonlogin actors on TEST church, ministry and Jim fixture');
} catch (error) {
  console.error(error.message,error.where || '',error.stack?.split('\n').slice(-4).join('\n'));
  process.exitCode=1;
} finally {
  await db.close();
}
