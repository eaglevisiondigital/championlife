import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {nmiMigrationOrder} from './migration-order.mjs';

const db = new PGlite();
const root = new URL('../../', import.meta.url);
const q = (sql, args = []) => db.query(sql, args);
const row = async (sql, args = []) => (await q(sql, args)).rows[0];
const id = n => 'dba173ba-91f5-407c-9b56-' + String(n).padStart(12, '0');
async function as(role, actor = '') {
  await db.exec('reset role');
  await q("select set_config('request.jwt.claim.sub',$1,false)", [actor]);
  await db.exec('set role ' + role);
}

try {
  await db.exec(readFileSync(new URL('fixtures/supabase-test-bootstrap.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('supabase/bootstrap/automatic-rls.sql', root), 'utf8'));
  for (const migration of nmiMigrationOrder) {
    await db.exec(readFileSync(new URL('supabase/migrations/' + migration, root), 'utf8'));
  }

  const {id: organization} = await row("select id from public.organizations where slug='champion-life'");
  const invoke = async (action, payload = {}) => (await row(
    'select public.member_renewal($1,$2,$3) as result', [action, JSON.stringify(payload), 'n'.repeat(64)]
  )).result;
  const staff = async (action, payload = {}) => (await row(
    'select public.staff_member_renewal($1,$2,$3) as result', [organization, action, JSON.stringify(payload)]
  )).result;
  const approver = id(1);
  await q("insert into auth.users(id,email,email_confirmed_at) values ($1,'reviewer@example.test',now())", [approver]);
  await q("insert into public.organization_staff_directory(organization_id,user_id,display_name) values($1,$2,'Renewal reviewer')",
    [organization, approver]);
  await q(`insert into public.organization_staff_permissions(organization_id,user_id,permission)
    select $1,$2,permission from unnest($3::text[]) permission`, [organization, approver,
    ['people.read', 'people.create', 'people.update', 'people.export', 'households.read', 'households.manage',
      'followup.read', 'followup.manage', 'tags.read', 'tags.manage']]);
  const dateAtAge = age => new Date(Date.UTC(new Date().getUTCFullYear() - age, 0, 2)).toISOString().slice(0, 10);
  const mother = id(2);
  const younger = id(3);
  await as('authenticated', approver);
  await db.exec('reset role');
  await q(`insert into public.organization_people(id,organization_id,first_name,last_name,email,phone)
    values($1,$3,'Jordan','Example','jordan@example.test','555-555-0140'),
      ($2,$3,'Sam','Renewal',null,null)`, [mother, younger, organization]);
  await db.exec('reset role');
  await q(`insert into private.member_intake_person_details(organization_id,person_id,membership_status,birth_date)
    values($1,$2,'member',$4),($1,$3,null,$5)`, [organization, mother, younger, dateAtAge(38), dateAtAge(10)]);

  await as('anon');
  await assert.rejects(invoke('catalog'), {code: '42501'});
  await as('service_role');
  const catalog = await invoke('catalog');
  const dreamTeam = catalog.options.find(tag => tag.name === 'Dream Team');
  assert(dreamTeam);
  assert(catalog.options.every(tag => !/access|family|renewed/i.test(tag.name)));
  const lookupToken = 'a'.repeat(64);
  const confirmToken = 'b'.repeat(64);
  const find = await invoke('find', {identifier: '5555550140', delivery_token: lookupToken});
  assert.deepEqual(find.delivery, {kind: 'lookup', email: 'jordan@example.test', token: lookupToken});
  const context = await invoke('prefill', {token: lookupToken});
  assert.equal(context.primary.first_name, 'Jordan');
  assert.equal(context.primary.birth_date, dateAtAge(38));

  const payload = {
    request_id: id(4), lookup_token: lookupToken, delivery_token: confirmToken,
    primary: {first_name:'Jordan', last_name:'Renewal', email:'updated@example.test',
      phone:'555-555-0140', birth_date:dateAtAge(38), middle_name:'M', gender:'female',
      home_address:'11 Family Avenue', contact_preference:'email', membership_status:'member',
      membership_date:'2023-03-04', newsletter_preference:true, emergency_name:'Test Adult'},
    spouse: {first_name:'Taylor', last_name:'Renewal', email:'taylor@example.test', birth_date:dateAtAge(39)},
    household: {marital_status:'married', anniversary:'2013-08-09'},
    children: [
      {first_name:'Sam', last_name:'Renewal', birth_date:dateAtAge(10), grade:'4',
        school:'Test Academy', medical_notes:'synthetic notes', allergies:'synthetic allergies', photo_permission:false},
      {first_name:'Casey', last_name:'Renewal', birth_date:dateAtAge(16), grade:'10',
        email:'casey@example.test', account_requested:true, account_disclosure_accepted:true}
    ],
    prayer_request: 'Synthetic prayer for routing', serve_tags:[dreamTeam.id], interest_tags:[dreamTeam.id]
  };
  const submit = await invoke('submit', payload);
  assert.deepEqual(submit.delivery, {kind:'confirm', email:'jordan@example.test', token:confirmToken});
  assert.deepEqual(await invoke('submit', payload), submit);
  assert.deepEqual(await invoke('prefill', {token:lookupToken}), {accepted:false});
  assert.equal((await invoke('submit', {...payload, prayer_request:'different'})).reason, 'conflict');

  await as('authenticated', approver);
  const beforeReport = await staff('report_export');
  assert(beforeReport.people.some(person => person.id === mother));
  const awaiting = (await staff('queue')).submissions[0];
  assert.equal(awaiting.status, 'awaiting_confirmation');
  assert.deepEqual(awaiting.changes, []);
  await assert.rejects(staff('approve', {id:id(4), revision:'fake'}), {code:'42501'});
  await db.exec('reset role');
  assert.equal((await row('select last_name from public.organization_people where id=$1', [mother])).last_name, 'Example');
  assert.equal((await row('select count(*)::int n from public.organization_people where organization_id=$1', [organization])).n, 2);

  await as('service_role');
  assert.deepEqual(await invoke('confirm', {token:'c'.repeat(64)}), {accepted:false});
  assert.deepEqual(await invoke('confirm', {token:confirmToken}), {accepted:true});
  await as('authenticated', approver);
  const review = (await staff('queue')).submissions[0];
  assert.equal(review.status, 'review');
  assert.equal(review.review_blocker, null);
  assert.deepEqual(review.changes.map(change => change.person_id), [mother, null, younger, null]);
  assert(review.changes[0].fields.some(field => field.field === 'last_name' && field.flag && field.old === 'Example'));
  assert(!JSON.stringify(review).includes('synthetic notes'));
  await assert.rejects(staff('approve', {id:id(4), revision:'fake'}), {code:'40001'});
  const approved = await staff('approve', {id:id(4), revision:review.revision});
  assert(approved.household_id);
  assert.deepEqual(await staff('approve', {id:id(4), revision:review.revision}), approved);
  assert.deepEqual((await staff('report')).people, []);
  assert.equal((await staff('queue')).submissions[0].invite_pending, true);

  await db.exec('reset role');
  assert.equal((await row('select count(*)::int n from public.organization_people where organization_id=$1', [organization])).n, 4);
  assert.equal((await row('select count(*)::int n from public.household_members where household_id=$1 and active', [approved.household_id])).n, 4);
  assert.equal((await row('select count(*)::int n from public.household_members where household_id=$1 and is_family_manager', [approved.household_id])).n, 2);
  assert.equal((await row("select count(*)::int n from private.member_intake_person_details where organization_id=$1 and anniversary='2013-08-09'", [organization])).n, 2);
  assert.equal((await row('select medical_notes from private.member_intake_person_details where person_id=$1', [younger])).medical_notes, 'synthetic notes');
  assert.equal((await row('select count(*)::int n from public.organization_person_tags where person_id=$1 and tag_id=$2 and active', [mother, dreamTeam.id])).n, 1);
  assert.equal((await row('select count(*)::int n from public.followup_tasks where person_id=$1', [mother])).n, 1);
  assert.equal((await row('select count(*)::int n from private.guest_flow_prayers where id=$1', [id(4)])).n, 1);
  assert.equal((await row('select count(*)::int n from private.member_renewal_mail where submission_id=$1', [id(4)])).n, 3);

  await as('service_role');
  const mail = (await row('select public.member_renewal_claim_mail(null,$1) result', [id(4)])).result;
  assert(mail.lease && mail.email);
  assert.equal((await row('select public.member_renewal_finish_mail($1,$2,true) result',[mail.id,id(42)])).result,false);
  assert.equal((await row('select public.member_renewal_finish_mail($1,$2,true) result',[mail.id,mail.lease])).result,true);
  console.log('PASS verified household renewal matches two People, adds two, scopes medical, applies shared profiles and tags, and queues account invitations');

  const correctionLookup = 'd'.repeat(64);
  const correctionToken = 'e'.repeat(64);
  assert.equal((await invoke('find', {identifier:'updated@example.test', delivery_token:correctionLookup})).delivery.email,
    'updated@example.test');
  assert.deepEqual(await invoke('find', {identifier:'taylor@example.test', delivery_token:correctionLookup}), {accepted:true});
  const updated = await invoke('prefill', {token:correctionLookup});
  assert.equal(updated.household.anniversary, '2013-08-09');
  assert.equal(updated.spouse.first_name, 'Taylor');
  assert.equal(updated.children.length, 2);
  assert(!JSON.stringify(updated).includes('synthetic notes'));

  await invoke('submit', {request_id:id(5), lookup_token:correctionLookup, delivery_token:correctionToken,
    primary:updated.primary, spouse:null, household:{marital_status:'not_married', anniversary:null},
    serve_tags:updated.serve_tags, interest_tags:[]});
  assert.deepEqual(await invoke('confirm', {token:correctionToken}), {accepted:true});
  await as('authenticated', approver);
  const correction = (await staff('queue')).submissions.find(submission => submission.id === id(5));
  assert.equal(correction.review_blocker,null);
  const former = correction.changes.find(change => change.role === 'former_spouse');
  assert(former.fields.some(field => field.field === 'anniversary' && field.old === '2013-08-09' && field.new === null));
  await staff('approve', {id:id(5), revision:correction.revision});
  await db.exec('reset role');
  assert.equal((await row('select count(*)::int n from private.member_intake_spouses where household_id=$1',[approved.household_id])).n,0);
  assert.equal((await row('select count(*)::int n from public.household_members where household_id=$1 and is_family_manager',[approved.household_id])).n,2);
  assert.equal((await row("select count(*)::int n from private.member_intake_person_details where organization_id=$1 and marital_status='not_married' and anniversary is null",[organization])).n,2);
  console.log('PASS reviewed marital correction clears both anniversaries and preserves both parents in the Family Hub');
} catch (error) {
  console.error(error.stack, error.code, error.where, error.detail, error.internalQuery);
  throw new Error('Member renewal SQL acceptance failed');
} finally {
  await db.close();
}
