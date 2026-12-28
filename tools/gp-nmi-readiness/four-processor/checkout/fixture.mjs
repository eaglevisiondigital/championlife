// Offline test support only. A socket-only disposable DB and a closed
// in-memory transport. No fallback to network or environment credentials.
import {readFile} from 'node:fs/promises';
import {createHash,randomBytes} from 'node:crypto';
import {localPostgres} from '../../../backend-tests/local-postgres.mjs';
import {origin,verifyMap,exampleLines} from '../plan.mjs';
import {privateName,publicName} from '../stage.mjs';
import {createCheckout,createRecovery} from './server.mjs';
import {createStore} from './store.mjs';
import assert from 'node:assert/strict';

export const key='Public-Sample-123456-000000';
const secret='offline-synthetic-key';
const file=f=>readFile(new URL(f,import.meta.url),'utf8');
const fingerprint=s=>createHash('sha256').update(s).digest('hex');

export async function fixture(path) {
  const routing=JSON.parse(await readFile(path,'utf8'));
  await verifyMap(routing);
  const db=await localPostgres();
  try {
    await db.exec(await file('store.sql'));
    await db.exec(await file('authority.sql'));
  } catch(error) { await db.close(); throw error; }
  // Concurrent requests must use independent connections, also in tests.
  const pool=[db,...await Promise.all(Array.from({length:5},()=>db.connect()))];
  const query=async (sql,args)=>{
    const client=pool.pop();
    assert(client);
    try {return (await client.query(sql,args)).rows;}
    finally {pool.push(client);}
  };
  const processors=Object.fromEntries(Object.entries(routing.routes).map(([name,value])=>[
    name,{...value,active:true,queryVerified:true,vaultCreate:true,currencies:['USD','CAD'],
      reuseFrom:Object.values(routing.routes).map(x=>x.processor)}]));
  async function enable() {
    await query('delete from gp_split_test.controls');
    await query("insert into gp_split_test.controls values ('1370202',clock_timestamp(),true,true,true,true,true,true,true,$1,gen_random_uuid())",
      [JSON.stringify(processors)]);
  }
  let nextTx=10000000000;
  async function issued(lines=exampleLines(false),currency='USD') {
    const cookie=randomBytes(32).toString('hex'), checkout=crypto.randomUUID();
    await query("insert into gp_split_test.authorizations values ($1,$2,gen_random_uuid(),$5,$6,$3,$4,now(),now()+interval '9 minutes',now()+interval '24 hours')",
      [checkout,fingerprint(cookie),currency,JSON.stringify(lines),fingerprint(secret),fingerprint(key)]);
    const approve={action:'reserve',lines,currency,consent:true};
    const sales=[],queries=[],seen=[];
    const flags={};
    const fetcher=async (url,init)=>{
      const fields=Object.fromEntries(init.body);
      if (fields.security_key!==secret) throw Error('Unrecognized mock request');
      delete fields.security_key;
      if (url==='https://secure.nmi.com/api/transact.php') {
        const index=sales.length;
        const transaction=String(++nextTx);
        sales.push({transaction,...fields});
        await flags.onSale?.(index);
        if (flags.lost===index) throw Error('Simulated lost response');
        const identity={test_mode:'1',orderid:fields.orderid,processor_id:fields.processor_id};
        if (flags.decline===index)
          return new Response(new URLSearchParams({...identity,response:'2',response_code:'200'}));
        const result={...identity,response:'1',response_code:'100',transactionid:transaction};
        if (!index && !flags.noVault) result.customer_vault_id='synthetic-vault';
        return new Response(new URLSearchParams(result));
      }
      assert.equal(url,'https://secure.nmi.com/api/query.php');
      queries.push(fields);
      const i=sales.findIndex(x=>fields.order_id ? x.orderid===fields.order_id : x.transaction===fields.transaction_id);
      const s=sales[i];
      await flags.onLookup?.(i);
      return new Response('<nm_response><transaction><transaction_id>'+s.transaction+'</transaction_id>'+
        '<order_id>'+s.orderid+'</order_id><merchant_id>1370202</merchant_id><test_mode>1</test_mode>'+
        '<processor_id>'+(flags.wrong===i?'wrong':s.processor_id)+'</processor_id>'+
        '<currency>'+s.currency+'</currency><condition>'+(flags.pending?'pendingsettlement':'complete')+'</condition>'+
        '<action><action_type>sale</action_type><amount>'+s.amount+'</amount><success>1</success></action>'+
        '</transaction></nm_response>');
    };
    const deps={routing,query,fetcher,readSecret:name=>{
      seen.push(name);
      if (name===publicName) return key;
      if (name===privateName) return secret;
      throw Error('Wrong binding');
    }};
    const handler=createCheckout(deps);
    function request(body,headers={}) {
      return new Request(origin+'/gp-split/checkout',{method:'POST',
        headers:{origin,'content-type':'application/json',cookie:'__Host-gp-split='+cookie,...headers},
        body:typeof body==='string'?body:JSON.stringify(body)});
    }
    async function api(body,headers={}) {
      const r=await handler(request(body,headers));
      const value=await r.json();
      assert(!JSON.stringify(value).includes(secret));
      assert(!JSON.stringify(value).includes('synthetic-vault'));
      for (const p of Object.values(routing.routes)) {
        assert(!JSON.stringify(value).includes('"'+p.mid+'"'));
        assert(!JSON.stringify(value).includes('"'+p.processor+'"'));
      }
      return value;
    }
    async function reserve() {
      const answer=await api(approve);
      assert.equal(answer.publicKey,key);
      return {action:'submit',order:answer.order,payment_token:'synthetic-'+crypto.randomUUID()};
    }
    return {api,request,handler,deps,checkout,cookie,seen,approve,reserve,flags,sales,queries,
      recover:createRecovery(deps),snapshot:()=>createStore(query).readByCheckout(checkout)};
  }
  return {query,routing,db,issued,enable};
}
