import assert from 'node:assert/strict';
import {createHash, randomUUID as uuid} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {setTimeout as wait} from 'node:timers/promises';
import {localPostgres} from '../../../backend-tests/local-postgres.mjs';
import {createStore} from './store.mjs';

const hash = s=>createHash('sha256').update(s).digest('hex');
const routes={1211:'Online',1212:'Online',1217:'Online',21132:'SowGo',21131:'SowGo',
  4144:'SowGo',1214:'Kids',1215:'Youth'};
const synthetic=(n=4,currency='USD')=>{
  const order=uuid();
  const codes=['1211','21132','1214','1215','1212','21131','4144','1217'].slice(0,n);
  const legs=codes.map((code,pos)=>{
    const destination=routes[code];
    const i=['Online','SowGo','Kids','Youth'].indexOf(destination);
    return {order,reference:uuid(),code,amount_minor:String(105+pos),currency,destination,
      processor:String(1000000+i),mid:String(1000000000000+i)};
  });
  return {merchant:'1370202',mode:'test_only',order,legs};
};
const held=p=>assert.rejects(p,{message:'Checkout storage refused'});
const value=async(db,q,args=[])=>Object.values((await db.query(q,args)).rows[0])[0];
const asStore=client=>createStore(async(q,args)=>(await client.query(q,args)).rows);
const db=await localPostgres();
try {
  await db.exec(await readFile(new URL('store.sql',import.meta.url),'utf8'));
  await db.exec(`
    create role checkout_writer;
    create role checkout_observer;
    create role stranger;
    grant usage on schema gp_split_test to checkout_writer, checkout_observer;
    grant execute on function gp_split_test.reserve, gp_split_test.start_checkout,
      gp_split_test.claim,gp_split_test.observe,gp_split_test.snapshot,gp_split_test.snapshot_by_checkout
      to checkout_writer;
    grant execute on function gp_split_test.recover,gp_split_test.settle to checkout_observer;
  `);
  async function worker(role='checkout_writer') {
    const client=await db.connect();
    await client.query('set role '+role);
    return {client,...asStore(client)};
  }
  const [a,b,observer]=await Promise.all([worker(),worker(),worker('checkout_observer')]);
  const checkout=uuid(),p=synthetic(),id=p.order,[first,next]=p.legs.map(l=>l.reference);
  const count=async(table)=>value(db,'select count(*) from gp_split_test.'+table);
  const rows=async(order)=> (await db.query(
    'select * from gp_split_test.ledger where order_id=$1 order by code',[order])).rows;
  await held((await worker('stranger')).reserve(checkout,p));
  await held(observer.reserve(checkout,p));
  await assert.rejects(a.client.query('select * from gp_split_test.starts'),{code:'42501'});
  await assert.rejects(a.client.query('update gp_split_test.lines set pos=2'),{code:'42501'});
  await held(a.read(id));
  assert.equal(await a.readByCheckout(checkout),null);

  for(const diff of [{merchant:'1376550'},{mode:'live'},{legs:[]},{legs:synthetic(8).legs},
    {order:'x'},{extra:true}]) await held(a.reserve(checkout,{...p,...diff}));
  for(const diff of [{code:'21134'},{destination:'Kids'},{amount_minor:'099'},{amount_minor:'99'},
    {amount_minor:'1000000'},{amount_minor:100},{currency:'CAD'},{currency:'EUR'},{code:1211},
    {processor:p.legs[1].processor},{mid:p.legs[1].mid},{token:'excluded'},{reference:next}]) {
    await held(a.reserve(checkout,{...p,legs:[{...p.legs[0],...diff},...p.legs.slice(1)]}));
  }
  await held(a.reserve(first,p));
  assert.equal(await count('orders'),0);
  assert.equal(await count('identifiers'),0);
  await a.client.query('begin');
  await a.reserve(checkout,p);
  await held(a.begin(id,hash(uuid())));
  await a.client.query('rollback');
  console.log('PASS worker isolation, plan shape, routing, currency, amount bounds and rollback');

  // Keep the winner in a transaction until the other backend actually waits.
  async function contend(win,lose){
    await a.client.query('begin');
    const result=await win();
    const blocked=held(lose());
    const start=Date.now();
    try {
      while(!await value(db,'select $1=any(pg_blocking_pids($2))',[a.client.processID,b.client.processID])){
        assert(Date.now()-start<5000,'expected database contention');
        await wait(5);
      }
    } finally {await a.client.query('commit')}
    await blocked;
    return result;
  }
  await contend(()=>a.reserve(checkout,p),()=>b.reserve(checkout,synthetic()));
  await held(a.reserve(uuid(),p));
  assert.equal(await count('orders'),1);
  assert.deepEqual(await b.readByCheckout(checkout),await a.read(id));
  assert.equal(JSON.stringify((await a.read(id)).plan),JSON.stringify(p));
  assert(!(await a.read(id)).started);
  await held(b.claim(id,first));
  await held(a.begin(id,'not-a-token-digest'));
  const tokenHash=hash(uuid());
  await contend(()=>a.begin(id,tokenHash),()=>b.begin(id,hash(uuid())));
  const other=synthetic();
  await a.reserve(uuid(),other);
  await held(b.begin(other.order,tokenHash));
  await held(b.claim(other.order,other.legs[0].reference));
  assert.equal(await count('starts'),1);
  await held(a.claim(id,next));
  await held(a.claim(other.order,first));
  const nonce=await contend(()=>a.claim(id,first),()=>b.claim(id,first));
  assert((await b.read(id)).started);
  assert.equal((await b.read(id)).lines[0].status,'dispatching');
  assert(!JSON.stringify(await b.read(id)).includes(nonce));
  assert(!JSON.stringify(await b.read(id)).includes(tokenHash));
  console.log('PASS competing checkout, token digest and leg claims. New order cannot renew checkout or token');

  await a.client.end();
  const restarted=await worker();
  await held(restarted.claim(id,first));
  await held(restarted.claim(id,next));
  await held(restarted.recover(id,first,'91','settled'));
  await held(observer.recover(id,next,'91','settled'));
  await observer.recover(id,first,'91','captured');
  await held(observer.recover(id,first,'91','captured'));
  await held(restarted.observe(id,first,nonce,{status:'captured',transaction:'91'}));
  await held(observer.settle(id,first,'92'));
  await held(b.settle(id,first,'91'));
  const secondObserver=await worker('checkout_observer');
  await Promise.all([observer.settle(id,first,'91'),secondObserver.settle(id,first,'91')]);
  assert.equal((await rows(id)).length,1);
  await held(restarted.claim(id,next));
  assert.equal(await count('dispatches'),1);
  assert.equal(await count('completed'),0);
  console.log('PASS committed dispatch survived disconnect. Recovery and concurrent settlement posted once, no resend');

  async function open(target) {
    await b.reserve(uuid(),target);
    await b.begin(target.order,hash(uuid()));
    return b.claim(target.order,target.legs[0].reference);
  }
  for(const status of ['declined','review']){
    const q=synthetic(2),r=q.legs[0].reference;
    const ticket=await open(q);
    const outcome={status,...(status==='review'?{transaction:'92'}:{})};
    await held(b.observe(q.order,r,uuid(),outcome));
    await held(b.observe(q.order,r,ticket,{status:'captured'}));
    await held(b.observe(q.order,r,ticket,{status:'captured',transaction:'91'}));
    await held(b.observe(q.order,r,ticket,{...outcome,vault:'forbidden'}));
    await b.observe(q.order,r,ticket,outcome);
    await held(b.observe(q.order,r,ticket,outcome));
    await held(b.claim(q.order,r));
    await held(b.claim(q.order,q.legs[1].reference));
    assert.equal((await rows(q.order)).length,0);
    await held(observer.recover(q.order,r,'93','settled'));
    if (status==='review') {
      await observer.recover(q.order,r,'92','settled');
      assert.equal((await rows(q.order)).length,1);
      await held(b.claim(q.order,q.legs[1].reference));
    }
  }
  console.log('PASS nonce binding, duplicate transaction rejection, decline and review holds. Known ID immutable');

  let counter=1000;
  for(const [n,currency] of [[1,'USD'],[4,'USD'],[8,'CAD']]){
    const q=synthetic(n,currency),k=q.order;
    const initial=String(counter);
    let ticket=await open(q);
    for(const [i,l] of q.legs.entries()){
      const r=l.reference, transaction=String(counter++);
      if(i) ticket=await b.claim(k,r);
      assert.equal(await value(db,'select initial from gp_split_test.dispatches where ref=$1',[r]),
        i?initial:null);
      const status=i%2?'settled':'captured';
      await b.observe(k,r,ticket,{status,transaction});
      if(status==='captured')assert.equal((await rows(k)).length,i);
      await observer.settle(k,r,transaction);
      await observer.settle(k,r,transaction);
      await held(b.claim(k,r));
      const actual=(await rows(k)).find(x=>x.reference===r);
      for(const field of ['code','processor','mid','amount_minor','currency'])assert.equal(actual[field],l[field]);
      assert.equal(actual.transaction_id,transaction);
    }
    const packet=await value(db,'select packet from gp_split_test.completed where id=$1',[k]);
    assert.equal(packet.mode,undefined,'provenance must be attested separately');
    assert.equal(packet.orderSha256,hash(JSON.stringify(q)));
    assert.equal(packet.legs.length,n);
    assert.equal(new Set(packet.legs.map(l=>l.posting)).size,n);
    assert.equal((await rows(k)).length,n);
    assert((await b.read(k)).lines.every(l=>l.status==='settled'));
    console.log('PASS',n,currency,'leg(s), fixed initial transaction, immutable plan digest and one posting per fund');
  }
} finally {await db.close()}
