import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {f, fixtureSQL, id} from './giving-fixture.mjs';
import {localPostgres} from './local-postgres.mjs';
import {nmiMigrationOrder} from './migration-order.mjs';

const db = process.env.TEST_NATIVE_PG === '1' ? await localPostgres() : new PGlite();
const root = new URL('../../', import.meta.url);
const read = file => readFileSync(new URL(file, root), 'utf8');
const child = id(90);
const extraHousehold = id(91);
const foreignHousehold = id(92);
const foreignDestination = id(93);
const foreignFund = id(94);
const otherPerson = id(95);
const archivedPerson = id(96);
const namedTenant = 'synthetic-giving';
let count = 0;
const check = (description, verify) => {
  verify();
  count++;
  console.log(`PASS ${description}`);
};
const q = (sql, values = []) => db.query(sql, values);
async function act(actor, role = 'authenticated') {
  await db.exec('reset role');
  await q("select set_config('request.jwt.claim.sub',$1,false)", [actor || '']);
  await db.exec(`set role ${role}`);
}
const readHub = async (tenant = namedTenant) => (await q('select public.family_hub($1) as hub', [tenant])).rows[0].hub;
async function deny(description, fn = readHub) {
  await assert.rejects(fn, {code: '42501'});
  check(description, () => {});
}

try {
  await db.exec(read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(read('supabase/bootstrap/automatic-rls.sql'));
  for (const migration of nmiMigrationOrder) await db.exec(read(`supabase/migrations/${migration}`));
  await db.exec(fixtureSQL);
  // Synthetic fixtures bypass the legacy write guards whose permissions are covered separately.
  await db.exec(`
    alter table organization_people disable trigger user;
    insert into private.people(id) values ('${child}'), ('${otherPerson}'), ('${archivedPerson}');
    insert into organization_people(id,organization_id,human_id,first_name,last_name,email,phone,user_id) values
      ('${child}','${f.org}','${child}','Child','Example',null,null,null),
      ('${otherPerson}','${f.org}','${otherPerson}','Other','Example',null,null,'${f.ordinary}'),
      ('${archivedPerson}','${f.org}','${archivedPerson}','Inactive','Example',null,null,null);
    update organization_people set email = 'primary@example.test', phone = '5550101' where id = '${f.person}';
    update organization_people set email = 'spouse@example.test', phone = '5550102' where id = '${f.secondPerson}';
    alter table organization_people enable trigger user;
    insert into portal_account_links(organization_id,person_id,user_id,verification_note) values
      ('${f.org}','${f.person}','${f.donor}','Synthetic confirmed account'),
      ('${f.org}','${f.secondPerson}','${f.otherDonor}','Synthetic confirmed account');

    alter table households disable trigger user;
    alter table household_members disable trigger user;
    update households set home_address = '1 Synthetic Lane', marital_status = 'married', anniversary = '2018-04-21' where id = '${f.household}';
    update household_members set is_family_manager = true, family_manager_slot = 1 where household_id = '${f.household}';
    insert into households(id,organization_id,name) values
      ('${extraHousehold}','${f.org}','Other household'), ('${foreignHousehold}','${f.other}','Foreign household');
    insert into household_members(organization_id,household_id,person_id,relationship,active) values
      ('${f.org}','${f.household}','${f.secondPerson}','adult',true),
      ('${f.org}','${f.household}','${child}','child',true),
      ('${f.org}','${f.household}','${archivedPerson}','adult',false),
      ('${f.org}','${extraHousehold}','${otherPerson}','adult',true),
      ('${f.other}','${foreignHousehold}','${f.foreignPerson}','adult',true);
    alter table households enable trigger user;
    alter table household_members enable trigger user;

    insert into private.member_intake_person_details(organization_id,person_id,birth_date,age,grade)
      values ('${f.org}','${child}',(current_date - interval '8 years')::date,7,'3');
    insert into private.person_serving_entries(organization_id,person_id,area,area_name,role,starts_at,created_by) values
      ('${f.org}','${f.person}','kids','Champion Kids','Check-in','2026-12-06T15:00:00Z','${f.admin}'),
      ('${f.org}','${f.secondPerson}','youth','Champion Youth','Small group','2026-12-06T17:00:00Z','${f.admin}');
    insert into private.person_serving_background_checks(organization_id,person_id,area,passed,set_by)
      values ('${f.org}','${f.person}','kids',true,'${f.admin}');

    insert into giving_destinations(id,organization_id,purpose,provider,checkout_label,merchant_label,processor_route_id)
      values ('${foreignDestination}','${f.other}','main','nmi','Foreign','Foreign',null);
    insert into giving_funds(id,organization_id,destination_id,name,code)
      values ('${foreignFund}','${f.other}','${foreignDestination}','Foreign fund','foreign-fund');
    insert into giving_ledger(organization_id,person_id,household_id,fund_id,kind,amount_minor,currency,gift_at,source,payment_method,tax_eligible,notes) values
      ('${f.org}','${f.person}',null,'${f.mainFund}','gift',50,'USD','2026-10-10','staff_manual','cash',true,'Sensitive memo'),
      ('${f.org}','${f.person}','${f.household}','${f.mainFund}','gift',100,'USD','2026-10-10','staff_manual','cash',true,''),
      ('${f.org}','${f.secondPerson}',null,'${f.mainFund}','gift',250,'USD','2026-10-10','staff_manual','cash',true,''),
      ('${f.org}',null,'${f.household}','${f.mainFund}','gift',75,'USD','2026-10-10','staff_manual','cash',true,''),
      ('${f.org}','${f.person}','${f.household}','${f.mainFund}','refund',-100,'USD','2026-10-10','staff_manual','cash',true,''),
      ('${f.org}','${f.person}',null,'${f.mainFund}','gift',500,'CAD','2026-10-10','staff_manual','cash',true,''),
      ('${f.org}','${otherPerson}',null,'${f.mainFund}','gift',700,'USD','2026-10-10','staff_manual','cash',true,''),
      ('${f.org}','${f.secondPerson}','${extraHousehold}','${f.mainFund}','gift',900,'USD','2026-10-10','staff_manual','cash',true,''),
      ('${f.org}','${archivedPerson}',null,'${f.mainFund}','gift',1800,'USD','2026-10-10','staff_manual','cash',true,''),
      ('${f.other}','${f.foreignPerson}','${foreignHousehold}','${foreignFund}','gift',2700,'USD','2026-10-10','staff_manual','cash',true,'');
  `);

  await act(null, 'anon');
  await deny('anonymous callers cannot open Family Hub');
  await act(f.ordinary);
  await deny('tenant contact alone does not open Family Hub');
  await act(f.donor);
  await deny('a valid manager account cannot read a foreign tenant', () => readHub('synthetic-other-giving'));
  await deny('accounts cannot directly invoke the identity resolver', () => q('select private.verified_member_person($1,$2)', [f.org, f.donor]));

  let [household] = await readHub();
  check('active manager sees contacts, anniversary, address and active family members', () => {
    assert.deepEqual([household.is_family_manager, household.home_address, household.marital_status, household.anniversary],
      [true, '1 Synthetic Lane', 'married', '2018-04-21']);
    assert.deepEqual(household.members.map(member => member.first_name), ['Synthetic', 'Second', 'Child']);
    assert.deepEqual([household.members[1].email, household.members[1].phone], ['spouse@example.test', '5550102']);
  });
  check('child age is calculated from DOB and grade is shown', () => {
    const member = household.members[2];
    assert.ok(member.birth_date);
    assert.deepEqual([member.age, member.grade], [8, '3']);
  });
  check('manager sees separate schedules and area-specific clearance without audit details', () => {
    const [own, spouse, kid] = household.members;
    assert.deepEqual(own.serving.map(entry => entry.role), ['Check-in']);
    assert.deepEqual(spouse.serving.map(entry => entry.role), ['Small group']);
    assert.equal(own.serving[0].background_check_passed, true);
    assert.equal(own.serving[0].warning, null);
    assert.equal(spouse.serving[0].background_check_passed, false);
    assert.match(spouse.serving[0].warning, /background check/i);
    assert.ok(!Object.hasOwn(own.serving[0], 'set_by'));
    assert.deepEqual(kid.serving, []);
  });
  check('giving is signed net ledger by currency without duplicate, inactive, unrelated or foreign gifts', () => {
    assert.deepEqual(household.giving_totals, [
      {currency: 'CAD', amount_minor: '500', minor_unit_scale: null},
      {currency: 'USD', amount_minor: '375', minor_unit_scale: 2}
    ]);
    assert.doesNotMatch(JSON.stringify(household), /Sensitive memo|payment_method|card|route_snapshot/);
  });

  await act(f.otherDonor);
  [household] = await readHub();
  check('non-manager spouse sees only their own contact and serving without household-private fields', () => {
    assert.equal(household.is_family_manager, false);
    for (const field of ['giving_totals', 'home_address', 'anniversary', 'marital_status']) assert.ok(!Object.hasOwn(household, field));
    assert.equal(household.members.length, 1);
    const [own] = household.members;
    assert.deepEqual([own.is_viewer, own.email, own.phone, own.serving[0].role], [true, 'spouse@example.test', '5550102', 'Small group']);
  });
  await deny('ordinary member cannot query raw Giving ledger records', () => q('select id from public.giving_ledger'));

  await db.exec('reset role');
  await db.exec(`alter table household_members disable trigger user;
    update household_members set is_family_manager = true, family_manager_slot = 2
    where household_id = '${f.household}' and person_id = '${f.secondPerson}';
    alter table household_members enable trigger user;`);
  await act(f.otherDonor);
  [household] = await readHub();
  check('second designated spouse receives full household view on their own login', () => {
    assert.equal(household.is_family_manager, true);
    assert.equal(household.members.length, 3);
    assert.equal(household.members[0].first_name, 'Second');
    assert.equal(household.giving_totals[1].amount_minor, '375');
  });

  await db.exec('reset role');
  await db.exec(`alter table household_members disable trigger user;
    insert into household_members(organization_id,household_id,person_id,relationship)
      values ('${f.org}','${extraHousehold}','${f.secondPerson}','adult');
    alter table household_members enable trigger user;`);
  await act(f.donor);
  [household] = await readHub();
  check('unassigned giving is withheld when the donor belongs to multiple active households', () => {
    assert.equal(household.giving_totals[1].amount_minor, '125');
  });

  await db.exec('reset role');
  await q('insert into organization_staff_directory(organization_id,user_id,display_name) values ($1,$2,$3)', [f.org, f.donor, 'Legacy staff']);
  await act(f.donor);
  await deny('a legacy directory row without an agreed person blocks the member chain');
  await db.exec('reset role');
  await q('update organization_staff_directory set person_id = $1 where organization_id = $2 and user_id = $3', [f.secondPerson, f.org, f.donor]);
  await act(f.donor);
  await deny('directory mapped to another family member denies the portal user');
  await act(f.otherDonor);
  await deny('another directory user mapped to a member also denies the portal user');
  await db.exec('reset role');
  await q('update organization_staff_directory set person_id = $1 where organization_id = $2 and user_id = $3', [f.person, f.org, f.donor]);
  await act(f.donor);
  const matchingDirectory = await readHub();
  check('aligned staff directory permits an otherwise verified family account', () => assert.equal(matchingDirectory.length, 1));

  await db.exec('reset role');
  await q('update portal_account_links set active = false where organization_id = $1 and user_id = $2', [f.org, f.donor]);
  await act(f.donor);
  await deny('revoked portal link immediately denies Family Hub');
  await db.exec('reset role');
  await q('update portal_account_links set active = true where organization_id = $1 and user_id = $2', [f.org, f.donor]);
  await q('update auth.users set email_confirmed_at = null where id = $1', [f.donor]);
  await act(f.donor);
  await deny('unverified account cannot access even with a linked contact and directory');
  await db.exec('reset role');
  await q('update auth.users set email_confirmed_at = now() where id = $1', [f.donor]);
  await db.exec(`alter table organization_people disable trigger user;
    update organization_people set user_id = null where id = '${f.person}';
    alter table organization_people enable trigger user;`);
  await act(f.donor);
  await deny('reviewed portal link with missing contact user_id cannot open Family Hub');
  await db.exec('reset role');
  await db.exec(`alter table organization_people disable trigger user;
    update organization_people set user_id = '${f.donor}' where id = '${f.person}';
    alter table organization_people enable trigger user;
    alter table households disable trigger user;
    update households set status = 'archived' where id = '${f.household}';
    alter table households enable trigger user;`);
  await act(f.donor);
  const archived = await readHub();
  check('archived households are removed even for their manager', () => assert.deepEqual(archived, []));
} finally {
  await db.close();
}
console.log(`${count} Family Hub database checks passed`);
