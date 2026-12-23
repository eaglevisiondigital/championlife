// Local PGlite only. Run the same public RPCs, ledger export and comparator as the hosted proof.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { nmiOrder } from '../backend-tests/migration-order.mjs';
import { cap, network, f } from '../backend-tests/nmi-execution-fixture.mjs';
import { exportSql, makePlan, reconcile } from './reconcile.mjs';
import { checkGatewayImport } from './gateway-import.cases.mjs';
import { checkMultipleRefunds } from './refund-receipt.cases.mjs';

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
  return routes;
}

async function openWindow() {
  assert.equal((await query("select private.gp_test_window('1376550',true) as status")).rows[0].status,'TEST_OPEN');
}

// Characterize the donor-visible receipt and immutable outbox independently of
// the financial MATCH. Only inspect the synthetic session, never the recipient.
async function receiptState(session_id,expectedLegs=1) {
  await role();
  const donor = await service('status', {session_id, capability_hash:cap});
  assert.equal(donor.legs.length,expectedLegs);
  await db.exec('reset role');
  const { rows } = await query(`
    select r.id, r.version, r.snapshot, o.id as outbox_id, o.state, r.snapshot=o.snapshot as same_snapshot,
        exists(select from public.giving_receipts gift join private.nmi_giving_receipt_outbox original
          on original.receipt_id=gift.id and original.organization_id=r.organization_id
          where gift.organization_id=r.organization_id and gift.session_id=r.session_id and gift.version=1
            and original.recipient=o.recipient and original.sender_identity=o.sender_identity) as same_envelope
      from public.giving_receipts r left join private.nmi_giving_receipt_outbox o
        on o.receipt_id=r.id and o.organization_id=r.organization_id
      where r.organization_id=$1 and r.session_id=$2 order by r.version`, [org,session_id]);
  return {status:donor.status, leg:donor.legs[0].status, receipt:donor.receipt, rows};
}

function checkRefund(before, after, item, leg_id, receipts) {
  const remaining = String(BigInt(item.amount_minor)-BigInt(item.refund_minor));
  const status = remaining==='0' ? 'refunded' : 'partially_refunded';
  assert.equal(before.leg,'settled');
  assert.equal(before.status,'success');
  assert.equal(before.receipt.session_status,'completed');
  assert.equal(before.receipt.currency,item.currency);
  assert.equal(before.receipt.total_minor,item.amount_minor);
  assert.equal(before.receipt.delivery,'held');
  assert.equal(before.rows.length,1);
  assert.equal(before.rows[0].version,1);
  assert.ok(before.rows[0].outbox_id && before.rows[0].same_snapshot);
  assert.equal(before.rows[0].state,'held');
  if (receipts==='baseline') {
    // Reproduce the defect at 5c9de12. Only the leg changes.
    assert.deepEqual(after,{...before,leg:status});
    return;
  }
  assert.equal(after.leg,status);
  assert.equal(after.rows.length,2);
  assert.deepEqual(after.rows[0],before.rows[0]);
  const updated = after.rows[1];
  assert.equal(updated.version,2);
  assert.ok(updated.outbox_id && updated.same_snapshot && updated.same_envelope);
  assert.notEqual(updated.outbox_id,before.rows[0].outbox_id);
  assert.equal(updated.state,'held');
  assert.deepEqual(updated.snapshot,after.receipt);
  assert.equal(after.receipt.session_status,status);
  assert.equal(after.receipt.delivery,'held');
  assert.equal(after.receipt.currency,item.currency);
  assert.equal(after.receipt.original_minor,item.amount_minor);
  assert.equal(after.receipt.refunded_minor,item.refund_minor);
  assert.equal(after.receipt.adjustment_minor,item.refund_minor);
  assert.equal(after.receipt.total_minor,remaining);
  assert.equal(after.receipt.funds.length,1);
  const [fund] = after.receipt.funds;
  assert.equal(fund.leg_id,leg_id);
  assert.equal(fund.fund,before.receipt.funds[0].fund);
  assert.equal(fund.tax_eligible,before.receipt.funds[0].tax_eligible);
  assert.equal(fund.original_minor,item.amount_minor);
  assert.equal(fund.refunded_minor,item.refund_minor);
  assert.equal(fund.amount_minor,remaining);
}

// Item 10, simulate the SQL input downstream of signature verification.
// A new event must reach the late result guard. Rejecting a duplicate on
// ingress alone would miss this case.
async function checkLateSale(session_id, transaction_id, item, after) {
  const postings = async () => (await query(`select id, original_id, kind, amount_minor, currency
    from public.giving_ledger where organization_id=$1 and session_id=$2 order by id`,[org,session_id])).rows;
  const original = await postings();
  assert.equal(original.length,2);
  const event = {gateway_id:fixtureId('1f'),event_id:randomUUID(),digest:'a'.repeat(64),
    merchant_reference:'1376550',processor_id:item.processor_id,provider_reference:transaction_id,
    kind:'transaction',status:'settled'};
  await role();
  const {lookup_id:id,financial_posting} = await service('webhook',event);
  assert.ok(id);
  assert.equal(financial_posting,false);
  assert.equal((await service('webhook',event)).duplicate,true);
  const {lease} = await service('claim',{session_id,id});
  const handoff = await service('handoff',{session_id,id,lease});
  assert.equal(handoff.recovery_operation,'sale');
  await service('complete',{session_id,id,lease,authoritative:true,status:'settled',
    provider_reference:transaction_id,amount_minor:item.amount_minor,
    currency:item.currency,processor_id:item.processor_id});
  assert.deepEqual(await receiptState(session_id),after);
  assert.deepEqual(await postings(),original);
  assert.equal((await query(`select id from public.giving_audit where organization_id=$1
    and subject_id=$2 and action='nmi.operation.late_ignored'`,[org,id])).rows.length,1);
}

async function exercise(routes, matrix, receipts) {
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
  if (receipts) {
    const check = await readFile(new URL('window-status.sql',import.meta.url),'utf8');
    assert.deepEqual((await query(check)).rows,[
      {ready_before_entry:false,staged_held:false,closed_after_open:true},
    ]);
  }
  await role();
  assert.equal((await service('form',{form_id:plan.form_id})).available,false);
  for (const {session_id,leg_id,item,transaction_id} of adjustments) {
    const before = receipts && await receiptState(session_id);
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
    if (receipts) {
      const after = await receiptState(session_id);
      if (operation==='refund') {
        checkRefund(before,after,item,leg_id,receipts);
        await checkLateSale(session_id,transaction_id,item,after);
      } else {
        assert.deepEqual(before,{status:'pending',leg:'authorized',receipt:null,rows:[]});
        assert.deepEqual(after,{...before,leg:'voided'});
      }
    }
  }
  async function post(payload,item,transaction_id,decline) {
    const {session_id,operation}=payload;
    const currency=item.currency ?? 'USD';
    let id;
    if (receipts && operation==='sale') {
      const order = await service('prepare_order',{...payload,save_method:false});
      assert.equal(order.attempts.length,1);
      assert.equal(order.attempts[0].leg_id,payload.leg_id);
      id = order.attempts[0].id;
    } else {
      ({id} = await service('prepare', payload));
    }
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
    const result = { session_id, id, lease, authoritative:true, status,
      ...(decline ? { category:'declined' } : { provider_reference:event_id, amount_minor, processor_id:item.processor_id, currency }) };
    await service('complete',result);
    if (receipts && ['refund','void'].includes(operation)) {
      // Replay cannot create a second adjustment, receipt or outbox entry.
      await db.exec('savepoint duplicate_result');
      await assert.rejects(service('complete',result),/Outcome lease unavailable/);
      await db.exec('rollback to duplicate_result; release duplicate_result');
    }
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
    assert.equal(adjustments.length,receipts ? 6 : 4);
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
    assert.equal(drifted.attempts.filter(x=>!x.confirmed).length,adjustments.length);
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

async function checkGeneralFund(routes) {
  const code = '8a7f8c3e-01b5-455d-87f6-fc6c0d1d8e0a';
  const mode = 'synthetic_fixture';
  const start_at = '2026-12-22T10:00:00.000Z', end_at = '2026-12-22T11:00:00.000Z';
  // Independent of the comparator and the export. Both accounting numbers
  // and exact ledger codes must resolve to the same TEST record.
  const {funds}=JSON.parse(await readFile(new URL('target.json',import.meta.url),'utf8'));
  const expected=[
    {id:fixtureId(47),code:null,label:'Where Most Needed',slug:code,dest:31},
    ...funds.map((f,i)=>({...f, code:f.code||null, dest:[31,31,34,34,31,33,32,34,34][i],
      slug:['general-offering','tithe','outreach-monthly-partner','outreach-one-time-offering',
        'guest-minister','kids','youth','st-thomas-mission-trip','greece-lebanon-trip'][i]})),
  ];
  assert.equal(expected.length,10);
  assert.deepEqual(funds.map(f=>f.label),['General Offering','Tithe','SowGo Outreach Monthly Partner',
    'SowGo Outreach One Time','Guest Minister','Champion Kids','Champion Youth','St Thomas Missions Payments',
    'Support for Greece/Lebanon Trip']);
  const matrix=['USD','CAD'].flatMap(currency=>expected.map((f,i)=>({
    currency,lines:[line(currency==='USD' && f.code ? f.code : f.slug,String(500+i))],
  })));
  const plan = makePlan(routes,start_at,end_at,mode,matrix);
  const scope = {merchant_id:'1376550',start_at,end_at,complete:true};
  const gateway = {...scope,mode,test_mode:true,events:[]};
  const ledger = {...scope,organization_id:org,gateway_id:fixtureId('1f'),sessions:[],legs:[],movements:[],attempts:[]};
  // Construct independent evidence. The expected TEST processor and fund ID
  // must not come from the plan under test.
  const sql=await exportSql(plan);
  const bindings=(await query(sql.split('), sessions as (')[0]+') select * from bindings')).rows;
  assert.equal(bindings.length,14);
  for (const currency of ['USD','CAD']) for (const [i,fund] of expected.entries()) {
    const session_id=randomUUID(), leg_id=randomUUID(), line_id=randomUUID(), order_id=randomUUID();
    const transaction_id='synthetic-general-'+currency+'-'+i;
    const amount_minor=String(500+i), fund_id=fund.id;
    const processor_id=fund.dest===34 ? 'ccprocessorb' : 'ccprocessora';
    const proof_reference='DT-20261217-NMI-1376550-'+(fund.dest===34 ? '8548095' : '8548094');
    assert.deepEqual(bindings.find(b=>b.fund_id===fund_id), {
      fund_id,code:fund.slug,accounting_code:fund.code ?? '',name:fund.label,
      purpose:({31:'online',32:'youth',33:'kids',34:'sowgo-outreach'})[fund.dest],
      destination:fixtureId(fund.dest),route_id:fixtureId(fund.dest===34 ? 24 : 21),processor_id,proof_reference,
    });
    gateway.events.push({kind:'settled_sale',event_id:transaction_id,transaction_id,order_id,processor_id,
      currency,amount_minor,posted_at:'2026-12-22T10:30:00.000Z'});
    ledger.sessions.push({id:session_id,form_id:fixtureId(11),currency,intended_minor:amount_minor,status:'completed',closed:true});
    ledger.legs.push({id:leg_id,session_id,currency,status:'settled',amount_minor,provider_reference:transaction_id,
      line_id,fund_id,processor_id,proof_reference,route_ok:true});
    ledger.attempts.push({id:order_id,leg_id,operation:'sale',state:'completed',amount_minor,
      provider_reference:transaction_id,refund_reference:null,confirmed:true});
    ledger.movements.push({id:randomUUID(),session_id,leg_id,line_id,original_id:null,kind:'gift',
      fund_id,currency,amount_minor,valid:true});
  }
  const result = reconcile(plan,gateway,ledger,matrix);
  assert.equal(result.status,'MATCH',JSON.stringify(result.issues));
  for (const currency of ['USD','CAD']) {
    const {funds,designations,processors}=result.by_currency[currency];
    assert.equal(funds.filter(f=>f.accounting_code).length,8);
    for (const [i,f] of expected.entries()) {
      const row=funds.find(r=>r.fund_id===f.id);
      assert.deepEqual([row.accounting_code,row.label,row.gateway_sales,row.ledger_gifts,row.difference],
        [f.code,f.label,String(500+i),String(500+i),'0']);
    }
    assert.equal(funds.find(f=>f.name==='online').gateway_sales,'0');
    const designation = {31:'Online',32:'Champion Youth',33:'Champion Kids',34:'SowGo Outreach'};
    for(const {dest,id} of expected) {
      const row=funds.find(r=>r.fund_id===id);
      assert.deepEqual([row.destination_id,row.designation,row.processor_id],
        [fixtureId(dest),designation[dest],dest===34?'ccprocessorb':'ccprocessora']);
    }
    assert.deepEqual(designations.map(r=>[r.designation,r.gateway_sales]),
      [['Online','2008'],['Champion Youth','507'],['Champion Kids','506'],['SowGo Outreach','2024']]);
    assert.deepEqual(processors.map(p=>p.gateway_sales),['3021','2024']);
  }
  // Reject same-processor swaps, a stale default, altered route proofs,
  // and an invalid SQL route even when both currencies still balance.
  for (const [i,target] of [[0,fixtureId(41)],[0,expected[1].id],[1,fixtureId(47)],[1,expected[2].id],[3,expected[4].id],
    [6,expected[7].id],[7,expected[6].id],[6,expected[1].id],[7,expected[1].id],[8,expected[1].id],[9,expected[1].id],[9,expected[8].id]]) {
    const misposted=structuredClone(ledger);
    misposted.legs[i].fund_id=misposted.movements[i].fund_id=target;
    assert.equal(reconcile(plan,gateway,misposted,matrix).status,'HOLD');
  }
  for (const change of [l=>l.legs[3].proof_reference=routes.online.proof_reference,l=>l.legs[1].route_ok=false]) {
    const altered=structuredClone(ledger);
    change(altered);
    assert.equal(reconcile(plan,gateway,altered,matrix).status,'HOLD');
  }
  const wrongRoute=structuredClone(gateway);
  wrongRoute.events[0].processor_id='ccprocessorb';
  assert.equal(reconcile(plan,wrongRoute,ledger,matrix).status,'HOLD');
  // Even identical gateway and ledger amounts under A cannot establish a valid Outreach trip gift.
  for (const currency of ['USD','CAD']) for (const fund of [expected[8],expected[9]]) {
    const churchOnly=structuredClone({gateway,ledger});
    const outreachTrip=churchOnly.ledger.legs.find(l=>l.currency===currency && l.fund_id===fund.id);
    Object.assign(outreachTrip,routes.online);
    churchOnly.gateway.events.find(e=>e.transaction_id===outreachTrip.provider_reference).processor_id='ccprocessora';
    assert.equal(reconcile(plan,churchOnly.gateway,churchOnly.ledger,matrix).status,'HOLD');
  }
  console.log('PASS 1214 Champion Kids and 1215 Champion Youth kept separate on TEST A. USD/CAD 4144 and Greece/Lebanon require SowGo TEST B. Swaps and church misroutes held.');
  const lines=expected.map(f=>line(f.slug,'500'));
  const checkout = lines => makePlan(routes,start_at,end_at,mode,[{currency:'USD',lines}]);
  assert.equal(checkout(lines.slice(1)).checkouts[0].length,9);
  assert.throws(()=>checkout(lines),/Invalid checkout currency or lines/);
  for (const f of expected.filter(f=>f.code))
    assert.throws(()=>checkout([line(f.code,'500'),line(f.slug,'500')]),/duplicate fund/);
  for (const obsolete of ['21134','7112']) assert.throws(()=>checkout([line(obsolete,'500')]),/Unknown/);
  console.log('PASS eight accounting codes, slugs, SQL fund/destination and route pins, both currencies. Where Most Needed separate, aliases deduplicated, nine distinct lines, trip stays unassigned on TEST B.');
}

// Exercise the current SQL stack while preserving both original per-leg
// fixtures below. All DDL and synthetic operations roll back together.
async function currentAdjustments(routes, receipts) {
  await db.exec('begin');
  for (const file of ['monthly.sql','orders.sql','reports.sql'])
    await db.exec(await readFile(new URL(file,import.meta.url),'utf8'));
  if (receipts==='candidate') {
    const patch = await readFile(new URL('refund-receipt.sql',import.meta.url),'utf8');
    await db.exec(patch);
    await db.exec('savepoint repeated_install');
    await assert.rejects(db.exec(patch),/Expected unused, held TEST/);
    await db.exec('rollback to repeated_install; release repeated_install');
  }
  await openWindow();
  if (receipts==='candidate')
    await checkMultipleRefunds({db,service,finance,role,fixtureId,receiptState});
  const matrix = ['USD','CAD'].flatMap(currency=>[
    {currency,lines:[line('youth','1202','sale','1202')]},
    {currency,lines:[line('sowgo-outreach','731','sale','227')]},
    {currency,lines:[line('kids','827','void')]},
  ]);
  const current = await exercise(routes,matrix,receipts);
  const entries=(await query("select private.gp_test_report_data() as data")).rows[0].data.entries;
  for(const currency of ['USD','CAD']){
    const movements=entries.filter(e=>e.currency===currency);
    assert.equal(movements.length,4);
    assert.ok(movements.every(e=>e.settlement_verified),JSON.stringify(movements));
    assert.equal(movements.reduce((n,e)=>n+BigInt(e.amount_minor),0n),504n);
  }
  console.log('PASS dashboard net matches settled sales and approved refunds per currency. Voids excluded.');
  const report = run(current);
  assert.equal(report.status,'MATCH',JSON.stringify(report.issues));
  assert.equal(report.legs,6);
  for (const currency of ['USD','CAD']) {
    const {totals} = report.by_currency[currency];
    assert.deepEqual([totals.sales,totals.refunds,totals.voids],[2,2,1]);
    assert.deepEqual([totals.gateway_sales,totals.gateway_refunds,totals.gateway_voids],['1933','1429','827']);
    assert.deepEqual([totals.ledger_principal,totals.difference,totals.void_difference],['504','0','0']);
    const leg = current.ledger.legs.find(l=>l.currency===currency && l.status==='voided');
    assert.ok(leg);
    assert.equal(current.ledger.movements.filter(m=>m.leg_id===leg.id).length,0);
  }
  await db.exec('rollback');
  console.log('PASS',receipts,'USD and CAD each matched two sales, full and partial refunds and one unposted void after verified closure.',
    'Rejected duplicate completions. Late settlement ignored, receipts and postings unchanged.');
  if (receipts==='baseline') {
    console.log('OFFLINE GAP at 5c9de12, items 7/11: refunds still show success and the original completed receipt, one held outbox row. Voided leg still shows pending, no receipt or outbox.');
  } else {
    console.log('PASS local candidate only: preserved original, version 2 full and partial refund receipts with held outbox. No receipt for voids. No delivery attempted.');
  }
}

let mixed, fixture;
try {
  const routes=await bootstrap();
  await checkGeneralFund(routes);
  await currentAdjustments(routes,'baseline');
  await currentAdjustments(routes,'candidate');
  await openWindow();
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
assert.deepEqual(report.funds.map(x=>x.gateway_sales),
  ['8936','1202','1303','3710','5000','5000','0','0','0','0','0','0','0','0']);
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

const imported = await checkGatewayImport(mixed);
if (process.argv[2] === '--fixtures') {
  const root = process.argv[3];
  for (const [dir, data] of [[root,fixture],[join(root,'mixed'),mixed]]) {
    await mkdir(dir,{mode:0o700});
    for (const [name,rows] of Object.entries(data))
      await writeFile(join(dir,name+'.json'),JSON.stringify(rows,null,2)+'\n',{mode:0o600,flag:'wx'});
  }
  for (const [group,{csv,...data}] of Object.entries(imported)) {
    const dir=join(root,'import-'+group);
    await mkdir(dir,{mode:0o700});
    await writeFile(join(dir,'actions.csv'),csv,{mode:0o600,flag:'wx'});
    for (const [name,value] of Object.entries(data))
      await writeFile(join(dir,name+'.json'),JSON.stringify(value,null,2)+'\n',{mode:0o600,flag:'wx'});
  }
}
