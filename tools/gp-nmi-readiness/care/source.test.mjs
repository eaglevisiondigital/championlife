// In-memory PostgreSQL only. Exercise the real TEST auth and enrollment SQL
// without opening a window, recording a payment or synthesizing a settlement.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import test from 'node:test';
import {nmiOrder} from '../../backend-tests/migration-order.mjs';
import {authorize,enrollment,org,signedIn} from './source.mjs';

const {PGlite}=createRequire(new URL('../../backend-tests/package.json',import.meta.url))('@electric-sql/pglite');
const read=file=>readFileSync(new URL(file,import.meta.url),'utf8');
const admin=randomUUID(), viewer=randomUUID(), donor=randomUUID(), person=randomUUID();

async function setup(db){
  for(const file of ['../../backend-tests/fixtures/supabase-test-bootstrap.sql',
    '../../../supabase/bootstrap/automatic-rls.sql',...nmiOrder.map(name=>'../../../supabase/migrations/'+name)])
    await db.exec(read(file));
  // The held predecessor is the same fixture used by monthly.test.mjs.
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at)
    values(gen_random_uuid(),'gp-item2-audit@example.invalid',now()),
      ('${admin}','care-manager@example.invalid',now()),('${viewer}','care-viewer@example.invalid',now()),
      ('${donor}','care-donor@example.invalid',now());
    insert into public.organizations(id,slug,name,kind)
    values('4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2-acceptance','SYNTHETIC ancestry','church');
    insert into private.nmi_giving_forms(id,organization_id,slug,label)
    values('4e248565-53a4-4d16-a63a-bbbb88369102','4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2','SYNTHETIC ancestry');
  `);
  for(const file of ['stage-test.sql','late-webhook.sql','test-bindings.sql','shared-test.sql',
    'test-currencies.sql','monthly.sql','orders.sql']) await db.exec(read('../'+file));
  // The full migration depends on historical acceptance data absent here.
  // Use its exact line terms DDL and indexes, not a substitute table or an
  // execution of the gated migration. Enrollment reads only the line terms.
  const lines=read('../line-frequency.sql');
  const start=lines.indexOf('create table private.gp_test_line_terms(');
  const end=lines.indexOf('create function private.gp_test_line_date(');
  assert(start>=0 && end>start);
  await db.exec(lines.slice(start,end));
  await db.exec(`
    insert into public.organization_staff_directory(organization_id,user_id,display_name)
      values('${org}','${admin}','Synthetic manager'),('${org}','${viewer}','Synthetic viewer');
    insert into public.organization_staff_permissions(organization_id,user_id,permission)
      values('${org}','${admin}','payments.recurring.manage'),('${org}','${viewer}','payments.view');
    insert into public.organization_staff_permissions(organization_id,user_id,permission)
      values('${org}','${admin}','people.read'),('${org}','${admin}','people.create');
    select set_config('request.jwt.claim.sub','${admin}',true);
    insert into private.people(id) values('${person}');
    insert into public.organization_people(organization_id,id,human_id,user_id,first_name,last_name)
      values('${org}','${person}','${person}','${donor}','Synthetic','Donor');
  `);
}

test('TEST recurring ownership, staff permission and held enrollment against repository migrations',async t=>{
  const db=new PGlite();
  t.after(async()=>db.close());
  await setup(db);
  await t.test('staff permission required, including immediate revocation',async()=>{
    assert.equal(await authorize(db,admin,true),'staff');
    assert.equal(await authorize(db,viewer,true),null);
    assert.equal(await authorize(db,donor,true),null);
    assert.equal(await authorize(db,admin,false),null);
    await db.query('update public.organization_staff_permissions set revoked_at=now() where user_id=$1',[admin]);
    assert.equal(await authorize(db,admin,true),null);
  });
  await t.test('donor requires active reviewed financial ownership and a verified account',async()=>{
    assert.equal(await authorize(db,donor,false),null);
    await db.query(`insert into private.giving_donor_account_links
      (organization_id,person_id,user_id,active,verification_reference)
      values($1,$2,$3,false,'synthetic-review')`,[org,person,donor]);
    assert.equal(await authorize(db,donor,false),null);
    await db.query('update private.giving_donor_account_links set active=true where user_id=$1',[donor]);
    assert.equal(await authorize(db,donor,false),person);
    assert.equal(await authorize(db,viewer,false),null);
    await db.query('update auth.users set email_confirmed_at=null where id=$1',[donor]);
    assert.equal(await authorize(db,donor,false),null);
  });
  await t.test('held layout rejects an unknown schedule and has zero payment attempts',async()=>{
    await assert.rejects(enrollment(db,randomUUID()),/^Error: Unverified recurring instruction$/);
    const {rows}=await db.query(`select (select count(*)::int from private.nmi_giving_attempts) attempts,
      (select count(*)::int from public.giving_ledger) postings,
      (select count(*)::int from private.nmi_giving_forms where organization_id=$1 and enabled) active_forms`,[org]);
    assert.deepEqual(rows,[{attempts:0,postings:0,active_forms:0}]);
  });
});

test('server checks a verified identity on each request',async()=>{
  let requests=0;
  const resolve=signedIn({getUser:async()=>++requests===1?
    {data:{user:{id:donor,email_confirmed_at:'2026-12-26T12:00:00Z'}}}:{data:null,error:true}});
  assert.equal(await resolve('synthetic'),donor);
  await assert.rejects(resolve('synthetic'),/Sign in required/);
  assert.equal(requests,2);
});
