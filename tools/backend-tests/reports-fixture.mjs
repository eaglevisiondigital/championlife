import { readFile } from 'node:fs/promises';
import { PGlite } from '@electric-sql/pglite';
import { nmiMigrationOrder } from './migration-order.mjs';

const root = new URL('../../', import.meta.url);
const read = file => readFile(new URL(file, root), 'utf8');
const uid = number => `15400000-0000-4000-8000-${String(number).padStart(12, '0')}`;

export const period = Object.freeze({ p_start: '2026-12-01', p_end: '2026-12-06' });
export const organization = uid(1);
export const unrelatedOrganization = uid(2);
export const users = Object.freeze({ leader: uid(10), nonfinancial: uid(11), finance: uid(12), city: uid(13), member: uid(14) });
export const campaigns = Object.freeze({ north: uid(30), south: uid(31), unrelated: uid(32) });
export const registrationReferences = Object.freeze({ north: ['R-SYNTHETIC-NORTH-1', 'R-SYNTHETIC-NORTH-2'], south: ['R-SYNTHETIC-SOUTH-1'] });

const alpha = uid(20);
const beta = uid(21);
const gamma = uid(22);
const unrelatedPerson = uid(23);
const member = uid(24);
const gateway = uid(50);
const destination = uid(51);
const mid = uid(52);

const financeGrants = ['finance.read', 'finance.gifts.read', 'finance.recurring.read', 'finance.reconciliation.read',
  'finance.reports.read', 'finance.reports.merchant', 'finance.reports.export', 'finance.export'];
const departmentGrants = ['people.read', 'people.export', 'followup.read', 'discipleship.read', 'courses.manage',
  'checkin.view', 'events.view', 'outreach.view', 'registrations.view'];

export async function createReportsFixture() {
  const db = new PGlite();
  const query = (sql, values) => db.query(sql, values);
  try {
    await db.exec(await read('tools/backend-tests/fixtures/supabase-test-bootstrap.sql'));
    await db.exec(await read('supabase/bootstrap/automatic-rls.sql'));
    for (const file of nmiMigrationOrder) await db.exec(await read(`supabase/migrations/${file}`));

    for (const [id, slug, name] of [
      [organization, 'synthetic-reports', 'Synthetic Reports Tenant'],
      [unrelatedOrganization, 'synthetic-foreign', 'Synthetic Unrelated Tenant'],
    ]) {
      await query(`insert into public.organizations(id, slug, name, kind) values ($1,$2,$3,'church')`, [id, slug, name]);
    }
    for (const [profile, id] of Object.entries(users)) {
      await query(`insert into auth.users(id,email,email_confirmed_at) values ($1,$2,now())`, [id, `${profile}@example.test`]);
      if (profile !== 'member') await query(`insert into public.organization_staff_directory(organization_id,user_id,display_name)
        values ($1,$2,$3)`, [organization, id, `Synthetic ${profile}`]);
    }
    for (const [user, grants] of [[users.leader, [...departmentGrants, ...financeGrants]],
      [users.nonfinancial, departmentGrants], [users.finance, financeGrants]]) {
      await query(`insert into public.organization_staff_permissions(organization_id,user_id,permission)
        select $1,$2,unnest($3::text[])`, [organization, user, grants]);
    }
    await query("select set_config('request.jwt.claim.sub',$1,false)", [users.leader]);
    await db.exec('alter table public.organization_people disable trigger user');
    for (const [id, org, name, last, user] of [
      [alpha, organization, 'Synthetic Alpha', 'Donor', null],
      [beta, organization, 'Synthetic Beta', 'Guest', null],
      [gamma, organization, 'Synthetic Gamma', 'Partner', null],
      [unrelatedPerson, unrelatedOrganization, 'Synthetic Foreign', 'Person', null],
      [member, organization, 'Synthetic', 'Member', users.member],
    ]) {
      await query('insert into private.people(id) values($1)', [id]);
      await query(`insert into public.organization_people(id,organization_id,human_id,first_name,last_name,user_id)
        values ($1,$2,$1,$3,$4,$5)`, [id, org, name, last, user]);
    }
    await db.exec('alter table public.organization_people enable trigger user');
    await query(`insert into public.portal_account_links(organization_id,person_id,user_id,verification_note)
      values($1,$2,$3,'Synthetic member login for report proof')`, [organization, member, users.member]);
    await query(`insert into public.person_organization_relationships(organization_id,person_id,relationship,effective_at)
      values ($1,$2,'partner','2026-12-02T16:00:00Z'), ($1,$3,'partner','2026-12-05T16:00:00Z'),
        ($1,$4,'partner','2026-11-04T16:00:00Z'), ($1,$5,'member','2026-11-15T16:00:00Z'),
        ($6,$7,'partner','2026-12-04T16:00:00Z')`, [organization, beta, gamma, alpha, member, unrelatedOrganization, unrelatedPerson]);
    await db.exec('alter table public.followup_tasks disable trigger user');
    const task = (await query(`insert into public.followup_tasks(organization_id,person_id,title,status,created_by,created_at,updated_at)
      values ($1,$2,'Synthetic finance-only follow-up','open',$3,'2026-12-02T16:00:00Z','2026-12-02T16:00:00Z') returning id`,
    [organization, alpha, users.leader])).rows[0].id;
    await db.exec('alter table public.followup_tasks enable trigger user');
    await query(`insert into public.outreach_partner_intakes(organization_id,source_site,source_path,raw_submission,email_normalized,
      phone_normalized,commitment_amount,commitment_frequency,request_key,payload_hash,person_id,followup_task_id)
      values ($1,'sowgo','/synthetic','{}','protected@example.test','15555550100',37,'Monthly',gen_random_uuid(),'fixture',$2,$3)`,
    [organization, alpha, task]);

    for (const [org, person, when, visit, interests] of [
      [organization, alpha, '2026-12-02T17:00:00Z', 1, ['Small Groups']],
      [organization, alpha, '2026-12-04T17:00:00Z', 2, ['Small Groups']],
      [organization, beta, '2026-12-06T17:00:00Z', 1, ['Volunteering']],
      [organization, gamma, '2026-11-20T17:00:00Z', 1, ["I'm New"]],
      [unrelatedOrganization, unrelatedPerson, '2026-12-05T17:00:00Z', 1, ['Youth Ministry']],
    ]) {
      await query(`insert into private.guest_registrations(organization_id, person_id, request_id, request_fingerprint,
        requested_visit,visit_number,identity_resolution,interests,submitted_at)
        values($1,$2,gen_random_uuid(),decode('00','hex'),$3,$3,$4,$5,$6)`,
      [org, person, visit, visit === 1 ? 'created' : 'matched', interests, when]);
    }

    await query(`insert into public.giving_organization_config(organization_id,timezone,currency) values ($1,'America/Chicago','USD')`, [organization]);
    await query(`insert into public.giving_gateway_accounts(id,organization_id, provider,label,environment)
      values ($1,$2,'external_connector','Synthetic GiveHub records','sandbox')`, [gateway, organization]);
    await query(`insert into public.giving_processor_routes(id,organization_id,gateway_id,label,processor_reference,mid_reference)
      values ($1,$2,$3,'Synthetic MID','synthetic-route','synthetic-mid-0001')`, [mid, organization, gateway]);
    await query(`insert into public.giving_destinations(id,organization_id,purpose,provider,checkout_label,merchant_label,gateway_id,processor_route_id)
      values ($1,$2,'main','external_connector','Synthetic Giving','Synthetic Merchant',$3,$4)`, [destination, organization, gateway, mid]);
    for (const [index, name, donor, amount, settlement] of [
      [1, 'Synthetic General', alpha, 10000, 10000],
      [2, 'Synthetic Outreach', alpha, 5000, 4500],
      [3, 'Synthetic Building', beta, 2500, 2500],
    ]) {
      const fund = uid(60 + index);
      const batch = uid(70 + index);
      await query(`insert into public.giving_funds(id,organization_id,destination_id,name,code,tax_eligible)
        values ($1,$2,$3,$4,$5,true)`, [fund, organization, destination, name, `synthetic-fund-${index}`]);
      await query(`insert into public.giving_batches(id,organization_id,kind,label,currency,batch_date)
        values ($1,$2,'processor_settlement',$3,'USD','2026-12-04')`, [batch, organization, `${name} settlement`]);
      await query(`insert into public.giving_ledger(organization_id,person_id,fund_id,batch_id,kind,amount_minor,currency,gift_at,
        source,payment_method,route_snapshot,tax_eligible,source_system,external_transaction_id)
        values ($1,$2,$3,$4,'gift',$5,'USD','2026-12-03T17:00:00Z','import','external',$6,true,'givehub',$7)`,
      [organization, donor, fund, batch, amount, { provider: 'external_connector', gateway_id: gateway, processor_route_id: mid, mid_reference: 'synthetic-mid-0001' }, `synthetic-gift-${index}`]);
      await query(`insert into public.giving_reconciliations(organization_id,batch_id,ledger_minor,settlement_minor,deposit_minor,difference_minor,status)
        values ($1,$2,$3,$4,$4,$5,$6)`, [organization, batch, amount, settlement, settlement - amount,
        amount === settlement ? 'balanced' : 'attention']);
    }

    for (const [campaign, org, city, code] of [
      [campaigns.north, organization, 'Synthetic North', 'north'],
      [campaigns.south, organization, 'Synthetic South', 'south'],
      [campaigns.unrelated, unrelatedOrganization, 'Synthetic Foreign City', 'foreign'],
    ]) {
      await query(`insert into public.outreach_campaigns(id, organization_id,code,name,city,state_province,country,timezone,status)
        values ($1,$2,$3,$4,$4,'ST','US','America/Chicago','completed')`, [campaign, org, `synthetic_${code}`, city]);
    }
    await query(`insert into public.outreach_campaign_assignments(campaign_id,user_id,role_key,capabilities,reason)
      values ($1,$2,'local_leader',array['view','registration.view','registration.export'],'Synthetic city proof grant')`, [campaigns.north, users.city]);
    for (const [reference, campaign, org, first, checkIn] of [
      [registrationReferences.north[0], campaigns.north, organization, 'North One', true],
      [registrationReferences.north[1], campaigns.north, organization, 'North Two', false],
      [registrationReferences.south[0], campaigns.south, organization, 'South One', true],
      ['R-SYNTHETIC-FOREIGN', campaigns.unrelated, unrelatedOrganization, 'Foreign One', false],
    ]) {
      const registration = (await query(`insert into public.outreach_event_registrations(campaign_id,organization_id,request_key,
        request_snapshot,reference,first_name,last_name,email,phone,source,status,submitted_at)
        values ($1,$2,gen_random_uuid(),'{}',$3,$4,'Synthetic',$5,'8505550100','public','confirmed','2026-12-05T17:00:00Z') returning id`,
      [campaign, org, reference, first, `${reference.toLowerCase()}@example.test`])).rows[0].id;
      await query(`insert into public.outreach_event_attendees(campaign_id,registration_id,client_key,first_name,last_name,age,relationship,
        checked_in_at,checked_in_by) values ($1,$2,gen_random_uuid(),$3,'Synthetic',35,'self',$4,$5)`,
      [campaign, registration, first, checkIn ? '2026-12-06T17:00:00Z' : null, checkIn ? users.leader : null]);
    }

    const functions = {
      staff_reports: args => ['select public.staff_reports($1,$2,$3,$4,$5) as value',
        [args.p_org ?? null, args.p_report, args.p_start ?? null, args.p_end ?? null, args.p_campaign ?? null]],
      shared_platform_context: () => ['select public.shared_platform_context() as value', []],
      staff_workspace_context: () => ['select public.staff_workspace_context() as value', []],
      giving_reports: args => ['select public.giving_reports($1,$2,$3) as value',
        [args.p_action, args.p_org ?? null, args.p_payload ?? {}]],
      outreach_registration_workspace: args => ['select public.outreach_registration_workspace($1,$2,$3) as value',
        [args.p_action, args.p_campaign ?? null, args.p_payload ?? {}]],
    };
    function rpc(profile, name, args = {}) {
      if (!Object.hasOwn(functions, name) || !Object.hasOwn(users, profile)) throw new Error(`Unexpected fixture RPC ${name}`);
      return db.transaction(async tx => {
        await tx.query("select set_config('request.jwt.claim.sub',$1,true)", [users[profile]]);
        await tx.exec('set local role authenticated');
        return (await tx.query(...functions[name](args))).rows[0].value;
      });
    }
    function guestIntake(name, parameters) {
      const functions = {
        record_guest_intake: ['select public.record_guest_intake($1) as value', parameters.p_payload],
        guest_intake_prefill: ['select public.guest_intake_prefill($1) as value', parameters.p_token_hash],
      };
      if (!Object.hasOwn(functions, name)) throw new Error(`Unexpected guest intake fixture RPC ${name}`);
      const [sql, value] = functions[name];
      return db.transaction(async tx => {
        await tx.exec('set local role service_role');
        return (await tx.query(sql, [value])).rows[0].value;
      });
    }
    return { rpc, guestIntake, close: () => db.close() };
  } catch (error) {
    await db.close();
    throw error;
  }
}
