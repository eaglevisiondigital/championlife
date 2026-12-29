// Isolated Postgres proof. Starting from a read-back directory also checks all
// deployed bytes before running the same handler. No HTTP leaves this process.
import assert from 'node:assert/strict';
import {createHash,createHmac,randomBytes,randomUUID} from 'node:crypto';
import {readFile,mkdtemp,writeFile,mkdir,rm} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {dirname,resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {tmpdir} from 'node:os';
import {nmiOrder} from '../backend-tests/migration-order.mjs';
import {bundle,digest} from './edge-package.mjs';
const {PGlite}=createRequire(new URL('../backend-tests/package.json',import.meta.url))('@electric-sql/pglite');
const db=new PGlite('memory://');
const read=name=>readFile(new URL(name,import.meta.url),'utf8');
const deployment=bundle('nmi-giving-webhook');
const path=process.argv[2]?resolve(process.argv[2]):await mkdtemp(join(tmpdir(),'giving-rpc-'));
const project='https://rypmibgtfdynbxcrdtvc.supabase.co';
const canonical=['4e248565-53a4-4d16-a63a-bbbb88369100','4e248565-53a4-4d16-a63a-bbbb88369101'];
const registered=['7fd20a07-1839-40fb-a852-3a99dd2cbb10','7fd20a07-1839-40fb-a852-3a99dd2cbb1f'];
const secret=randomBytes(32).toString('hex');
const api=randomUUID();
const variables=new Map([['SUPABASE_URL',project],['SUPABASE_SERVICE_ROLE_KEY',api],
  ['GP_GIVING_1370202_TEST_MODE_WEBHOOK_SIGNING_KEY',secret]]);
const calls=[],errors=[];
const fetchOriginal=globalThis.fetch;
let receive;
try {
  for(const f of deployment.files) {
    const file=join(path,f.name);
    if(!process.argv[2]){
      await mkdir(dirname(file),{recursive:true});
      await writeFile(file,f.content);
    }
    assert.equal(await readFile(file,'utf8'),f.content);
  }
  await db.exec(await read('../backend-tests/fixtures/supabase-test-bootstrap.sql'));
  await db.exec(await read('../../supabase/bootstrap/automatic-rls.sql'));
  for(const name of nmiOrder)await db.exec(await read('../../supabase/migrations/'+name));
  await db.query("insert into public.organizations(id,slug,name,kind) values($1,'synthetic-giving','Local only','church')",[canonical[0]]);
  await db.query("insert into public.giving_gateway_accounts(organization_id,id,provider,label,environment,configuration_status,nonsecret_account_reference) values($1,$2,'nmi','Local only','sandbox','held','1370202')",canonical);
  await db.query("insert into private.payments_nmi_accounts(organization_id,gateway_id,environment,merchant_reference,last_verified_at) values($1,$2,'sandbox','1370202',now())",canonical);
  // No legacy gateway, checkout, authorization, session, transaction or settlement is seeded.
  globalThis.fetch=async (url,opts)=>{
    assert.equal(url,project+'/rest/v1/rpc/nmi_giving_service');
    assert.equal(opts.headers.apikey,api);
    const {p_org,p_action,p_payload}=JSON.parse(opts.body);
    assert.deepEqual([p_org,p_payload.gateway_id],canonical);
    assert.ok(['webhook_scope','webhook'].includes(p_action));
    calls.push(p_action);
    await db.exec('set role service_role');
    try {
      const {rows}=await db.query('select public.nmi_giving_service($1,$2,$3) as value',[p_action,p_org,p_payload]);
      return Response.json(rows[0].value);
    } catch(e) {
      errors.push(e.message);
      return Response.json({},{status:409});
    } finally {await db.exec('reset role');}
  };
  globalThis.Deno={env:variables,serve(handler){receive=handler;}};
  await import(pathToFileURL(join(path,deployment.entrypoint_path)));
  const event={event_id:'local_simulation_'+randomUUID(),event_type:'transaction.sale.success',
    event_body:{merchant:{id:'1370202'},features:{is_test_mode:true},processor_id:'8494014',
      transaction_id:'NO_GIFT_'+randomUUID(),currency:'USD',action:{action_type:'sale',success:true,response_code:'100'}}};
  const raw=JSON.stringify(event);
  const expectedHash=createHash('sha256').update(raw).digest('hex');
  const deliver=async (body,ids=registered,signingKey=secret)=>{
    const nonce=randomUUID();
    const mac=createHmac('sha256',signingKey).update(nonce+'.'+body).digest('hex');
    const res=await receive(new Request(project+'/functions/v1/nmi-giving-webhook?organization='+ids[0]+'&gateway='+ids[1],
      {method:'POST',body,headers:{'content-type':'application/json','webhook-signature':'t='+nonce+',s='+mac}}));
    return {status:res.status,...await res.json()};
  };
  const invalid=await deliver(raw,registered,randomBytes(32));
  assert.equal(invalid.status,400);
  assert.equal(calls.length,0);
  // Hold every other field constant, including the EPX processor, registered
  // URL and signing material. A signature cannot override the account record.
  const retired=structuredClone(event);
  retired.event_body.merchant.id='1376550';
  const otherMerchant=await deliver(JSON.stringify(retired));
  assert.deepEqual(otherMerchant,{status:409,accepted:false});
  assert.deepEqual(calls,['webhook_scope']);
  const first=await deliver(raw);
  assert.deepEqual(calls,['webhook_scope','webhook_scope','webhook']);
  assert.deepEqual(first,{status:200,accepted:true,duplicate:false,disposition:'unmatched'},JSON.stringify({first,errors}));
  const replay=await deliver(raw),otherRoute=await deliver(raw,canonical);
  assert.deepEqual(replay,{status:200,accepted:true,duplicate:true});
  assert.deepEqual(otherRoute,replay);
  const conflict=await deliver(raw+' ');
  assert.equal(conflict.status,409);
  assert.deepEqual(errors,['Webhook replay conflict']);
  const {rows}=await db.query('select organization_id,gateway_id,event_id,provider_reference,digest,kind from private.nmi_giving_events');
  assert.deepEqual(rows,[{organization_id:canonical[0],gateway_id:canonical[1],event_id:event.event_id,
    provider_reference:event.event_body.transaction_id,digest:expectedHash,kind:'transaction'}]);
  const zero={};
  for(const table of ['public.giving_sessions','public.giving_ledger','public.giving_receipts','private.payments_operations','private.nmi_giving_attempts']){
    zero[table]=(await db.query('select count(*)::int n from '+table)).rows[0].n;
    assert.equal(zero[table],0);
  }
  console.log(JSON.stringify({source:process.argv[2]?'downloaded acceptance files':'local bundle',runtime:'local PGlite, in-process Fetch, synthetic signatures only',artifact:digest(deployment.files),verifiedFiles:deployment.files.length,networkCalls:0,
    migrationFiles:nmiOrder.length,invalid,otherMerchant,first,replay,otherRoute,conflict,records:rows,zero},null,2));
} finally {
  globalThis.fetch=fetchOriginal;
  delete globalThis.Deno;
  await db.close();
  if(!process.argv[2])await rm(path,{recursive:true,force:true});
}
