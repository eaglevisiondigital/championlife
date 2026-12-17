// Local PGlite only. Run the same public RPCs, ledger export and comparator as the hosted proof.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { nmiOrder } from '../backend-tests/migration-order.mjs';
import { cap, network, f } from '../backend-tests/nmi-execution-fixture.mjs';
import { exportSql, makePlan, reconcile } from './reconcile.mjs';

const backend = new URL('../backend-tests/', import.meta.url);
const { PGlite } = createRequire(new URL('package.json', backend))('@electric-sql/pglite');
const fixtureId = suffix => '7fd20a07-1839-40fb-a852-3a99dd2cbb' + suffix;
const org=fixtureId('10');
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
    ...nmiOrder.map(name => '../../supabase/migrations/' + name)])
    await db.exec(await readFile(new URL(file, backend), 'utf8'));
  await db.exec(`
    insert into auth.users(id,email,email_confirmed_at)
    values(gen_random_uuid(),'gp-item2-audit@example.invalid',now()),
          ('${f.admin}','fixture-finance@example.invalid',now()),
          ('${f.reader}','fixture-reviewer@example.invalid',now());
    insert into public.organizations(id,slug,name,kind)
    values('4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2-acceptance','SYNTHETIC ancestry','church');
    insert into private.nmi_giving_forms(id,organization_id,slug,label)
    values('4e248565-53a4-4d16-a63a-bbbb88369102','4e248565-53a4-4d16-a63a-bbbb88369100','gp-giving-item2','SYNTHETIC ancestry');
  `);
  for (const file of ['stage-test.sql','late-webhook.sql','test-bindings.sql','shared-test.sql'])
    await db.exec(await readFile(new URL(file,import.meta.url),'utf8'));
  const routes=JSON.parse(await readFile(new URL('owner-routes.template.json',import.meta.url),'utf8'));
  const staged=await query("select private.gp_stage_test_merchant('1376550',$1,$2) as status",
    [routes,'PGLITE-NONKEY-FORSQL-MOCKUP']);
  assert.equal(staged.rows[0].status,'STAGED_HELD');
  await db.exec(`
    insert into organization_staff_directory(organization_id,user_id,display_name)
      values('${org}','${f.admin}','Synthetic initiator'),('${org}','${f.reader}','Synthetic approver');
    insert into organization_staff_permissions(organization_id,user_id,permission)
      select '${org}','${f.admin}',k from unnest(array['payments.view','payments.manage','payments.refund.request','payments.refund.execute','finance.read','finance.gifts.read','finance.refunds.manage'])k;
    insert into organization_staff_permissions(organization_id,user_id,permission)
      values('${org}','${f.reader}','payments.view'),('${org}','${f.reader}','payments.refund.approve');
  `);
  assert.equal((await query("select private.gp_test_window('1376550',true) as status")).rows[0].status,'TEST_OPEN');
  return routes;
}

async function exercise() {
  const routes=await bootstrap();
  const now = new Date();
  const scope = { mode: 'synthetic_fixture', merchant_id: '1376550',
    start_at: new Date(now.getTime()-60000).toISOString(), end_at: new Date(now.getTime()+120000).toISOString() };
  const plan = makePlan(routes, scope.start_at, scope.end_at, scope.mode);
  assert.deepEqual(makePlan(routes, scope.start_at, scope.end_at).checkouts, plan.checkouts);
  for (const failure of [
    {...routes, youth:routes['sowgo-outreach']},
    {...routes, kids:{...routes.kids,proof_reference:routes['sowgo-outreach'].proof_reference}},
    {...routes, online:{...routes.online,mid_reference:'invented'}},
    {...routes, 'online-b':routes.online},
    {...routes, 'sowgo-outreach':{processor_id:routes.online.processor_id}},
  ]) assert.throws(() => makePlan(failure,scope.start_at,scope.end_at));
  await assert.rejects(exportSql({ ...plan, start_at: "invalid'" }));
  const gateway = { ...scope, test_mode: true, complete: true, events: [] };
  await role();
  const pendingRefund=[];
  for (const [i, lines] of plan.checkouts.entries()) {
    const { session_id, legs } = await service('create', { form_id: plan.form_id, request_key: randomUUID(),
      capability_hash: cap, network_hash: network, receipt_email: 'synthetic-' + i + '@example.test',
      frequency: 'once', lines: lines.map(({fund_id,amount_minor}) => ({fund_id,amount_minor})) });
    assert.equal(legs.length, lines.length);
    for (const item of lines) {
      const leg_id = legs.find(l => l.fund_id === item.fund_id).id;
      const decline = item.result === 'decline';
      const transaction_id = 'synthetic-txn-' + (gateway.events.length + 1);
      if(item.refund_minor!=='0') pendingRefund.push({session_id,leg_id,item,transaction_id});
      const payload={session_id,leg_id,operation:'sale',request_key:randomUUID(),capability_hash:cap};
      await post(payload,item,transaction_id,decline);
    }
  }
  await db.exec('reset role');
  assert.equal((await query("select private.gp_test_window('1376550',false) as status")).rows[0].status,'HELD');
  await role();
  assert.equal((await service('form',{form_id:plan.form_id})).available,false);
  assert.equal(pendingRefund.length,1);
  for (const {session_id,leg_id,item,transaction_id} of pendingRefund) {
    const request = await finance(f.admin,'refund_request',{ leg_id, amount_minor: item.refund_minor });
    await finance(f.reader,'refund_approve',{ id: request.id });
    await post({session_id,leg_id,operation:'refund',request_key:randomUUID(),actor_id:f.admin,refund_id:request.id},item,transaction_id,false);
  }
  async function post(payload,item,transaction_id,decline) {
    const {session_id,leg_id}=payload;
    const refund=payload.operation==='refund';
    const { id } = await service('prepare', payload);
    const { lease } = await service('claim', { session_id, id });
    const handoff = await service('handoff', { session_id, id, lease });
    assert.equal(handoff.scope.processor_id, item.processor_id);
    assert.equal(handoff.scope.route_id, item.fund_id === fixtureId(44) ? fixtureId(24) : fixtureId(21));
    // Record the provider-side event before the result enters the SQL ledger.
    const amount_minor = refund ? item.refund_minor : item.amount_minor;
    const event_id = refund ? 'synthetic-refund-' + transaction_id : transaction_id;
    gateway.events.push({ kind: refund ? 'settled_refund' : decline ? 'decline' : 'settled_sale',
      event_id, transaction_id, order_id: refund ? null : handoff.order_reference,
      processor_id: handoff.scope.processor_id, currency: 'USD', amount_minor, posted_at: new Date().toISOString() });
    await service('complete', { session_id, id, lease, authoritative:true,
      status: refund ? 'refunded' : decline ? 'failed' : 'settled',
      ...(decline ? { category:'declined' } : { provider_reference:event_id, amount_minor, processor_id:item.processor_id, currency:'USD' }) });
  }
  await db.exec('reset role');
  const sql = await readFile(new URL('reconcile-ledger.sql', import.meta.url), 'utf8');
  assert.equal((await query(sql)).rows.length, 0);
  const exportSQL = await exportSql(plan);
  assert.equal((await query(exportSQL.replace('1376550','different-merchant'))).rows.length, 0);
  const { ledger } = (await query(exportSQL)).rows[0];
  assert.doesNotMatch(JSON.stringify(ledger), /example\.test|tokenization|capability|network_hash|lease|secret|"mid"|descriptor|settlement_reference/);
  // Current binding drift must invalidate its own legs, even for shared processors.
  for (const change of [
    "update private.payments_nmi_routes set proof_reference='wrong' where route_id=$1",
    "update private.nmi_giving_route_proofs set verified_at=null where route_id=$1",
    "update public.giving_processor_routes set external_processor_id='wrong' where id=$1",
  ]) {
    await db.exec('begin');
    await query(change,[fixtureId(21)]);
    const changed=(await query(exportSQL)).rows[0].ledger;
    assert.equal(changed.legs.filter(l=>!l.route_ok).length,9);
    assert.equal(reconcile(plan,gateway,changed).status,'HOLD');
    await db.exec('rollback');
  }
  await db.exec('begin');
  await query('update private.payment_ops_approvals set approved_by=requested_by where organization_id=$1',[org]);
  assert.equal(reconcile(plan,gateway,(await query(exportSQL)).rows[0].ledger).status,'HOLD');
  await db.exec('rollback');
  return { plan, gateway, ledger };
}

const fixture = await exercise().finally(() => db.close());
const run = ({plan,gateway,ledger}) => reconcile(plan,gateway,ledger);
const report = run(fixture);
assert.equal(report.status, 'MATCH', JSON.stringify(report.issues));
assert.deepEqual([report.legs,report.declines,report.ledger_entries,report.voids], [11,1,11,0]);
assert.deepEqual(Object.values(report.totals), ['25151','25151','1202','1202','23949','23949','0']);
assert.deepEqual(report.processors.map(x=>[x.name,x.sales,x.declines,x.refunds,x.gateway_sales,x.gateway_refunds,x.gateway_principal]),
  [['ccprocessora',8,1,1,'21441','1202','20239'],['ccprocessorb',2,0,0,'3710','0','3710']]);
assert.deepEqual(report.designations.map(x=>[x.name,x.sales,x.declines,x.refunds,x.gateway_sales,x.gateway_refunds,x.gateway_principal]),
  [['online',6,0,0,'18936','0','18936'],['youth',1,0,1,'1202','1202','0'],['kids',1,1,0,'1303','0','1303'],
   ['sowgo-outreach',2,0,0,'3710','0','3710']]);
assert.deepEqual(report.funds.map(x=>x.gateway_sales),['8936','1202','1303','3710','5000','5000']);
for(const row of [...report.processors,...report.designations,...report.funds]) assert.equal(row.difference,'0');
assert.equal(new Set(fixture.gateway.events.filter(e=>e.amount_minor==='5000').map(e=>e.transaction_id)).size,3);
console.log(JSON.stringify(report,null,2));

const mismatches = [
  x => x.gateway.events.pop(),
  x => x.ledger.movements.pop(),
  x => { x.gateway.events[0].amount_minor='732'; x.gateway.events[1].amount_minor='1100'; },
  x => x.ledger.legs[0].proof_reference='wrong-proof',
  x => x.gateway.events[0].processor_id='wrong-processor',
  x => x.gateway.events.find(e=>e.kind==='settled_refund').processor_id='ccprocessorb',
  x => x.gateway.events.find(e=>e.kind==='decline').processor_id='ccprocessorb',
  x => {
    const [a,b] = x.gateway.events.filter(e=>e.amount_minor==='5000');
    [a.order_id,b.order_id]=[b.order_id,a.order_id];
  },
  x => {
    const [a,b] = x.ledger.movements.filter(m=>m.amount_minor==='5000');
    [a.fund_id,b.fund_id]=[b.fund_id,a.fund_id];
  },
  x => {
    // A coherent but unauthorized remap in all three inputs must still fail.
    const route=x.plan.checkouts[1][1];
    const leg=x.ledger.legs.find(l=>l.fund_id===route.fund_id);
    route.processor_id=leg.processor_id='ccprocessorb';
    route.proof_reference=leg.proof_reference='DT-20261217-NMI-1376550-8548095';
    for(const e of x.gateway.events.filter(e=>e.transaction_id===leg.provider_reference)) e.processor_id='ccprocessorb';
  },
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
  x => x.gateway.events[0].mid='invented',
  x => x.gateway.events[0].fund_id=x.plan.checkouts[0][0].fund_id,
  x => x.gateway.events[0].kind='voided',
  x => x.gateway.events[1].order_id=x.gateway.events[0].order_id,
  x => {
    const [a,b] = x.gateway.events.filter(e=>e.amount_minor==='5000');
    b.event_id=b.transaction_id=a.event_id;
  },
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
