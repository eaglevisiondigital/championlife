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
    request_key: randomUUID(), reason: 'SYNTHETIC supervised adjustment', ...payload,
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
  for (const file of ['stage-test.sql','late-webhook.sql','test-bindings.sql','shared-test.sql','test-currencies.sql'])
    await db.exec(await readFile(new URL(file,import.meta.url),'utf8'));
  const routes=JSON.parse(await readFile(new URL('owner-routes.template.json',import.meta.url),'utf8'));
  const staged=await query("select private.gp_stage_test_merchant('1376550',$1,$2) as status",
    [routes,'PGLITE-NONKEY-FORSQL-MOCKUP']);
  assert.equal(staged.rows[0].status,'STAGED_HELD');
  await db.exec(`
    insert into organization_staff_directory(organization_id,user_id,display_name)
      values('${org}','${f.admin}','Synthetic initiator'),('${org}','${f.reader}','Synthetic approver');
    insert into organization_staff_permissions(organization_id,user_id,permission)
      select '${org}','${f.admin}',k from unnest(array['payments.view','payments.manage','payments.refund.request','payments.refund.execute','payments.void.request','payments.void.execute','finance.read','finance.gifts.read','finance.refunds.manage'])k;
    insert into organization_staff_permissions(organization_id,user_id,permission)
      values('${org}','${f.reader}','payments.view'),('${org}','${f.reader}','payments.refund.approve'),
          ('${org}','${f.reader}','payments.void.approve');
  `);
  assert.equal((await query("select private.gp_test_window('1376550',true) as status")).rows[0].status,'TEST_OPEN');
  return routes;
}

async function exercise(routes, matrix) {
  const now = new Date();
  const scope = { mode: 'synthetic_fixture', merchant_id: '1376550',
    start_at: new Date(now.getTime()-60000).toISOString(), end_at: new Date(now.getTime()+120000).toISOString() };
  const plan = makePlan(routes, scope.start_at, scope.end_at, scope.mode, matrix);
  assert.deepEqual(makePlan(routes, scope.start_at, scope.end_at,'nmi_test',matrix).checkouts, plan.checkouts);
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
  const adjustments=[];
  for (const [i, lines] of plan.checkouts.entries()) {
    const { session_id, legs } = await service('create', { form_id: plan.form_id, request_key: randomUUID(),
      capability_hash: cap, network_hash: network, receipt_email: 'synthetic-' + i + '@example.test',
      currency: lines[0].currency ?? 'USD', frequency: 'once', lines: lines.map(({fund_id,amount_minor}) => ({fund_id,amount_minor})) });
    assert.equal(legs.length, lines.length);
    for (const item of lines) {
      const leg_id = legs.find(l => l.fund_id === item.fund_id).id;
      const decline = item.result === 'decline';
      const transaction_id = 'synthetic-txn-' + (gateway.events.length + 1);
      const voided = item.result === 'void';
      if(voided || item.refund_minor!=='0') adjustments.push({session_id,leg_id,item,transaction_id});
      const payload={session_id,leg_id,operation:voided?'authorize':'sale',request_key:randomUUID(),capability_hash:cap};
      await post(payload,item,transaction_id,decline);
    }
  }
  await db.exec('reset role');
  assert.equal((await query("select private.gp_test_window('1376550',false) as status")).rows[0].status,'HELD');
  await role();
  assert.equal((await service('form',{form_id:plan.form_id})).available,false);
  for (const {session_id,leg_id,item,transaction_id} of adjustments) {
    // PGlite only. The local policy permits adjustments in one currency at a time.
    if (matrix) {
      await db.exec('reset role');
      await query(`insert into private.payment_ops_policy(organization_id,currency) values ($1,$2)
        on conflict(organization_id) do update set currency=excluded.currency`, [org,item.currency]);
    }
    const operation = item.result === 'void' ? 'void' : 'refund';
    const amount_minor = operation === 'void' ? item.amount_minor : item.refund_minor;
    const request = await finance(f.admin,operation+'_request',{ leg_id, amount_minor });
    await finance(f.reader,operation+'_approve',{ id: request.id });
    await post({session_id,leg_id,operation,request_key:randomUUID(),actor_id:f.admin,refund_id:request.id},item,transaction_id,false);
  }
  async function post(payload,item,transaction_id,decline) {
    const {session_id,operation}=payload;
    const currency=item.currency ?? 'USD';
    const { id } = await service('prepare', payload);
    const { lease } = await service('claim', { session_id, id });
    const handoff = await service('handoff', { session_id, id, lease });
    assert.equal(handoff.scope.processor_id, item.processor_id);
    assert.equal(handoff.scope.currency,currency);
    assert.equal(handoff.scope.route_id, item.fund_id === fixtureId(44) ? fixtureId(24) : fixtureId(21));
    // Record the provider-side event before the result enters the SQL ledger.
    const amount_minor = operation === 'refund' ? item.refund_minor : item.amount_minor;
    const event_id = operation === 'refund' ? 'synthetic-refund-' + transaction_id :
      operation === 'void' && currency === 'CAD' ? 'synthetic-void-' + transaction_id : transaction_id;
    const status = { sale:decline?'failed':'settled', refund:'refunded', authorize:'authorized', void:'voided' }[operation];
    const kind = { settled:'settled_sale', refunded:'settled_refund', failed:'decline' }[status] ?? status;
    gateway.events.push({ kind, event_id, transaction_id,
      order_id: ['refund','void'].includes(operation) ? null : handoff.order_reference,
      processor_id: handoff.scope.processor_id, currency, amount_minor, posted_at: new Date().toISOString() });
    await service('complete', { session_id, id, lease, authoritative:true, status,
      ...(decline ? { category:'declined' } : { provider_reference:event_id, amount_minor, processor_id:item.processor_id, currency }) });
  }
  await db.exec('reset role');
  const sql = await readFile(new URL('reconcile-ledger.sql', import.meta.url), 'utf8');
  assert.equal((await query(sql)).rows.length, 0);
  const exportSQL = await exportSql(plan);
  assert.equal((await query(exportSQL.replace('1376550','different-merchant'))).rows.length, 0);
  const { ledger } = (await query(exportSQL)).rows[0];
  assert.doesNotMatch(JSON.stringify(ledger), /example\.test|tokenization|capability|network_hash|lease|secret|"mid"|descriptor|settlement_reference/);
  if (matrix) {
    // A void and its approval are required, even with no gift ledger rows.
    await db.exec('savepoint void_evidence');
    await query(`update private.payment_ops_approvals set approved_by=requested_by
      where refund_id in (select id from public.giving_refunds where kind='void')`);
    const changed=(await query(exportSQL)).rows[0].ledger;
    assert.equal(changed.attempts.filter(x=>x.operation==='void' && !x.confirmed).length,2);
    assert.equal(reconcile(plan,gateway,changed,matrix).status,'HOLD');
    await db.exec('rollback to void_evidence');
    await query(`update private.payment_ops_approvals set route_snapshot='{}'::jsonb
      where organization_id=$1`, [org]);
    const drifted=(await query(exportSQL)).rows[0].ledger;
    assert.equal(drifted.attempts.filter(x=>!x.confirmed).length,4);
    assert.equal(reconcile(plan,gateway,drifted,matrix).status,'HOLD');
    await db.exec('rollback to void_evidence');
    await query('update private.nmi_giving_forms set enabled=true where id=$1',[plan.form_id]);
    const partial=(await query(exportSQL)).rows[0].ledger;
    assert.equal(partial.complete,false);
    assert.throws(()=>reconcile(plan,gateway,partial,matrix), /incomplete exports/);
    await db.exec('rollback to void_evidence');
    return { plan, gateway, ledger, matrix };
  }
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
    assert.equal(changed.complete,false);
    assert.throws(()=>reconcile(plan,gateway,changed), /incomplete exports/);
    await db.exec('rollback');
  }
  await db.exec('begin');
  await query('update private.payment_ops_approvals set approved_by=requested_by where organization_id=$1',[org]);
  assert.equal(reconcile(plan,gateway,(await query(exportSQL)).rows[0].ledger).status,'HOLD');
  await db.exec('rollback');
  return { plan, gateway, ledger };
}

// Equal orders in both currencies, including a full refund and an authorization
// void on each rail. Roll back the mixed run before the legacy rehearsal.
const line = (fund, amount_minor, result='sale', refund_minor='0') =>
  ({fund, amount_minor, result, refund_minor});
const dual = ['USD','CAD'].flatMap(currency => [
  {currency, lines:[line('online','731'),line('sowgo-outreach',currency==='USD'?'551':'661')]},
  {currency, lines:[line('youth','1202','sale','1202')]},
  {currency, lines:[line('kids','827','void')]},
  {currency, lines:[line('kids','75','decline')]},
]);
const run = ({plan,gateway,ledger,matrix}) => reconcile(plan,gateway,ledger,matrix);
let mixed, fixture;
try {
  const routes=await bootstrap();
  await db.exec('begin');
  mixed=await exercise(routes,dual);
  await db.exec('rollback');
  fixture=await exercise(routes);
} finally { await db.close(); }
const report = run(fixture);
assert.equal(report.status, 'MATCH', JSON.stringify(report.issues));
assert.deepEqual([report.legs,report.declines,report.ledger_entries,report.voids], [11,1,11,0]);
assert.deepEqual(['gateway_sales','ledger_gifts','gateway_refunds','ledger_refunds',
  'gateway_principal','ledger_principal','difference'].map(k=>report.totals[k]),
  ['25151','25151','1202','1202','23949','23949','0']);

assert.deepEqual(report.processors.map(x=>[x.name,x.sales,x.declines,x.refunds,x.gateway_sales,x.gateway_refunds,x.gateway_principal]),
  [['ccprocessora',8,1,1,'21441','1202','20239'],['ccprocessorb',2,0,0,'3710','0','3710']]);
assert.deepEqual(report.designations.map(x=>[x.name,x.sales,x.declines,x.refunds,x.gateway_sales,x.gateway_refunds,x.gateway_principal]),
  [['online',6,0,0,'18936','0','18936'],['youth',1,0,1,'1202','1202','0'],['kids',1,1,0,'1303','0','1303'],
   ['sowgo-outreach',2,0,0,'3710','0','3710']]);
assert.deepEqual(report.funds.map(x=>x.gateway_sales),['8936','1202','1303','3710','5000','5000']);
for(const row of [...report.processors,...report.designations,...report.funds]) assert.equal(row.difference,'0');
assert.equal(new Set(fixture.gateway.events.filter(e=>e.amount_minor==='5000').map(e=>e.transaction_id)).size,3);
console.log('PASS original USD matrix, 11 legs and zero variance.');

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

// Exact amounts in cents, including same-size gifts on the same processor.
// Never net a CAD discrepancy against its inverse in USD.
const both = run(mixed);
assert.equal(both.status, 'MATCH', JSON.stringify(both.issues));
assert.equal(both.voids, 2);
assert(!Object.hasOwn(both,'totals') && !Object.hasOwn(both,'currency'));
assert.deepEqual(Object.keys(both.by_currency), ['USD','CAD']);
for (const [currency, gross, net] of [['USD','2484','1282'], ['CAD','2594','1392']]) {
  const {totals, designations, processors, funds} = both.by_currency[currency];
  assert.deepEqual([totals.sales,totals.refunds,totals.declines,totals.voids], [3,1,1,1]);
  assert.deepEqual([totals.ledger_gift_count,totals.ledger_refund_count,totals.platform_void_count], [3,1,1]);
  assert.deepEqual([totals.gateway_sales, totals.ledger_gifts, totals.gateway_refunds, totals.ledger_refunds],
    [gross,gross,'1202','1202']);
  assert.deepEqual([totals.gateway_voids, totals.platform_voids], ['827','827']);
  assert.deepEqual([totals.gateway_principal,totals.ledger_principal], [net,net]);
  for (const group of [totals,...designations,...processors,...funds]) {
    assert.equal(group.currency,currency);
    assert.equal(group.difference,'0');
  }
  assert.equal(processors[0].platform_voids,'827');
  assert.equal(processors[1].gateway_voids,'0');
  assert.equal(designations.find(d=>d.name==='kids').gateway_principal,'0');
  assert.equal(funds.find(f=>f.name==='kids').voids,1);
  const single=structuredClone(mixed);
  const inCurrency=row=>row.currency===currency;
  single.matrix=single.matrix.filter(inCurrency);
  single.plan.checkouts=single.plan.checkouts.filter(lines=>inCurrency(lines[0]));
  single.gateway.events=single.gateway.events.filter(inCurrency);
  for (const key of ['sessions','legs','movements']) single.ledger[key]=single.ledger[key].filter(inCurrency);
  single.ledger.attempts=single.ledger.attempts.filter(a=>single.ledger.legs.some(l=>l.id===a.leg_id));
  const result=run(single);
  assert.equal(result.status,'MATCH');
  assert.equal(result.currency,currency);
  assert.deepEqual(result.totals,totals);
}
const event = (x,kind,currency='CAD') => x.gateway.events.find(e=>e.kind===kind && e.currency===currency);
const voidLeg = x => x.ledger.legs.find(l=>l.currency==='CAD' && l.status==='voided');
const voidOp = x => x.ledger.attempts.find(a=>a.operation==='void' && a.leg_id===voidLeg(x).id);
const voidSession = x => x.ledger.sessions.find(s=>s.id===voidLeg(x).session_id);
assert.equal(voidSession(mixed).status,'pending');
assert.equal(voidSession(mixed).closed,true);
assert.equal(event(mixed,'voided','USD').event_id,event(mixed,'authorized','USD').transaction_id);
assert.notEqual(event(mixed,'voided').event_id,event(mixed,'authorized').transaction_id);
const reversed=structuredClone(mixed);
reversed.gateway.events.reverse();
assert.deepEqual(run(reversed),both);
const dualHolds = [
  x => { // Identical gross sales by currency, but the original orders no longer agree.
    const a=event(x,'settled_sale','USD'), b=event(x,'settled_sale');
    assert.equal(a.amount_minor,b.amount_minor);
    [a.currency,b.currency]=[b.currency,a.currency];
  },
  x => { // Both net to zero if incorrectly combined.
    event(x,'settled_sale','USD').amount_minor='730';
    event(x,'settled_sale').amount_minor='732';
    const {USD,CAD}=run(x).by_currency;
    assert.equal(USD.totals.difference,'1');
    assert.equal(CAD.totals.difference,'-1');
  },
  x => x.ledger.sessions.find(s=>s.currency==='CAD').currency='USD',
  x => x.ledger.legs.find(l=>l.currency==='CAD').currency='USD',
  x => x.ledger.movements.find(m=>m.currency==='CAD').currency='USD',
  x => x.ledger.movements.find(m=>m.kind==='refund' && m.currency==='CAD').currency='USD',
  x => event(x,'settled_refund').currency='USD',
  x => event(x,'decline').currency='USD',
  x => event(x,'authorized').currency='USD',
  x => event(x,'voided').currency='USD',
  x => {
    event(x,'voided').amount_minor='826';
    const {totals}=run(x).by_currency.CAD;
    assert.equal(totals.void_difference,'1');
    assert.equal(totals.difference,'0');
  },
  x => event(x,'voided').processor_id='ccprocessorb',
  x => event(x,'voided').transaction_id='synthetic-wrong-auth',
  x => event(x,'voided').posted_at=x.plan.start_at,
  x => event(x,'authorized').kind='settled_sale',
  x => x.gateway.events=x.gateway.events.filter(e=>e.kind!=='voided'),
  x => x.gateway.events=x.gateway.events.filter(e=>e.kind!=='authorized'),
  x => voidOp(x).confirmed=false,
  x => voidOp(x).state='review',
  x => voidOp(x).amount_minor='826',
  x => voidOp(x).refund_reference='synthetic-wrong-void',
  x => voidSession(x).closed=false,
  x => voidLeg(x).status='authorized',
  x => x.ledger.legs.find(l=>l.status==='settled').status='captured',
  x => x.ledger.attempts=x.ledger.attempts.filter(a=>a.operation!=='void'),
  x => x.ledger.attempts.push({...voidOp(x),id:randomUUID()}),
  x => { // A gift on a voided authorization is always an error.
    const l=voidLeg(x);
    x.ledger.movements.push({id:randomUUID(),session_id:l.session_id,leg_id:l.id,line_id:l.line_id,
      original_id:null,kind:'gift',fund_id:l.fund_id,currency:l.currency,amount_minor:l.amount_minor,valid:true});
  },
  x => { // Removing a void coherently from all three inputs must still fail the independent plan.
    const {id,session_id}=voidLeg(x);
    x.ledger.attempts=x.ledger.attempts.filter(a=>a.leg_id!==id);
    x.ledger.sessions=x.ledger.sessions.filter(s=>s.id!==session_id);
    x.ledger.legs=x.ledger.legs.filter(l=>l.id!==id);
    x.gateway.events=x.gateway.events.filter(e=>e.currency!=='CAD' || !['authorized','voided'].includes(e.kind));
    x.plan.checkouts=x.plan.checkouts.filter(([l])=>l.currency!=='CAD'||l.result!=='void');
  },
];
for (const [i,mutate] of dualHolds.entries()) {
  const x=structuredClone(mixed);
  mutate(x);
  assert.equal(run(x).status,'HOLD','Dual-currency discrepancy '+(i+1));
}
const dualInvalid = [
  x => x.matrix[0].currency='EUR',
  x => x.matrix[2].lines[0].refund_minor='827',
  x => x.matrix[0].lines[1].fund='online',
  x => x.plan.checkouts[0][1].currency='CAD',
  x => x.gateway.events.push({...event(x,'voided','USD')}),
  x => x.gateway.events.push({...event(x,'voided'),event_id:'synthetic-extra-void'}),
  x => event(x,'voided').order_id=event(x,'authorized').order_id,
  x => event(x,'voided').kind='pending',
  x => delete x.matrix,
];
for (const mutate of dualInvalid) {
  const x=structuredClone(mixed);
  mutate(x);
  assert.throws(()=>run(x));
}
console.log('PASS mixed USD/CAD, refunds and two approved voids with zero postings,',
  dualHolds.length,'discrepancy holds and',dualInvalid.length,'invalid input refusals.');

if (process.argv[2] === '--fixtures') {
  const root = process.argv[3];
  for (const [dir, data] of [[root,fixture],[join(root,'mixed'),mixed]]) {
    await mkdir(dir,{mode:0o700});
    for (const [name,rows] of Object.entries(data))
      await writeFile(join(dir,name+'.json'),JSON.stringify(rows,null,2)+'\n',{mode:0o600,flag:'wx'});
  }
}
