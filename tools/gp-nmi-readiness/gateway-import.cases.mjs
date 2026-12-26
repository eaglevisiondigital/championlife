// Entirely synthetic. Called from reconcile.test.mjs with its disposable database.
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtemp, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {importGateway} from './import-gateway.mjs';
import {reconcile} from './reconcile.mjs';

const header='Merchant ID,Test Mode,Processor ID,Transaction ID,Original Transaction ID,Order ID,Action Type,Status,Currency,Amount,Posted At,Batch ID';
const digest=bytes=>createHash('sha256').update(bytes).digest('hex');

// Set amounts, routes and outcomes independently of the comparator, SQL results
// and plan. Only the random order UUIDs and UTC bounds come from the mock gateway.
function actions(gateway,currency) {
  const {start_at,end_at}=gateway;
  const at=seconds=>new Date(Date.parse(start_at)+seconds*1000).toISOString();
  const tx=i=>'synthetic-txn-'+i;
  const order=i=>gateway.events.find(e=>e.order_id && e.event_id===tx(i)).order_id;
  const rows=[];
  const selected=currency ? [currency] : ['USD','CAD'];
  for (const c of selected) {
    const a=c==='USD'?1:6;
    const youth=tx(a+2), kids=tx(a+3);
    rows.push(
      ['8548094',tx(a),'',order(a),'Sale','Settled',c,'7.31',at(5),'00030'],
      ['8548095',tx(a+1),'',order(a+1),'Sale','Settled',c,c==='USD'?'5.51':'6.61',at(5),'00031'],
      ['8548094',youth,'',order(a+2),'Sale','Settled',c,'12.02',at(5),'00030'],
      ['8548094',kids,'',order(a+3),'Auth','Authorized',c,'8.27',at(2),''],
      ['8548094',tx(a+4),'',order(a+4),'Sale','Declined',c,'0.75',at(2),''],
      ['8548094','synthetic-refund-'+youth,youth,'','Refund','Settled',c,'-12.02',at(15),'00032'],
      ['8548094',c==='USD'?kids:'synthetic-void-'+kids,kids,'','Void','Voided',c,'8.27',at(3),''],
    );
  }
  const csv=[header,...rows.reverse().map(row=>['1376550','TEST',...row].join(','))].join('\r\n')+'\r\n';
  const review={mode:'synthetic_fixture',merchant_id:'1376550',test_mode:true,complete:true,start_at,end_at,
    processor_rows:{'8548094':6*selected.length,'8548095':selected.length},sha256:digest(csv)};
  return {csv,review};
}

// Split the simulated mixed ledger into two complete independent currency runs.
// Never filter real exports. The importer has no ledger or matrix argument.
function currencyFixture(mixed,currency) {
  if (!currency) return mixed;
  const {plan,ledger,matrix}=mixed;
  const selected=row=>row.currency===currency;
  const legs=ledger.legs.filter(selected);
  const ids=new Set(legs.map(x=>x.id));
  return {plan:{...plan,checkouts:plan.checkouts.filter(order=>selected(order[0]))},
    ledger:{...ledger,sessions:ledger.sessions.filter(selected),legs,
      movements:ledger.movements.filter(selected),attempts:ledger.attempts.filter(a=>ids.has(a.leg_id))},
    matrix:matrix.filter(selected)};
}

export async function checkGatewayImport(mixed) {
  const samples={};
  for (const currency of ['USD','CAD',null]) {
    const {csv,review}=actions(mixed.gateway,currency);
    const {plan,ledger,matrix}=currencyFixture(mixed,currency);
    const parsed=importGateway(review,Buffer.from(csv));
    const result=reconcile(plan,parsed,ledger,matrix);
    assert.equal(result.status,'MATCH',JSON.stringify(result.issues));
    assert.equal(result.evidence,'synthetic_fixture');
    assert.deepEqual(Object.keys(result.by_currency),currency?[currency]:['USD','CAD']);
    assert.equal(parsed.events.length,currency?7:14);
    assert.equal(Object.hasOwn(result,'totals'),!!currency);
    for (const [c,group] of Object.entries(result.by_currency)) {
      const t=group.totals;
      assert.deepEqual([t.sales,t.refunds,t.voids,t.declines],[3,1,1,1]);
      assert.deepEqual([t.gateway_sales,t.gateway_refunds,t.gateway_voids,t.gateway_principal],
        [c==='USD'?'2484':'2594','1202','827',c==='USD'?'1282':'1392']);
      assert.equal(group.designations.find(x=>x.name==='kids').platform_voids,'827');
      for (const r of [t,...group.funds,...group.designations,...group.processors])
        assert.deepEqual([r.sale_difference,r.refund_difference,r.void_difference,r.difference],['0','0','0','0']);
    }
    samples[currency??'mixed']={csv,review,plan,ledger,matrix,result};
  }
  const {csv,review,plan,ledger,matrix,result}=samples.mixed;
  const parse=(input,changes={})=>importGateway({...review,sha256:digest(input),...changes},Buffer.from(input));
  const good=parse(csv);
  // BOM, quoted fields, reversed column order, LF and no final newline.
  const quoted='\uFEFF'+csv.trimEnd().split('\r\n').map(r=>r.split(',').reverse().map(x=>'"'+x+'"').join(',')).join('\n');
  assert.deepEqual(parse(quoted),good);
  const order=good.events.find(e=>e.order_id).order_id;
  assert.deepEqual(parse(csv.replace(order,order.toUpperCase())),good);
  assert.deepEqual(parse(csv.replaceAll('8548094','ccprocessora').replaceAll('8548095','ccprocessorb')),good);
  const authOrder=good.events.find(e=>e.event_id==='synthetic-txn-9').order_id;
  assert.deepEqual(parse(csv.replace('synthetic-txn-9,,Void','synthetic-txn-9,'+authOrder+',Void')),good);
  const expired=csv.replaceAll(/\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z/g,'2020-01-15T00:00:00.000Z');
  assert.throws(()=>parse(expired,{mode:'nmi_test',start_at:'2020-01-01T00:00:00.000Z',
    end_at:'2020-02-01T00:00:00.000Z'}),/transaction reference/);
  assert.deepEqual(parse(csv.replaceAll(',-12.02,',',12.02,')),good);
  assert.deepEqual(parse(csv.replace('synthetic-txn-5,','000000005,')).events.find(x=>x.event_id==='000000005').transaction_id,'000000005');
  const noDeclineID=parse(csv.replace('synthetic-txn-5,',','));
  assert.equal(reconcile(plan,noDeclineID,ledger,matrix).status,'MATCH');
  const edited=csv.replace(',USD,7.31,',',USD,7.30,').replace(',CAD,7.31,',',CAD,7.32,');
  const hold=reconcile(plan,parse(edited),ledger,matrix);
  assert.equal(hold.status,'HOLD');
  assert.deepEqual([hold.by_currency.USD.totals.difference,hold.by_currency.CAD.totals.difference],['1','-1']);
  const changedId=csv.replace('synthetic-void-synthetic-txn-9','synthetic-incorrect-void');
  assert.equal(reconcile(plan,parse(changedId),ledger,matrix).status,'HOLD');

  const rows=csv.trimEnd().split('\r\n');
  const defects=[
    ['synthetic-txn-1,','0000-0000-0000-0000,'],
    ['Merchant ID','Order ID'],['Merchant ID','Donor Name'],['Merchant ID','Merchant ID,Email'],
    ['1376550','1376551'],['TEST','LIVE'],['8548094','8548099'],['CAD','EUR'],
    ['Sale,Settled','Sale,Captured'],['Sale,Settled','Sale,Pending'],['Sale,Declined','Sale,Failed'],
    ['8.27','8.2'],['8.27','8e2'],['7.31','0.00'],['7.31','-7.31'],['7.31','7.310'],['7.31','"7,31"'],
    ['-12.02','-12.03'],['00030',''],['8.27','8.26'],['synthetic-txn-1,','1234567890123456,'],
    ['synthetic-txn-1,','synthetic-txn-2,'],['synthetic-txn-1,','"bad"after,'],
    ['synthetic-txn-1,','"bad,'],['synthetic-txn-1,','"bad""name",'],
    ['synthetic-txn-9,,Void','synthetic-txn-4,,Void'],['synthetic-txn-9,,Void',',,Void'],
    ['synthetic-txn-9,,Void','synthetic-txn-9,'+order+',Void'],
    ['synthetic-refund-synthetic-txn-8','synthetic-txn-8'],['synthetic-txn-8,,Refund','synthetic-txn-1,,Refund'],
    [good.events[0].posted_at,review.end_at],[good.events[0].posted_at,'2025-02-30T00:00:00.000Z'],
    [good.events[0].posted_at,review.start_at],[good.events[0].posted_at,'2025-01-01 12:00:00'],
    [good.events.find(e=>e.order_id).order_id,'=private-sentinel'],
  ];
  for (const [from,to] of defects) {
    const bad=csv.replace(from,to);
    assert.notEqual(csv,bad,from);
    assert.throws(()=>parse(bad));
  }
  const badReviews=[{complete:false},{merchant_id:'123'},{test_mode:false},{mode:'live'},
    {sha256:'0'.repeat(64)},{processor_rows:{'8548094':14}},
    {processor_rows:{'8548094':11,'8548095':3}},{end_at:review.start_at},
    {mode:'nmi_test',end_at:'2999-01-01T00:00:00.000Z'},{extra:true}];
  for (const bad of badReviews) assert.throws(()=>parse(csv,bad));
  const truncated=rows.filter((_,i)=>i!==1).join('\n');
  assert.throws(()=>parse(truncated),/incomplete/);
  assert.throws(()=>parse(truncated,{processor_rows:{'8548094':11,'8548095':2}}),/Unresolved authorization/);
  assert.throws(()=>parse([rows[0],rows[1],...rows.slice(1)].join('\n'),{processor_rows:{'8548094':13,'8548095':2}}),/Duplicate/);

  // Exercise both real CLIs without evaluating any shell or contacting a host.
  const dir=await mkdtemp(join(tmpdir(),'giving-gateway-'));
  const run=(script,...paths)=>spawnSync(process.execPath,[fileURLToPath(new URL(script,import.meta.url)),...paths],
    {cwd:dir,encoding:'utf8'});
  const save=(path,data)=>writeFile(join(dir,path),typeof data==='string'?data:JSON.stringify(data),{mode:0o600});
  try {
    await save('plan',plan); await save('ledger',[{ledger}]); await save('matrix',matrix);
    for (const [input,code] of [[csv,0],[edited,1],[csv.replace('TEST','private-sentinel'),2]]) {
      await save('actions.csv',input);
      await save('review.json',{...review,sha256:digest(input)});
      const imported=run('import-gateway.mjs','review.json','actions.csv');
      if (code===2) {
        assert.equal(imported.status,2);
        assert.equal(imported.stdout,'');
        assert.match(imported.stderr,/^HOLD/);
        assert.doesNotMatch(imported.stderr,/private-sentinel/);
        continue;
      }
      assert.equal(imported.status,0,imported.stderr);
      await save('gateway',imported.stdout);
      const compared=run('reconcile.mjs','plan','gateway','ledger','matrix');
      assert.equal(compared.status,code,compared.stderr);
      assert.deepEqual(JSON.parse(compared.stdout),code?hold:result);
    }
  } finally {await rm(dir,{recursive:true,force:true});}
  console.log('PASS independent action CSV → comparator. USD, CAD and mixed, 7+7 events, zero differences. Opposing cents and wrong void ID held.',
    defects.length+badReviews.length+3,'invalid imports refused. CLI 0/1/2.');
  return samples;
}
