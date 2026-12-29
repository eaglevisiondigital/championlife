// Shared TEST fixture writer for evidence loss and backup rehearsal.
// It runs in a child process and exits before either reader starts.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';
import {recurringRehearsal} from './recurring.mjs';
import {stagePairEvidence} from './paired-recovery.mjs';
import {interrupt} from './paired-fixture.mjs';

export const codes=['1211','1212','1217','21132','21131','4144','1214','1215'];
const approve=terms=>({terms,storeMethod:true,repeatUntilCancelled:true});

export async function connection(socket){
  assert.match(socket,/^\/tmp\/gp-recur-[a-zA-Z0-9]+\/socket$/);
  const pg=createRequire(new URL('../../../backend-tests/package.json',import.meta.url))('pg');
  const db=new pg.Client({host:socket,port:55488,database:'postgres',user:'postgres',
    ssl:false,connectionTimeoutMillis:5000,query_timeout:10000});
  await db.connect();
  return db;
}

export async function interruptedPair(db,routes,currency,pair,committed,retain){
  const [x,y]=pair,once=codes.find(c=>!pair.includes(c));
  const owner=randomUUID(),api=recurringRehearsal(db,routes,owner);
  const gift={currency,lines:codes.map((code,j)=>({code,amount_minor:String(500+j*25),
    frequency:code===once?'once':['monthly','weekly','biweekly'][j%3]}))};
  const root=await api.review(randomUUID(),gift,'2028-01-31');
  assert.equal(await api.accept(approve(root)),'recorded');
  const before=await api.portfolio();
  const draft=await api.replacePair(root.review,randomUUID(),[
    {code:x,currency,frequency:'weekly',amount_minor:'911'},
    {code:y,currency,frequency:'monthly',amount_minor:'823'}
  ]);
  const decision=approve(draft);
  const writer=await connection(db.host),edit=recurringRehearsal(writer,routes,owner);
  await writer.query('begin');
  await writer.query('set local synchronous_commit=on');
  assert.equal(await edit.accept(decision),'recorded');
  const staged=await edit.portfolio();
  const proof=await stagePairEvidence(writer,owner,decision);
  const discard=await retain({proof,readAgain:()=>stagePairEvidence(writer,owner,decision)});
  assert.deepEqual(await api.portfolio(),before);
  const replies=await interrupt(writer,db,proof.xid,committed);
  discard();
  const current=await api.portfolio(),record=await api.inspect(draft.review);
  assert.deepEqual(current,committed?staged:before);
  assert.equal(current.schedules.length,7);
  assert.equal(record.schedules.length,committed?2:0);
  assert.equal(Boolean(record.accepted_at),committed);
  const peers=p=>p.schedules.filter(l=>!pair.includes(l.code));
  assert.deepEqual(peers(current),peers(before));
  assert.equal(peers(current).length,5);
  for(const code of pair){
    const original=before.schedules.find(l=>l.code===code);
    const now=current.schedules.find(l=>l.code===code);
    const saved=proof.schedules.find(l=>l.code===code);
    assert.notEqual(saved.id,original.id);
    assert.equal(now.id,committed?saved.id:original.id);
    assert.equal(now.accepted_at,committed?proof.consent.accepted_at:original.accepted_at);
  }
  return {owner,decision,replies,api,current,siblings:peers(current).length,
    storedReplacements:record.schedules.length};
}
