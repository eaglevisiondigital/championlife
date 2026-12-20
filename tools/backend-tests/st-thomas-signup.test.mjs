import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync, readdirSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';

const db = new PGlite();
const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const source = 'st-thomas-2027';
const partner = 'Outreach Partner';
const member = 'Champion Life Church Member';
const signup = (type, ack) => db.query(`insert into public.outreach_registrations
  (source, first_name, last_name, phone, email, signup_type, deposit_acknowledged)
  values ($1, 'Synthetic', 'Guest', '+12025550189', 'synthetic@example.test', $2, $3)`, [source, type, ack]);
const roster = id => db.query('select public.outreach_mission_signups($1) as signups', [id]);

try {
  await db.exec(read('./fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('../../supabase/bootstrap/automatic-rls.sql'));
  const migrations = readdirSync(new URL('../../supabase/migrations/', import.meta.url))
    .filter(file => file.endsWith('.sql') && (file.slice(0, 14) <= '20261018121900' || file.endsWith('_st_thomas_mission_signup.sql')))
    .sort();
  for (const file of migrations) await db.exec(read('../../supabase/migrations/' + file));

  const { rows: [campaign] } = await db.query('select id, code from public.outreach_campaigns where public_slug=$1', [source]);
  assert.equal(campaign.code, 'st_thomas_2027');
  await db.exec('set role anon');
  await signup(partner, true);
  await signup(member, true);
  for (const [type, ack] of [[partner, null], [member, false], ['Invalid', true], [null, true]]) {
    await assert.rejects(signup(type, ack), { code: '23514' });
  }
  await assert.rejects(roster(campaign.id), { code: '42501' });
  await assert.rejects(db.query('select * from public.outreach_registrations'), { code: '42501' });
  await db.exec('reset role');
  const staff = randomUUID();
  await db.query("insert into auth.users(id,email,email_confirmed_at) values ($1,'staff@example.test',now())", [staff]);
  await db.query("select set_config('request.jwt.claim.sub', $1, false)", [staff]);
  await db.exec('set role authenticated');
  await assert.rejects(roster(campaign.id), { code: '42501' });
  await db.exec('reset role');
  await db.query(`insert into public.outreach_campaign_assignments
    (campaign_id,user_id,role_key,capabilities,reason)
    values ($1,$2,'internal_team',array['view','registration.view'],'Synthetic campaign staff access')`, [campaign.id, staff]);
  await db.exec('set role authenticated');
  await assert.rejects(roster(randomUUID()), { code: '42501' });
  const { rows: [{ signups }] } = await roster(campaign.id);
  assert.deepEqual(signups.map(row => row.signup_type).sort(), [member, partner]);
  for (const row of signups) {
    assert.equal(row.name, 'Synthetic Guest');
    assert.equal(row.deposit_acknowledged, true);
    assert.equal(row.email, 'synthetic@example.test');
    assert.equal(row.phone, '+12025550189');
  }
  console.log('St Thomas passed anonymous signup, acknowledgment, type validation and staff access checks.');
} finally {
  await db.close();
}
