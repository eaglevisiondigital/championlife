import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { f, fixtureSQL, id } from './giving-fixture.mjs';

const db = new PGlite();
const migrations = new URL('../../supabase/migrations/', import.meta.url);
const read = file => readFileSync(new URL(file, import.meta.url), 'utf8');
const query = (sql, values = []) => db.query(sql, values);
const portalPerson = id(110);
const session = id(111);
const leg = id(112);
const happened = '2026-12-03T20:00:00Z';

async function role(name, user = null) {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub',$1,false)", [user || '']);
  if (name !== 'postgres') await db.exec('set role ' + name);
}

async function list(org = f.org, before = null, count = 50) {
  return (await query('select public.staff_youth_giving($1,$2,$3,$4) as result',
    [org, before?.gift_at ?? null, before?.id ?? null, count])).rows[0].result;
}

async function access(org = f.org) {
  return (await query('select public.staff_youth_giving_access($1) as granted', [org])).rows[0].granted;
}

const denied = promise => assert.rejects(promise, { code: '42501' });

try {
  await db.exec(read('fixtures/supabase-test-bootstrap.sql'));
  await db.exec('alter table auth.users add column deleted_at timestamptz, add column banned_until timestamptz');
  await db.exec(read('../../supabase/bootstrap/automatic-rls.sql'));
  for (const file of readdirSync(migrations).filter(file => file.endsWith('.sql') && file < '20261204').sort()) {
    await db.exec(readFileSync(new URL(file, migrations), 'utf8'));
  }
  await db.exec(fixtureSQL.replace("'Local Missions','local-missions'", "'Youth','youth'"));
  await db.exec(read('../../supabase/release/youth-giving-view-forward-candidate.sql'));

  await query('insert into private.people(id) values ($1)', [portalPerson]);
  await db.exec('alter table organization_people disable trigger user');
  await query(`insert into organization_people(id,human_id,organization_id,user_id,first_name,last_name)
    values ($1,$1,$2,$3,'Synthetic','Youth Leader')`, [portalPerson, f.org, f.ordinary]);
  await db.exec('alter table organization_people enable trigger user');
  await query(`insert into portal_account_links(organization_id,person_id,user_id,verification_note)
    values ($1,$2,$3,'Synthetic fixture verification')`, [f.org, portalPerson, f.ordinary]);
  await query(`insert into private.youth_giving_view_grants(organization_id,user_id,person_id,fund_id,approval_reference)
    values ($1,$2,$3,$4,'Synthetic approved Youth scope'),($1,$2,$3,$5,'Synthetic mistaken non-Youth scope')`,
    [f.org, f.ordinary, portalPerson, f.youthFund, f.mainFund]);

  await role('authenticated', f.ordinary);
  assert.equal(await access(), false);
  await denied(list());
  await role('postgres');
  await query('update organization_staff_directory set person_id=$1 where organization_id=$2 and user_id=$3',
    [portalPerson, f.org, f.ordinary]);
  const readback = await query('select private.youth_giving_scope($1,$2) as fund', [f.org, f.ordinary]);
  assert.equal(readback.rows[0].fund, f.youthFund);

  // Two contributions share both the same payment session and the same leg.
  await query(`insert into giving_sessions(id,organization_id,person_id,currency,intended_minor,source,request_key)
    values ($1,$2,$3,'USD',1100,'web',$1)`, [session, f.org, f.person]);
  await query(`insert into giving_transaction_legs(id,organization_id,session_id,amount_minor,route_snapshot,route_key,currency)
    values ($1,$2,$3,1100,'{}','synthetic-shared-route','USD')`, [leg, f.org, session]);
  const youthGift = id(120);
  const youthRefund = id(121);
  await query(`insert into giving_ledger(id,organization_id,person_id,fund_id,session_id,leg_id,kind,
      amount_minor,currency,gift_at,source,payment_method,tax_eligible,anonymous_public)
    values ($1,$2,$3,$4,$5,$6,'gift',100,'USD',$7,'web','card',true,false),
           ($8,$2,$3,$9,$5,$6,'gift',1000,'USD',$7,'web','card',true,false),
           ($10,$2,$3,$4,$5,$6,'refund',-25,'USD',$7,'web','card',true,true)`,
    [youthGift, f.org, f.person, f.youthFund, session, leg, happened, id(122), f.mainFund, youthRefund]);

  await role('authenticated', f.ordinary);
  assert.equal(await access(), true);
  assert.equal(await access(f.other), false);
  const first = await list(f.org, null, 1);
  assert.deepEqual(first.transactions.map(row => [row.id, row.amount_minor, row.donor_name]), [[youthRefund, '-25', null]]);
  assert.equal(first.has_more, true);
  const next = await list(f.org, first.transactions[0], 1);
  assert.deepEqual(next.transactions.map(row => [row.id, row.amount_minor, row.donor_name]),
    [[youthGift, '100', 'Synthetic Donor']]);
  assert.equal(next.has_more, false);
  assert.deepEqual(Object.keys(next.transactions[0]).sort(),
    ['amount_minor', 'currency', 'donor_name', 'gift_at', 'id', 'kind']);
  await assert.rejects(list(f.org, { gift_at: happened }), { code: '22023' });
  await denied(list(f.other));
  await denied(query('select private.youth_giving_scope($1,$2)', [f.org, f.admin]));
  await denied(query('select * from private.youth_giving_view_grants'));
  await denied(query('select * from giving_ledger'));
  await denied(query("select giving_workspace('gift_list',$1,'{}')", [f.org]));

  await role('authenticated', f.reader);
  assert.equal(await access(), false);
  await denied(list());
  await role('anon');
  await denied(access());
  await denied(list());

  await role('postgres');
  await query('update portal_account_links set active=false where organization_id=$1 and user_id=$2', [f.org, f.ordinary]);
  await role('authenticated', f.ordinary);
  await denied(list());
  await role('postgres');
  await query('update portal_account_links set active=true where organization_id=$1 and user_id=$2', [f.org, f.ordinary]);
  await query('update auth.users set email_confirmed_at=null where id=$1', [f.ordinary]);
  await role('authenticated', f.ordinary);
  await denied(list());
  await role('postgres');
  await query('update auth.users set email_confirmed_at=now() where id=$1', [f.ordinary]);
  await query("update auth.users set banned_until=now()+interval '1 hour' where id=$1", [f.ordinary]);
  await role('authenticated', f.ordinary);
  assert.equal(await access(), false);
  await denied(list());
  await role('postgres');
  await query("update auth.users set banned_until=now()-interval '1 hour' where id=$1", [f.ordinary]);
  await role('authenticated', f.ordinary);
  assert.equal(await access(), true);
  await role('postgres');
  await query('update auth.users set deleted_at=now() where id=$1', [f.ordinary]);
  await role('authenticated', f.ordinary);
  assert.equal(await access(), false);
  await denied(list());
  await role('postgres');
  await query('update auth.users set deleted_at=null where id=$1', [f.ordinary]);
  await query('update private.youth_giving_view_grants set revoked_at=now() where fund_id=$1', [f.youthFund]);
  await role('authenticated', f.ordinary);
  assert.equal(await access(), false);
  await denied(list());
  console.log('Youth giving scope, identity chain, split-payment isolation, pagination, and revocation passed.');
} finally {
  await db.close();
}
