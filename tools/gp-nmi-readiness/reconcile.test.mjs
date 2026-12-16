// Local PGlite only. Run the same public RPCs, ledger export and comparator as the hosted proof.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { nmiMigrationOrder } from '../backend-tests/migration-order.mjs';
import { paymentsFixtureSQL, ids } from '../backend-tests/payments-fixture.mjs';
import { cap, network, seed, f, form } from '../backend-tests/nmi-execution-fixture.mjs';
import { exportSql, makePlan, reconcile } from './reconcile.mjs';

const backend = new URL('../backend-tests/', import.meta.url);
const { PGlite } = createRequire(new URL('package.json', backend))('@electric-sql/pglite');
const id = suffix => '7fd20a07-1839-40fb-a852-3a99dd2cbb' + suffix;
const org = id('10'), gatewayId = id('1f');
const replace = new Map([
  [f.org, org], [f.nmi, gatewayId], [form, id('11')], ['synthetic-merchant', '1376550'],
  [f.mainRoute, id('21')], [f.youthRoute, id('22')], [ids.outreachRoute, id('24')],
  [f.mainDest, id('31')], [f.youthDest, id('32')], [ids.outreachDest, id('34')],
  [f.mainFund, id('41')], [f.youthFund, id('42')], [ids.outreachFund, id('44')],
]);
const db = new PGlite();
const query = (sql, args = []) => db.query(sql, args);
const role = async (user = '') => {
  await db.exec('reset role');
  await query("select set_config('request.jwt.claim.sub',$1,false)", [user]);
  await db.exec(user ? 'set role authenticated' : 'set role service_role');
};
const service = async (action, payload) =>
  (await query('select nmi_giving_service($1,$2,$3) v', [action, org, payload])).rows[0].v;
const finance = async (user, action, payload) => {
  await role(user);
  const result = (await query('select payment_operations($1,$2,$3) v', [action, org, {
    request_key: randomUUID(), reason: 'SYNTHETIC supervised refund', ...payload,
  }])).rows[0].v;
  await role();
  return result;
};

async function bootstrap() {
  for (const file of ['fixtures/supabase-test-bootstrap.sql', '../../supabase/bootstrap/automatic-rls.sql',
    ...nmiMigrationOrder.map(name => '../../supabase/migrations/' + name)])
    await db.exec(await readFile(new URL(file, backend), 'utf8'));
  let setup = paymentsFixtureSQL + seed;
  for (const [before, after] of replace) setup = setup.replaceAll(before, after);
  await db.exec(setup);
  await query('update private.nmi_giving_forms set min_minor=75, recurring_allowed=false where id=$1', [id('11')]);
  await query("insert into organization_staff_permissions(organization_id,user_id,permission) values($1,$2,'payments.refund.approve') on conflict do nothing", [org,f.reader]);
  await query("insert into giving_processor_routes(id,organization_id,gateway_id,label,processor_reference,mid_reference) values($1,$2,$3,'Kids','synthetic-kids','synthetic-mid-kids')",
    [id('23'), org, gatewayId]);
  await query("insert into giving_destinations(id,organization_id,purpose,provider,checkout_label,merchant_label,gateway_id,processor_route_id) values($1,$2,'kids','nmi','Kids','Kids Merchant',$3,$4)",
    [id('33'), org, gatewayId, id('23')]);
  for (const [fund, destination, label] of [['43','33','kids'],['45','31','online-b'],['46','31','online-c']])
    await query('insert into giving_funds(id,organization_id,destination_id,name,code,tax_eligible,is_public) values($1,$2,$3,$4,$4,true,true)',
      [id(fund),org,id(destination),label]);
  for (const [n, name] of [[2,'youth'],[3,'kids'],[4,'outreach']]) {
    await query('update giving_processor_routes set mid_reference=$2 where id=$1', [id(20+n),'synthetic-mid-'+name]);
    await query("insert into private.payments_nmi_routes(organization_id,gateway_id,route_id,processor_id,enabled,verified_at,proof_reference) values($1,$2,$3,$4,true,now(),'SYNTHETIC')",
      [org,gatewayId,id(20+n),'synthetic-'+name]);
    await query("insert into private.nmi_giving_route_proofs(organization_id,gateway_id,route_id,enabled,mid_reference,settlement_reference,merchant_reference,public_tokenization_key,verified_at,proof_reference) values($1,$2,$3,true,$4,'synthetic-batch','1376550','unused-fixture',now(),'SYNTHETIC')",
      [org,gatewayId,id(20+n),'synthetic-mid-'+name]);
  }
  for (const n of [42,43,44,45,46]) {
    await query('update giving_funds set is_public=true where id=$1', [id(n)]);
    await query('insert into private.nmi_giving_form_funds(organization_id,form_id,fund_id) values($1,$2,$3)', [org,id('11'),id(n)]);
  }
}

async function exercise() {
  await bootstrap();
  const now = new Date();
  const scope = { mode: 'synthetic_fixture', merchant_id: '1376550',
    start_at: new Date(now.getTime()-60000).toISOString(), end_at: new Date(now.getTime()+120000).toISOString() };
  const routes = Object.fromEntries(['online','youth','kids','sowgo-outreach'].map((label,i) => {
    const name = ['main','youth','kids','outreach'][i];
    return [label, { processor_id:'synthetic-'+name, mid_reference:'synthetic-mid-'+name }];
  }));
  const plan = makePlan(routes, scope.start_at, scope.end_at, scope.mode);
  assert.throws(() => makePlan(routes, scope.start_at, scope.end_at));
  await assert.rejects(exportSql({ ...plan, start_at: "invalid'" }));
  const gateway = { ...scope, test_mode: true, complete: true, events: [] };
  await role();
  for (const [i, lines] of plan.checkouts.entries()) {
    const { session_id, legs } = await service('create', { form_id: plan.form_id, request_key: randomUUID(),
      capability_hash: cap, network_hash: network, receipt_email: 'synthetic-' + i + '@example.test',
      frequency: 'once', lines: lines.map(({fund_id,amount_minor}) => ({fund_id,amount_minor})) });
    assert.equal(legs.length, lines.length);
    for (const item of lines) {
      const leg_id = legs.find(l => l.fund_id === item.fund_id).id;
      const decline = item.result === 'decline';
      const transaction_id = 'synthetic-txn-' + (gateway.events.length + 1);
      for (const operation of item.refund_minor === '0' ? ['sale'] : ['sale','refund']) {
        const refund = operation === 'refund';
        const payload = { session_id, leg_id, operation, request_key: randomUUID() };
        if (refund) {
          const request = await finance(f.admin,'refund_request',{ leg_id, amount_minor: item.refund_minor });
          await finance(f.reader,'refund_approve',{ id: request.id });
          Object.assign(payload, { actor_id:f.admin, refund_id:request.id });
        } else payload.capability_hash = cap;
        const { id } = await service('prepare', payload);
        const { lease } = await service('claim', { session_id, id });
        const handoff = await service('handoff', { session_id, id, lease });
        assert.equal(handoff.scope.processor_id, item.processor_id);
        // Record the provider-side event before the result enters the SQL ledger.
        const amount_minor = refund ? item.refund_minor : item.amount_minor;
        const event_id = refund ? 'synthetic-refund-' + transaction_id : transaction_id;
        gateway.events.push({ kind: refund ? 'settled_refund' : decline ? 'decline' : 'settled_sale',
          event_id, transaction_id, order_id: refund ? null : handoff.order_reference,
          processor_id: item.processor_id, mid: item.mid, currency: 'USD', amount_minor, posted_at: new Date().toISOString() });
        await service('complete', { session_id, id, lease, authoritative:true,
          status: refund ? 'refunded' : decline ? 'failed' : 'settled',
          ...(decline ? { category:'declined' } : { provider_reference:event_id, amount_minor, processor_id:item.processor_id, currency:'USD' }) });
      }
    }
  }
  await db.exec('reset role');
  const sql = await readFile(new URL('reconcile-ledger.sql', import.meta.url), 'utf8');
  assert.equal((await query(sql)).rows.length, 0);
  const exportSQL = await exportSql(plan);
  assert.equal((await query(exportSQL.replace('1376550','different-merchant'))).rows.length, 0);
  const { ledger } = (await query(exportSQL)).rows[0];
  assert.doesNotMatch(JSON.stringify(ledger), /example\.test|tokenization|capability|network_hash|lease|secret/);
  return { plan, gateway, ledger };
}

const fixture = await exercise().finally(() => db.close());
const run = ({plan,gateway,ledger}) => reconcile(plan,gateway,ledger);
const report = run(fixture);
assert.equal(report.status, 'MATCH', JSON.stringify(report.issues));
assert.deepEqual([report.legs,report.declines,report.ledger_entries], [11,1,11]);
assert.deepEqual(Object.values(report.totals), ['25151','25151','1202','1202','23949','23949','0']);
console.log(JSON.stringify(report,null,2));

const mismatches = [
  x => x.gateway.events.pop(),
  x => x.ledger.movements.pop(),
  x => { x.gateway.events[0].amount_minor='732'; x.gateway.events[1].amount_minor='1100'; },
  x => x.gateway.events[0].mid='wrong-mid',
  x => x.gateway.events[0].processor_id='wrong-processor',
  x => x.gateway.events.find(e => e.kind==='settled_refund').transaction_id='wrong-sale',
  x => x.ledger.movements.find(m => m.kind==='refund').original_id='wrong-gift',
  x => x.ledger.movements[0].fund_id='wrong-fund',
  x => x.ledger.legs[0].status='pending',
  x => x.ledger.attempts[0].confirmed=false,
  x => x.gateway.events.find(e => e.kind==='decline').kind='settled_sale',
  x => x.plan.checkouts.pop(),
  x => x.ledger.movements.push({...x.ledger.movements[0],id:'duplicate'}),
  x => x.ledger.legs[0].route_ok=false,
  x => x.gateway.events.find(e => e.kind==='settled_refund').posted_at=x.plan.start_at,
  x => {
    // Remove refund evidence on both sides and edit the plan to hide it.
    x.gateway.events=x.gateway.events.filter(e => e.kind!=='settled_refund');
    x.ledger.movements=x.ledger.movements.filter(e => e.kind!=='refund');
    x.ledger.attempts=x.ledger.attempts.filter(e => e.operation!=='refund');
    x.ledger.legs.find(l => l.status==='refunded').status='settled';
    x.plan.checkouts[1][1].refund_minor='0';
  },
];
for (const mutate of mismatches) {
  const x=structuredClone(fixture);
  mutate(x);
  assert.equal(run(x).status, 'HOLD');
}
const invalid = [
  x => x.gateway.merchant_id='different-merchant',
  x => x.gateway.test_mode=false,
  x => x.gateway.events[0].currency='EUR',
  x => x.gateway.events[0].amount_minor='7.31',
  x => x.gateway.events[0].posted_at=x.plan.end_at,
  x => x.ledger.start_at=x.ledger.end_at,
  x => x.gateway.complete=false,
  x => x.ledger.complete=false,
  x => x.gateway.events.push(x.gateway.events[0]),
  x => x.gateway.events[0].unapproved_field=true,
  x => x.ledger.movements.push(x.ledger.movements[0]),
  x => { x.plan.mode=x.gateway.mode='nmi_test'; },
];
for (const mutate of invalid) {
  const x=structuredClone(fixture);
  mutate(x);
  assert.throws(() => run(x));
}
console.log('PASS', mismatches.length, 'discrepancy holds and', invalid.length, 'invalid input refusals');
if (process.argv[2] === '--fixtures') {
  const dir = process.argv[3];
  await mkdir(dir,{mode:0o700});
  for (const [name,data] of Object.entries(fixture))
    await writeFile(join(dir,name+'.json'),JSON.stringify(data,null,2)+'\n',{mode:0o600,flag:'wx'});
}
