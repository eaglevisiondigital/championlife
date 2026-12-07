import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { f, fixtureSQL, id, manualPayload } from "./giving-fixture.mjs";
import { gpGivingOrder, nmiMigrationOrder } from "./migration-order.mjs";

const db = new PGlite();
const read = (relative) => readFileSync(new URL(relative, import.meta.url), "utf8");
const q = (sql, params = []) => db.query(sql, params);
const statementStaff = id(101);
const merchantStaff = id(102);
const exportStaff = id(103);

async function role(user, identity = "authenticated") {
  await db.exec("reset role");
  await q("select set_config('request.jwt.claim.sub', $1, false)", [user ?? ""]);
  await db.exec("set role " + identity);
}

async function report(action, { org = f.org, year = 2026, subject = null } = {}) {
  const { rows } = await q("select public.gp_giving_reports($1, $2, $3, $4) as data", [action, org, year, subject]);
  return rows[0].data;
}

before(async () => {
  await db.exec(read("fixtures/supabase-test-bootstrap.sql"));
  await db.exec(read("../../supabase/bootstrap/automatic-rls.sql"));
  for (const migration of [...nmiMigrationOrder, ...gpGivingOrder]) {
    await db.exec(read("../../supabase/migrations/" + migration));
  }
  await db.exec(fixtureSQL);

  await db.exec(`
    insert into auth.users(id, email, email_confirmed_at) values
      ('${statementStaff}', 'statement@example.test', now()),
      ('${merchantStaff}', 'merchant@example.test', now()),
      ('${exportStaff}', 'export@example.test', now());
    insert into organization_staff_directory(organization_id, user_id, display_name) values
      ('${f.org}', '${statementStaff}', 'Statement staff'),
      ('${f.org}', '${merchantStaff}', 'Merchant staff'),
      ('${f.org}', '${exportStaff}', 'Export staff');
    insert into organization_staff_permissions(organization_id, user_id, permission) values
      ('${f.org}', '${statementStaff}', 'finance.statements.generate'),
      ('${f.org}', '${merchantStaff}', 'finance.reports.read'),
      ('${f.org}', '${merchantStaff}', 'finance.reports.merchant'),
      ('${f.org}', '${exportStaff}', 'finance.reports.read'),
      ('${f.org}', '${exportStaff}', 'finance.reports.export');
    alter table household_members disable trigger user;
    insert into household_members(organization_id, household_id, person_id, relationship)
      values ('${f.org}', '${f.household}', '${f.secondPerson}', 'adult');
    alter table household_members enable trigger user;

    insert into giving_processor_routes(id, organization_id, gateway_id, label, processor_reference, mid_reference)
      values ('${id(104)}', '${f.other}', '${f.foreignGateway}', 'Foreign', 'foreign-route', 'foreign-mid');
    insert into giving_destinations(id, organization_id, purpose, provider, checkout_label, merchant_label, gateway_id, processor_route_id)
      values ('${id(105)}', '${f.other}', 'main', 'nmi', 'Foreign', 'Foreign', '${f.foreignGateway}', '${id(104)}');
    insert into giving_funds(id, organization_id, destination_id, name, code, tax_eligible)
      values ('${id(106)}', '${f.other}', '${id(105)}', 'Foreign only', 'foreign-only', true);

    insert into private.gp_giving_checkouts
      (id, organization_id, person_id, household_id, request_key, source, stream_tag, attributed_fund_id, currency, total_minor, intent)
    values
      ('${id(110)}', '${f.org}', '${f.person}', '${f.household}', 'giver-one', 'watch', 'sunday', '${f.mainFund}', 'USD', 7800, '[]'),
      ('${id(111)}', '${f.org}', '${f.secondPerson}', '${f.household}', 'giver-two', 'sms', null, null, 'USD', 4500, '[]'),
      ('${id(112)}', '${f.other}', '${f.foreignPerson}', null, 'giver-three', 'web', null, null, 'USD', 9900, '[]');

    insert into private.gp_giving_legs (id, organization_id, checkout_id, designation_number, fund_id,
      fund_name, tax_eligible, route_id, mid, amount_minor, state, transaction_reference, submitted_at, settled_at, refunded_at)
    values
      ('${id(120)}', '${f.org}', '${id(110)}', 1, '${f.mainFund}', 'Foreign Missions',
        true, '${f.mainRoute}', 'main-mid', 5000, 'refunded', 'charge-one', '2026-12-31 20:00Z', '2027-01-01 05:30Z', '2027-01-01 06:15Z'),
      ('${id(121)}', '${f.org}', '${id(110)}', 2, '${f.youthFund}', 'Local Missions',
        false, '${f.youthRoute}', 'youth-mid', 2500, 'settled', 'charge-two', '2026-12-31 20:00Z', '2026-12-31 22:00Z', null),
      ('${id(122)}', '${f.org}', '${id(110)}', 3, '${f.mainFund}', 'Foreign Missions',
        true, '${f.mainRoute}', 'main-mid', 300, 'pending', null, null, null, null),
      ('${id(123)}', '${f.org}', '${id(111)}', 1, '${f.youthFund}', 'Local Missions',
        true, '${f.youthRoute}', 'youth-mid', 4500, 'settled', 'charge-three', '2026-10-10 20:00Z', '2026-10-10 22:00Z', null),
      ('${id(124)}', '${f.other}', '${id(112)}', 1, '${id(106)}', 'Foreign only',
        true, '${id(104)}', 'foreign-mid', 9900, 'settled', 'foreign-charge', '2026-12-31 20:00Z', '2026-12-31 22:00Z', null);
    insert into private.gp_giving_submissions (organization_id, leg_id, operation, idempotency_key,
      lease_token, status, operation_reference, completed_at)
    values ('${f.org}', '${id(120)}', 'refund', 'refund-one', '${id(125)}', 'completed', 'refund-reference-one', '2027-01-01 06:15Z');
  `);
  await role(f.admin);
  await q("select public.giving_workspace('manual', $1, $2)", [f.org, manualPayload(randomUUID())]);
});
after(() => db.close());

test("finance scope identifies only givers and households with rehearsal checkouts", async () => {
  await role(f.admin);
  const scope = await report("scope");
  assert.deepEqual(scope.givers.map(({ id: personId }) => personId).sort(), [f.person, f.secondPerson]);
  assert.deepEqual(scope.households.map(({ id: householdId }) => householdId), [f.household]);
  assert.equal(scope.reconciliation_export, true);
});

test("per-fund totals count posted legs by local date and leave old giving records intact", async () => {
  await role(f.admin);
  const { rows } = await report("fund_totals");
  assert.deepEqual(rows.map(({ name, net_minor }) => [name, net_minor]), [
    ["Foreign Missions", "5000"], ["Local Missions", "7000"],
  ]);
  await db.exec("reset role");
  assert.equal((await q("select count(*)::int as n from public.giving_ledger")).rows[0].n, 1);
});

test("household totals combine both attributed givers and apply refunds on the refund day", async () => {
  await role(f.admin);
  const prior = await report("household_totals");
  const next = await report("household_totals", { year: 2027 });
  assert.deepEqual(prior.rows.map(({ id: householdId, net_minor }) => [householdId, net_minor]), [[f.household, "12000"]]);
  assert.deepEqual(next.rows.map(({ gross_minor, refund_minor, net_minor }) => [gross_minor, refund_minor, net_minor]), [
    ["0", "5000", "-5000"],
  ]);
});

test("giver history contains only movements attributed to the requested giver", async () => {
  await role(f.admin);
  const history = await report("giver_history", { subject: f.person });
  assert.equal(history.subject, "Synthetic Donor");
  assert.deepEqual(history.rows.map(({ day, amount_minor }) => [day, amount_minor]), [
    ["2026-12-31", "2500"], ["2026-12-31", "5000"],
  ]);
  assert.equal(history.totals[0].net_minor, "7500");
});

test("year-end statements are marked rehearsal and use tax-eligible legs only", async () => {
  await role(statementStaff);
  const personal = await report("giver_statement", { subject: f.person });
  const household = await report("household_statement", { subject: f.household });
  assert.equal(personal.mode, "rehearsal");
  assert.equal(personal.totals[0].net_minor, "5000");
  assert.equal(household.totals[0].net_minor, "9500");
  assert.deepEqual(household.rows.map(({ fund_name }) => fund_name), ["Local Missions", "Foreign Missions"]);
  await assert.rejects(report("fund_totals"), { code: "42501" });
  await assert.rejects(report("giver_history", { subject: f.person }), { code: "42501" });
});

test("reconciliation preserves day, fund, MID and distinct signed movement references", async () => {
  await role(f.admin);
  const settled = await report("reconciliation_export");
  assert.equal(settled.rows.length, 3);
  const firstLeg = settled.rows.find(({ leg_id }) => leg_id === id(120));
  assert.deepEqual(
    [firstLeg.day, firstLeg.fund_id, firstLeg.mid, firstLeg.transaction_reference, firstLeg.stream_tag],
    ["2026-12-31", f.mainFund, "main-mid", "charge-one", "sunday"],
  );
  const refunded = await report("reconciliation_export", { year: 2027 });
  assert.deepEqual(refunded.rows.map(({ day, amount_minor, movement, refund_reference }) =>
    [day, amount_minor, movement, refund_reference]), [
    ["2027-01-01", "-5000", "refund", "refund-reference-one"],
  ]);
  assert.equal("person_id" in firstLeg, false);
});

test("report-only and merchant-only permissions do not reveal donors or reconciliation exports", async () => {
  await role(f.reporter);
  assert.deepEqual((await report("scope")).givers, []);
  await assert.rejects(report("giver_history", { subject: f.person }), { code: "42501" });
  await assert.rejects(report("household_totals"), { code: "42501" });
  await assert.rejects(report("giver_statement", { subject: f.person }), { code: "42501" });
  await role(merchantStaff);
  await assert.rejects(report("reconciliation_export"), { code: "42501" });
  await role(exportStaff);
  await assert.rejects(report("reconciliation_export"), { code: "42501" });
});

test("cross-tenant reports and identity guesses fail through the API", async () => {
  await role(f.admin);
  await assert.rejects(report("reconciliation_export", { org: f.other }), { code: "42501" });
  await assert.rejects(report("giver_history", { subject: f.foreignPerson }), { code: "22023" });
  await assert.rejects(report("household_statement", { subject: randomUUID() }), { code: "22023" });
});

test("anonymous, ordinary, and service identities cannot query reports or private ledger", async () => {
  await role(null, "anon");
  await assert.rejects(report("scope"), { code: "42501" });
  await role(f.ordinary);
  await assert.rejects(report("scope"), { code: "42501" });
  await assert.rejects(q("select * from private.gp_giving_legs"), { code: "42501" });
  await role(null, "service_role");
  await assert.rejects(report("scope"), { code: "42501" });
});

test("revoked finance scopes stop access on the same authenticated session", async () => {
  await db.exec("reset role");
  await q("update public.organization_staff_permissions set revoked_at = now() where user_id = $1", [f.reporter]);
  await role(f.reporter);
  await assert.rejects(report("scope"), { code: "42501" });
});
