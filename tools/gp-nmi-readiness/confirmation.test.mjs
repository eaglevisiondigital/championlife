// Only the locally assembled TEST function runs. Query transport is in memory.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {mkdtemp,mkdir,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,dirname} from 'node:path';
import {pathToFileURL} from 'node:url';
import {bundle} from './edge-package.mjs';
import {merchant,organization,gateway,pin} from './edge/runtime.mjs';

const root=await mkdtemp(join(tmpdir(),'confirmation-'));
try {
  for(const f of bundle('nmi-giving').files){
    const path=join(root,f.name);
    await mkdir(dirname(path),{recursive:true});
    await writeFile(path,f.content);
  }
  const {confirmSale,checkConfirmation}=await import(pathToFileURL(join(root,'nmi-giving/confirmation.mjs')));
  const order_reference=randomUUID();
  const dispatch={order_reference,amount_minor:'500'};
  const scope={organization_id:organization,gateway_id:gateway,merchant_reference:merchant,
    environment:'sandbox',provider:'nmi',processor_id:'ccprocessora',currency:'USD',secret_version:1};
  const config={project:pin.project,acceptance_pin:pin,organization_id:organization,gateway_id:gateway,enabled:true};
  let reply, calls=[];
  const transport={config,scope,readSecret:()=> 'LOCAL-FIXTURE-ONLY',fetcher:async (url,init)=>{
    calls.push({url,method:init.method,order:init.body.get('order_id'),id:init.body.get('transaction_id')});
    return new Response(reply);
  }};
  const empty='<nm_response/>';
  const denied='<nm_response><error_response>User not found REFID: [removed]</error_response></nm_response>';
  const row='<transaction><transaction_id>txn_a</transaction_id><order_id>'+order_reference+'</order_id>'+
    '<processor_id>8548094</processor_id><currency>USD</currency><condition>complete</condition>'+
    '<action><action_type>sale</action_type><success>1</success><amount>5.00</amount></action></transaction>';
  const envelope=x=>'<nm_response>'+x+'</nm_response>';
  for(const [xml,valid] of [[denied,false],[empty,true],['<nm_response></nm_response>',true],
    [envelope(row),false],['<html/>',false]]){
    reply=xml;
    assert.equal(await checkConfirmation(transport),valid);
  }
  const cases=[
    [envelope(row),'settled'],[envelope(row.replace('complete','pendingsettlement')),'captured'],
    [envelope(row.replace('complete','failed').replace('>1</success>','>0</success>')),'failed'],
    [envelope(row.replace('complete','failed')),'review'],
    [envelope(row.replace('<action>','<amount>5.00</amount><action>').replace('>1</success>','>0</success>')),'review'],
    [envelope(row.replace('<action>','<amount>5.00</amount><action>').replace('>5.00</amount></action>','>5.01</amount></action>')),'review'],
    [envelope(row.replace('</transaction>','<action><action_type>void</action_type><success>1</success></action></transaction>')),'review'],
    [envelope(row.replace('8548094','8548095')),'review'],[envelope(row.replace('5.00','5.01')),'review'],
    [envelope(row.replace('USD','CAD')),'review'],[envelope(row.replace(order_reference,randomUUID())),'review'],
    [envelope(row+row),'review'],[envelope(row.replace('complete','pending')),'review'],
    [envelope(row.replace('</transaction>','<action><action_type>refund</action_type><amount>1.00</amount><success>1</success></action></transaction>')),'review'],
    [denied,'review'],[empty,'review'],['<html/>','review'],[envelope(row),'review','different-txn'],
    [envelope(row),'settled','txn_a']
  ];
  for(const [xml,status,id] of cases){
    reply=xml;
    calls=[];
    const out=await confirmSale(transport,dispatch,id,async()=>{});
    assert.equal(out.status,status);
    assert.equal(out.authoritative,status!=='review');
    assert.ok(calls.length>=1 && calls.length<=3);
    if(xml===denied){assert.equal(out.category,'query_access_denied');assert.equal(calls.length,1);}
    if(xml===empty)assert.equal(calls.length,3);
    for(const call of calls)assert.deepEqual(call,{url:'https://sandbox.nmi.com/api/query.php',method:'POST',
      order:id?null:order_reference,id:id??null});
    if(out.authoritative){
      assert.equal(out.provider_reference,'txn_a');
      assert.equal(out.processor_id,scope.processor_id);
      assert.equal(out.amount_minor,'500');
    }
  }
  // Exercise the actual post-commit handoff. A provisional sale is never
  // enough for a confirmation. The read is keyed by the recorded transaction.
  const {observe}=await import(pathToFileURL(join(root,'nmi-giving/handle.mjs')));
  const processorScope={...scope,route_id:organization.slice(0,-2)+'21',route_verified:true};
  const sale=row.replace('<action>','<amount>5.00</amount><action>');
  const id=randomUUID(),session_id=randomUUID(),lease=randomUUID(),tx='txn_a';
  const claim={id,session_id,lease,order_reference,claimed:true,scope:processorScope,
    amount_minor:'500',operation:'transaction',recovery_operation:'sale',transaction_reference:tx};
  const reserved={matched:true,session_id,lookup_id:id};
  for(const [evidence,ok] of [
    [envelope(sale),true],[denied,false],[empty,false],
    [envelope(sale.replace(/<action>.*<\/action>/,'')),false],
    [envelope(sale.replace('<action>','<action><order_id>another</order_id>')),false],
    [envelope(sale.replace('<action>','<action><processor_id>8548095</processor_id>')),false],
    [envelope(sale.replace('<action>','<action><transaction_id>another</transaction_id>')),false],
    [envelope(sale.replace('<action>','<action><currency>CAD</currency>')),false],
    [envelope(sale.replace('<action>','<subscription_id>other</subscription_id><action>')),false],
    [envelope(sale.replace('complete','pendingsettlement')),false]
  ]){
    calls=[];
    reply=evidence;
    const steps=[];
    let completion;
    const rpc=async(action,org,data)=>{
      assert.equal(org,organization);
      steps.push(action);
      if(action==='resolve_early_sale'){
        assert.deepEqual(data,{session_id,id:order_reference});
        return reserved;
      }
      assert.equal(data.session_id,session_id);
      assert.equal(data.id,id);
      if(action==='claim')return claim;
      assert.equal(data.lease,lease);
      if(action==='handoff')return claim;
      assert.equal(action,'complete');
      completion=data;
      return {operation_status:data.status};
    };
    const seen=await observe({...transport,confirmSale,rpc},organization,session_id,order_reference,tx);
    assert.deepEqual(steps,['resolve_early_sale','claim','handoff','complete']);
    assert.equal(calls.length,1);
    assert.equal(calls[0].id,tx);
    assert.equal(calls[0].order,null);
    assert.equal(seen.verified,ok);
    assert.equal(completion.authoritative,ok);
    assert.equal(completion.status,ok?'settled':'review');
  }
  const unavailable=async action=>{assert.equal(action,'resolve_early_sale');return {matched:false}};
  calls=[];
  assert.deepEqual(await observe({...transport,confirmSale,rpc:unavailable},organization,session_id,order_reference,tx),{reserved:false});
  const other=async action=>{assert.equal(action,'claim');return {...claim,scope:{...processorScope,merchant_reference:'other'}}};
  await assert.rejects(observe({...transport,confirmSale,rpc:other},organization,session_id,order_reference,tx,reserved),/Claim mismatch/);
  assert.equal(calls.length,0);
  console.log('PASS one bounded linked sale read. Denials, conflicting evidence, missing reservations and wrong merchant held.');
  console.log('PASS TEST confirmation. 5 readiness cases and '+cases.length+' independent Query cases. No sale transport.');
} finally {
  await rm(root,{recursive:true,force:true});
}
