// Requires the pinned private processor inventory, never a gateway key.
import assert from 'node:assert/strict';
import {exampleLines} from '../plan.mjs';
import {createCheckout} from './server.mjs';
import {fixture} from './fixture.mjs';

const {issued,routing,enable,query,db}=await fixture(process.argv[2]);
const gate={action:'availability'};
const orderView=(s,order)=>s.api({action:'status',order});
const held=r=>assert.equal(r.available,false);
const count=async(order,table='ledger')=>
  (await query('select count(*)::int as n from gp_split_test.'+table+' where order_id=$1',[order]))[0].n;
const success=state=>assert.equal(state.status,'settled');
try {
  const a=await issued();
  held(await a.api(gate));
  held(await a.api(a.approve));
  await enable();
  for (const invalid of [
    {origin:'https://other.invalid'},{cookie:''},{cookie:'__Host-gp-split='+a.cookie+'; __Host-gp-split='+a.cookie},
    {'content-type':'text/plain'},
  ]) held(await a.api(a.approve,invalid));
  held(await a.api('{"action":"reserve","action":"availability"}'));
  const drift=structuredClone(routing);
  drift.routes.Online=drift.routes.Youth;
  held(await (await createCheckout({...a.deps,routing:drift})(a.request(gate))).json());
  for (const mod of [
    {consent:false},{lines:[]},{lines:[...a.approve.lines,a.approve.lines[0]]},
    {currency:'CAD'},{currency:'EUR'},{lines:a.approve.lines.slice(1)},
    {lines:a.approve.lines.toReversed()},{processor:'Online'},{merchant:'1376550'},
    {lines:[{code:'1211',amount_minor:'101'},...a.approve.lines.slice(1)]},
    {lines:[{code:'7112',amount_minor:'100'},...a.approve.lines.slice(1)]},
    {lines:[{code:'1211',amount_minor:'100',processor:'proxy'},...a.approve.lines.slice(1)]},
  ]) held(await a.api({...a.approve,...mod}));
  for (const update of [
    'test_mode=false','query_access=false','step_zero=false','webhook_verified=false',
    'vault_create=false','dispatch_enabled=false',"observed_at=now()-interval '2 minutes'",
    "observed_at=now()+interval '2 minutes'",
    "processors=jsonb_set(processors,'{Youth,mid}','\"other\"')",
    "processors=jsonb_set(processors,'{Kids,reuseFrom}','[]')",
    "processors=jsonb_set(processors,'{Online,vaultCreate}','false')",
    "processors=jsonb_set(processors,'{SowGo,currencies}','[\"CAD\"]')",
  ]) {
    await query('update gp_split_test.controls set '+update);
    held(await a.api(gate));
    held(await a.api(a.approve));
    await enable();
  }
  assert.equal(a.seen.length,0);
  assert.equal(a.sales.length,0);
  assert.equal(await a.snapshot(),null);
  console.log('PASS held by default, host, session, body, route, grant, currency, Vault direction and stale or missing evidence. Zero secret reads.');

  for (const [currency,lines] of [
    ['USD',exampleLines(false)],['CAD',exampleLines(true)],
    ['USD',exampleLines(true).slice(0,3)],
    ['CAD',[{code:'1215',amount_minor:'151'},{code:'21131',amount_minor:'233'}]],
  ]) {
    const s=await issued(lines,currency);
    const results=await Promise.all([s.api(s.approve),s.api(s.approve)]);
    assert.equal(results.filter(r=>r.order).length,1);
    const {order}=results.find(r=>r.order);
    const payload={action:'submit',order,payment_token:'proof-'+crypto.randomUUID()};
    held(await s.api({...payload,lines}));
    held(await s.api({...payload,payment_token:'4000000000000000'}));
    held(await a.api(payload));
    assert.equal(s.sales.length,0);
    await Promise.all([s.api(payload),s.api({...payload,payment_token:'second-token-rejected'})]);
    success(await orderView(s,order));
    success(await s.api(payload));
    held(await s.api(s.approve));
    const {plan}=await s.snapshot();
    assert.equal(s.sales.length,lines.length);
    assert.equal(s.queries.length,lines.length);
    const ledger=await query('select * from gp_split_test.ledger where order_id=$1',[order]);
    assert.equal(ledger.length,lines.length);
    const first=s.sales[0];
    for(const [i,l] of plan.legs.entries()) {
      const sale=s.sales[i];
      const posted=ledger.find(x=>x.reference===l.reference);
      assert.equal(sale.processor_id,l.processor);
      assert.equal(sale.orderid,l.reference);
      assert.equal(sale.currency,currency);
      assert.equal(posted.transaction_id,sale.transaction);
      assert.equal(posted.mid,l.mid);
      assert.equal(posted.code,l.code);
      assert.equal(posted.amount_minor,l.amount_minor);
      assert.equal(s.queries[i].transaction_id,sale.transaction);
      assert.equal(s.queries[i].processor_id,l.processor);
      if (!i) {
        assert(sale.payment_token);
        assert.equal(sale.customer_vault,'add_customer');
      } else {
        assert(!sale.payment_token && !sale.customer_vault);
        assert.equal(sale.customer_vault_id,'synthetic-vault');
        assert.equal(sale.initial_transaction_id,first.transaction);
      }
    }
    assert.equal(new Set(s.sales.map(s=>s.transaction)).size,lines.length);
    assert.equal(new Set(s.sales.map(s=>s.orderid)).size,lines.length);
    const replay=await issued(lines,currency);
    const next=await replay.reserve();
    await replay.api({...next,payment_token:first.payment_token});
    assert.equal(replay.sales.length,0);
    assert.equal((await replay.snapshot()).started,false);
    console.log('PASS',currency,lines.length,'funds,',new Set(plan.legs.map(l=>l.processor)).size,
      'processors, one token,',lines.length-1,'Vault uses. Reserve and submit races, exact independent leg joins and token replay guard.');
  }
  {
    const s=await issued();
    s.flags.pending=true;
    const a=await s.reserve();
    assert.equal((await s.api(a)).status,'captured');
    assert.equal(await count(a.order),0);
    s.flags.pending=false;
    const {lines}=await s.snapshot();
    await query('update gp_split_test.controls set recovery_enabled=false');
    await assert.rejects(s.recover(a.order,lines[0].reference));
    assert.equal(s.queries.length,4);
    await enable();
    for (const l of lines) await s.recover(a.order,l.reference);
    success(await orderView(s,a.order));
    await assert.rejects(s.recover(a.order,lines[0].reference));
    assert.equal(await count(a.order),4);
    assert.equal(s.sales.length,4);
    console.log('PASS captures have no postings until subsequent independent settlement. Repeated recovery cannot repost.');
  }
  for (const [flags,attempts,postings,status] of [
    [{noVault:true},1,0,'review'],[{decline:0},1,0,'declined'],[{decline:1},2,1,'partial'],
    [{lost:0},1,0,'review'],[{lost:2},3,2,'partial'],[{wrong:1},2,1,'partial'],
    [{onLookup:async()=>query('update gp_split_test.controls set test_mode=false')},1,1,'partial'],
    [{onSale:async()=>query('update gp_split_test.controls set dispatch_enabled=false')},1,0,'review'],
  ]) {
    const s=await issued();
    Object.assign(s.flags,flags);
    const submit=await s.reserve();
    const result=await s.api(submit);
    assert.equal(result.status,status);
    assert.equal(s.sales.length,attempts);
    assert.equal(await count(submit.order),postings);
    await enable();
    const restarted=createCheckout(s.deps);
    assert.equal((await (await restarted(s.request(submit))).json()).status,status);
    if (flags.lost!==undefined || flags.wrong!==undefined) {
      const last=s.sales.at(-1);
      delete s.flags.wrong;
      await s.recover(submit.order,last.orderid);
      assert.equal(await count(submit.order),postings+1);
      assert.equal(s.queries.at(-1)[flags.lost!==undefined?'order_id':'transaction_id'],
        flags.lost!==undefined?last.orderid:last.transaction);
      assert.equal((await s.api(submit)).status,'partial');
    }
    assert.equal(s.sales.length,attempts);
  }
  console.log('PASS 8 stops including declines, unknown results, missing Vault, invalid Query, mode loss. Restart and read-only recovery never dispatch later sales.');
  const s=await issued();
  const submit=await s.reserve();
  await query('insert into gp_split_test.revocations values ($1)',[s.checkout]);
  held(await s.api(submit));
  assert.equal(s.sales.length,0);
  {
    const a=await issued();
    await assert.rejects(query('update gp_split_test.authorizations set checkout=gen_random_uuid(), approval=gen_random_uuid() where checkout=$1',[a.checkout]),/Immutable TEST/);
    const wrongWidget=createCheckout({...a.deps,readSecret:()=> 'abcdef-abcdef-abcdef-abcdef'});
    held(await (await wrongWidget(a.request(a.approve))).json());
    assert.equal(await a.snapshot(),null);
    const payload=await a.reserve();
    await query("update gp_split_test.controls set processors=jsonb_set(processors,'{Kids,mid}','null')");
    held(await a.api(payload));
    assert.equal(a.sales.length,0);
    await enable();
    let privateReads=0;
    const rotated=createCheckout({...a.deps,readSecret:name=>{
      privateReads++;
      return privateReads<=2 ? a.deps.readSecret(name) : 'synthetic-rotated-private';
    }});
    assert.equal((await (await rotated(a.request(payload))).json()).status,'partial');
    assert.equal(a.sales.length,1);
    assert.equal(a.queries.length,1);
    assert.equal(privateReads,3);
    assert.equal(await count(payload.order),1);
    console.log('PASS changed public key, changed MID, reassigned permission and private key rotation blocked before affected request.');
  }
  const [{n}]=await query('select count(*)::int n from gp_split_test.consents');
  assert(n>0);
  console.log('PASS revocation before dispatch, explicit consent recorded, no external calls.');
} finally {await db.close()}
