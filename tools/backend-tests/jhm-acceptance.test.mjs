import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
const withCommunications = process.argv.includes('--communications');

// Local fixtures only. Never copy synthetic Auth statements to a hosted project.
const db = new PGlite();
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const sql = read('supabase/release/jhm-acceptance-tenant.sql');
const query = (statement, params = []) => db.query(statement, params);
const value = async (...args) => Object.values((await query(...args)).rows[0])[0];
const identity = async (user = '', staff = false) => {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub', $1, false)", [user]);
  if (staff) await db.exec('set role authenticated');
};
const setup = randomUUID(), staff = randomUUID(), member = randomUUID();
const home = () => value('select public.jhm_partner_home()');
const context = () => value('select public.partner_platform_context()');
const summary = org => value(`select jsonb_build_object(
  'departments', (select count(*) from public.organization_departments where organization_id=$1),
  'tags', (select count(*) from public.organization_tags where organization_id=$1),
  'rules', (select count(*) from public.portal_tag_rules where organization_id=$1 and enabled),
  'invites', (select count(*) from private.tenant_owner_invites where organization_id=$1),
  'staff', (select count(*) from public.organization_staff_directory where organization_id=$1),
  'permissions', (select count(*) from public.organization_staff_permissions where organization_id=$1),
  'people', (select count(*) from public.organization_people where organization_id=$1),
  'funds', (select count(*) from public.giving_funds where organization_id=$1),
  'routes', (select count(*) from public.giving_form_routes where organization_id=$1 and status='draft'),
  'gateways', (select count(*) from public.giving_gateway_accounts where organization_id=$1),
  'sessions', (select count(*) from public.giving_sessions where organization_id=$1),
  'events', (select count(*) from public.giving_configuration_events where organization_id=$1)
)`, [org]);

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  const migrations = readdirSync(new URL('../../supabase/migrations/', import.meta.url)).filter(f => f.endsWith('.sql')).sort();
  for (const file of migrations) await db.exec(read('supabase/migrations/' + file));
  if (withCommunications) {
    await db.exec("set gp.communication_environment='offline'");
    await db.exec(read('supabase/release/contact-communication-forward-candidate.sql'));
  }
  const originalCount = await value('select count(*)::int from public.organizations');
  await assert.rejects(db.exec(sql), /isolated GP acceptance project/);
  await db.exec("set gp.jhm_acceptance_target = 'offline'");
  await assert.rejects(db.exec(sql), /verified synthetic/);
  for (const id of [setup, staff, member]) {
    await query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())', [id, id + '@example.invalid']);
  }
  await identity(setup);
  await db.exec(sql);
  const org = await value("select id from public.organizations where slug='jim-hockaday-ministries' and name='Jim Hockaday Ministries' and kind='ministry'");
  assert.ok(org);
  await db.exec(sql);
  assert.equal(await value('select count(*)::int from public.organizations'), originalCount + 1);
  await db.exec('begin');
  const proof = await db.exec(read('tools/backend-tests/fixtures/jhm-acceptance.sql'));
  assert.equal(proof.at(-1).rows[0].jhm_acceptance_proof.fixtures_discarded, true);
  await db.exec('rollback');
  assert.deepEqual(await summary(org), {departments:1, tags:1, rules:1, invites:0, staff:0, permissions:0,
    people:0, funds:1, routes:1, gateways:0, sessions:0, events:2});
  console.log('PASS idempotent acceptance install without invitations, standing access, contacts or transactions');
  const area = await value("select id from public.portal_areas where organization_id=$1 and area_key='partner_platform'", [org]);
  const tag = await value("select id from public.organization_tags where organization_id=$1 and name='Partner'", [org]);
  await query("insert into public.organization_staff_directory(organization_id,user_id,display_name) values ($1,$2,'Sample Administrator')", [org, staff]);
  await query(`insert into public.organization_staff_permissions(organization_id,user_id,permission)
    select $1, $2, unnest(array['people.read','people.create','people.update','communications.send','tags.read','tags.manage','portal.manage','staff.manage'])`, [org,staff]);
  await identity(staff, true);
  assert.equal(await home(), null);
  const people = (action, args = {}) => value('select public.people_workspace($1, $2, $3)', [org, action, args]);
  const contact = {first_name:'Test',last_name:'Partner',email:'contact@example.invalid',phone:''};
  const save = (fields, personId = null, timestamp = null) =>
    value('select public.jhm_save_contact($1,$2,$3,$4)', [org,fields,personId,timestamp]);
  const id = await save(contact);
  await assert.rejects(save({...contact, email:'CONTACT@example.invalid'}), {code:'23505'});
  assert.equal((await people('list', {search:'contact@example.invalid'}))[0].id, id);
  const {person, can_edit} = await people('detail', {person_id:id});
  assert.equal(person.organization_id, org);
  assert.equal(can_edit, true);
  assert.equal(await save({...contact,first_name:'Updated'},id,person.updated_at), id);
  await assert.rejects(save(contact, id, person.updated_at), {code:'40001'});
  assert.equal((await people('detail',{person_id:id})).person.first_name, 'Updated');
  const resource = await value(`insert into public.portal_resources(organization_id,area_id,title,body)
    values ($1,$2,'Published fixture','Private text') returning id`, [org,area]);
  await query("update public.portal_resources set status='published' where id=$1", [resource]);
  await query(`insert into public.portal_resources(organization_id,area_id,title,body)
    values ($1,$2,'Draft fixture','Do not display')`, [org,area]);
  await identity();
  await query(`insert into public.portal_account_links(organization_id,person_id,user_id,verification_note)
    values ($1,$2,$3,'Reviewed test fixture')`, [org,id,member]);
  if (withCommunications) {
    await query(`insert into private.contact_channel_reviews
      (organization_id,person_id,channel,destination,consent_at,evidence_ref)
      values ($1,$2,'email',$3,now(),'Local synthetic contact')`, [org,id,contact.email]);
    await identity(staff,true);
    const result = await value(`select public.contact_communication_record(
      $1,$2,$3,'manual','email','Synthetic message')`, [org,id,randomUUID()]);
    assert.equal(result.simulated, true);
    assert.equal(result.delivered, false);
    const history = await value('select public.contact_communication_history($1,$2)', [org,id]);
    assert.equal(history.entries[0].body,'Synthetic message');
    assert.equal(history.entries[0].status,'simulated');
    console.log('PASS contact history and simulated email on the same updated Person');
  }
  await identity(member,true);
  await assert.rejects(save(contact), {code:'42501'});
  assert.deepEqual(await context(), []);
  assert.equal(await home(), null);
  await identity(staff,true);
  await query('insert into public.organization_person_tags(organization_id,person_id,tag_id) values($1,$2,$3)', [org,id,tag]);
  await identity(member,true);
  assert.equal((await context())[0].id, org);
  assert.equal((await context())[0].giving, null);
  assert.deepEqual(await home(), {
    organization_id:org,
    resources:[{title:'Published fixture',summary:'',body:'Private text'}],
    giving:{label:'Partner Giving',currency:'USD',frequencies:['monthly','once'],payments_enabled:false}
  });
  assert.deepEqual(await value('select public.partner_course_catalog($1)',[org]), []);
  assert.deepEqual((await value('select public.staff_workspace_context()')).organizations, []);
  console.log('PASS scoped CRM, reviewed link plus Partner tag, published resources only, non-payable monthly-first giving');
  await identity(staff,true);
  await query('update public.organization_person_tags set active=false where organization_id=$1 and person_id=$2', [org,id]);
  await identity(member,true);
  assert.equal(await home(), null);
  assert.deepEqual(await context(), []);
  await identity(setup);
  await query('update public.portal_tag_rules set enabled=false where organization_id=$1', [org]);
  await assert.rejects(db.exec(sql), /Tenant state differs/);
  assert.equal(await value('select enabled from public.portal_tag_rules where organization_id=$1',[org]),false);
  assert.equal((await summary(org)).sessions,0);
  console.log('PASS revocation and changed settings preserved on re-run, no payment activity');
} finally { await db.close(); }
