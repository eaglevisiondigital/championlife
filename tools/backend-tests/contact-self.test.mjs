import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { PGlite } from '@electric-sql/pglite';
import { nmiMigrationOrder } from './migration-order.mjs';

const db = new PGlite();
const read = path => readFileSync(new URL('../../' + path, import.meta.url), 'utf8');
const query = (sql, args) => db.query(sql, args);
const value = async (sql, args) => (await query(sql, args)).rows[0]?.value;
const mine = (slug = 'champion-life') => value('select public.my_contact_record($1) as value', [slug]);
const save = (changes, version, slug = 'champion-life') =>
  value('select public.my_contact_save($1,$2::jsonb,$3) as value', [slug, changes, version]);
const deny = fn => assert.rejects(fn, { code: '42501' });

async function as(user = '', role = 'postgres') {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  if (role !== 'postgres') await db.exec('set role ' + role);
}

async function account(name) {
  const id = randomUUID();
  await query('insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())', [id, name + '@example.test']);
  return id;
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const file of nmiMigrationOrder) await db.exec(read('supabase/migrations/' + file));
  const org = await value("select id as value from public.organizations where slug='champion-life'");
  const reviewer = await account('reviewer');
  const member = await account('member');
  const direct = await account('direct');
  const guest = await account('guest');
  const partner = await account('partner');
  const unlinked = await account('unlinked');

  await query("insert into public.organization_staff_directory(organization_id,user_id,display_name) values($1,$2,'Reviewer')",
    [org, reviewer]);
  await query(`insert into public.organization_staff_permissions(organization_id,user_id,permission)
    select $1,$2,unnest(array['people.read','people.create','people.update'])`, [org, reviewer]);
  const link = (person, actor) => query(`insert into public.portal_account_links
    (organization_id,person_id,user_id,verification_note) values($1,$2,$3,'Verified test account')`, [org, person, actor]);
  const person = (user, name, email) => value(`insert into public.organization_people
    (organization_id,user_id,first_name,last_name,email) values($1,$2,$3,'Fixture',$4) returning id as value`,
  [org, user, name, email]);

  await as(reviewer);
  const memberId = await person(member, 'Member', 'member@example.test');
  const partnerId = await person(null, 'Partner', 'unlinked@example.test');
  const directId = await person(direct, 'Direct', 'other.contact@example.test');
  await as();
  const guestId = (await value('select public.record_guest_intake($1::jsonb) as value', [{
    requestId: randomUUID(), firstName: 'Guest', lastName: 'Fixture', visitNumber: 1,
    phone: '850-555-0127', interests: [], wantsPrayer: false
  }])).personId;
  await link(memberId, member);
  await link(partnerId, partner);
  await link(guestId, guest);
  const count = () => value('select count(*)::int as value from public.organization_people where organization_id=$1', [org]);
  const before = await count();

  for (const role of ['anon', 'service_role']) {
    await as(member, role);
    await deny(() => mine());
    await deny(() => save({ phone: '8505550100' }, 'v0'));
  }
  await as(unlinked, 'authenticated');
  await deny(() => mine()); // Even though this account email matches the partner contact.
  await as(direct, 'authenticated');
  const own = await mine();
  assert.equal(own.id, directId);
  assert.equal((await save({ city: 'Miami' }, own.version)).city, 'Miami');
  await as(member, 'authenticated');
  await deny(() => mine('sowgo'));
  await deny(() => save({ first_name: 'Other' }, 'v0', 'sowgo'));
  await deny(() => query('select private.contact_record($1,$2,true)', [org, guestId]));
  const current = await mine();
  assert.equal(current.id, memberId);
  for (const key of ['tag_ids', 'tags', 'notes', 'person_id', 'user_id', 'workflow', 'organization_id']) {
    assert.ok(!Object.hasOwn(current, key));
    await assert.rejects(() => save({ [key]: guestId }, current.version), { code: '22023' });
  }
  const changes = { first_name: 'Alex', last_name: 'Sample', email: 'new-address@example.test', phone: '850-555-0144',
    street: '24 Sample Street', city: 'Destin', state: 'FL', zip: '32541', birthday: '1990-05-04' };
  const saved = await save(changes, current.version);
  for (const [key, field] of Object.entries(changes)) assert.equal(saved[key], field, key);
  assert.equal(saved.id, memberId);
  assert.deepEqual(await mine(), saved);
  await assert.rejects(() => save({ phone: '' }, current.version), { code: '40001' });
  await assert.rejects(() => save({ email: 'invalid' }, saved.version), { code: '22023' });

  await query("select public.member_household_intake($1,'self_save',$2::jsonb)",
    [org, { primary: { ...changes, email: 'member@example.test' } }]);
  assert.equal((await mine()).email, changes.email, 'household updates keep the chosen contact email');

  await as(partner, 'authenticated');
  const reviewed = await mine();
  assert.equal(reviewed.id, partnerId);
  assert.equal((await save({ city: 'Seattle' }, reviewed.version)).city, 'Seattle');
  await as(guest, 'authenticated');
  const guestBefore = await mine();
  const address = 'guest-contact@example.test';
  assert.equal((await save({ email: address }, guestBefore.version)).id, guestId);
  await as();
  assert.equal(await count(), before);
  assert.equal(await value('select email as value from auth.users where id=$1', [member]), 'member@example.test');
  assert.equal(await value('select user_id as value from public.organization_people where id=$1', [partnerId]), null);
  assert.equal(await value('select email as value from public.organization_people where id=$1', [memberId]), changes.email);
  assert.equal(await value('select email as value from private.guest_flow_people where person_id=$1', [guestId]), address);
  assert.equal(await value(`select count(*)::int as value from private.guest_delivery_targets
    where channel='email' and recipient_key='guest' and destination=$1 and state='pending'`, [address]), 1);

  // A competing portal pointer or a revoked one cannot be bypassed via a direct ID.
  await link(directId, unlinked);
  for (const actor of [direct, unlinked]) {
    await as(actor, 'authenticated');
    await deny(() => mine());
    await deny(() => save({ city: 'Austin' }, own.version));
  }

  // A previously reviewed partner link cannot override a conflicting direct identity.
  await as(reviewer);
  await person(partner, 'Conflicting', 'other-address@example.test');
  await as(partner, 'authenticated');
  await deny(() => mine());
  await deny(() => save({ city: 'Austin' }, reviewed.version));

  for (const update of [
    'update auth.users set email_confirmed_at=null where id=$1',
    "update auth.users set email_confirmed_at=now(),banned_until=now()+interval '1 hour' where id=$1",
    'update auth.users set banned_until=null,is_anonymous=true where id=$1',
    'update auth.users set is_anonymous=false,deleted_at=now() where id=$1',
    'update public.portal_account_links set active=false where user_id=$1'
  ]) {
    await as();
    await query('update auth.users set deleted_at=null where id=$1', [member]);
    await query(update, [member]);
    await as(member, 'authenticated');
    await deny(() => mine());
    await deny(() => save({ first_name: 'Inactive' }, saved.version));
  }
  console.log('PASS member, legacy partner and first-visit guest self edits, one canonical record, verified sign-in unchanged, guest queue and revoked access');
} finally {
  await db.close();
}
