// Evidence-loss rehearsal only. The fixture process exits before restart.
// Recovery receives the decision to look up, never the fixture's outcome,
// transaction identifier, schedule snapshot or an independent backup.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash,randomUUID} from 'node:crypto';
import {mkdtempSync,readFileSync,readdirSync,rmSync,unlinkSync,writeFileSync} from 'node:fs';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {withCluster} from './recurring.cluster.mjs';
import {recurringRehearsal} from './recurring.mjs';
import {stagePairEvidence} from './paired-recovery.mjs';
import {interrupt} from './paired-fixture.mjs';

const codes=['1211','1212','1217','21132','21131','4144','1214','1215'];
const schema='gp_recurring_rehearsal';
const checkNetwork={attempts:0};
let splitEmptyChecks=0;
globalThis.fetch=globalThis.WebSocket=()=>{checkNetwork.attempts++;throw Error('Unexpected network')};
const approve=terms=>({terms,storeMethod:true,repeatUntilCancelled:true});
const digest=data=>createHash('sha256').update(data).digest('hex');
const file=name=>readFileSync(new URL(name,import.meta.url),'utf8');
const damage=[
  'empty','truncated','invalid encoding','duplicate key','missing xid','wrong cluster','wrong owner',
  'missing consent','changed consent time','duplicate schedule','partial pair','changed ID',
  'changed amount','changed currency'
];
const noQuery=new Set(['missing',...damage.slice(0,5)]);
function corrupt(raw,kind){
  const x=JSON.parse(raw);
  switch(kind){
    case 'empty':return '';
    case 'truncated':return raw.slice(0,-37);
    case 'invalid encoding':return Buffer.from([0xff,0x80]);
    case 'duplicate key':return '{"xid":"0",'+raw.slice(1);
    case 'missing xid':delete x.xid;break;
    case 'wrong cluster':x.cluster='0';break;
    case 'wrong owner':x.review.owner_id=randomUUID();break;
    case 'missing consent':delete x.consent;break;
    case 'changed consent time':x.consent.accepted_at='2001-01-01T00:00:00+00:00';break;
    case 'duplicate schedule':x.schedules[1]=x.schedules[0];break;
    case 'partial pair':x.schedules.pop();break;
    case 'changed ID':x.schedules[0].id=randomUUID();break;
    case 'changed amount':x.schedules[1].amount_minor++;break;
    case 'changed currency':x.schedules[0].currency=x.schedules[0].currency==='USD'?'CAD':'USD';break;
    default:throw Error('Unknown loss fixture');
  }
  return JSON.stringify(x);
}

async function fixtures(){
  const {socket,directory,routes}=JSON.parse(readFileSync(0,'utf8'));
  assert.match(socket,/^\/tmp\/gp-recur-[a-zA-Z0-9]+\/socket$/);
  assert.match(directory,/^\/tmp\/gp-retained-[a-zA-Z0-9]{6}$/);
  const pg=createRequire(new URL('../../../backend-tests/package.json',import.meta.url))('pg');
  async function connect(){
    const db=new pg.Client({host:socket,port:55488,database:'postgres',user:'postgres',
      ssl:false,connectionTimeoutMillis:5000,query_timeout:10000});
    await db.connect();
    return db;
  }
  const db=await connect(),requests=[],cases=[];
  let replies=0,unchangedSiblings=0;
  try{
    for(const currency of ['USD','CAD']){
      let index=0;
      for(const [i,x] of codes.entries())for(const y of codes.slice(i+1)){
        const pair=[x,y],once=codes.find(c=>!pair.includes(c));
        for(const committed of [true,false])for(const loss of ['missing',damage[index%damage.length]]){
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
          const writer=await connect(),edit=recurringRehearsal(writer,routes,owner);
          await writer.query('begin');
          await writer.query('set local synchronous_commit=on');
          assert.equal(await edit.accept(decision),'recorded');
          const staged=await edit.portfolio();
          const proof=await stagePairEvidence(writer,owner,decision);
          const path=join(directory,draft.review+'.json');
          const raw=JSON.stringify(proof);
          writeFileSync(path,raw,{flag:'wx',mode:0o600,flush:true});
          assert.equal(readFileSync(path,'utf8'),raw);
          assert.deepEqual(await api.portfolio(),before);
          replies+=await interrupt(writer,db,proof.xid,committed);

          // Erase or damage the only file before restart. The fixture process
          // cannot pass an intact copy back to the parent or recovery process.
          if(loss==='missing'){
            unlinkSync(path);
            assert.throws(()=>readFileSync(path),{code:'ENOENT'});
          }else{
            writeFileSync(path,corrupt(raw,loss),{flag:'w',flush:true});
            assert(!readFileSync(path).equals(Buffer.from(raw)));
          }
          const current=await api.portfolio(),record=await api.inspect(draft.review);
          assert.deepEqual(current,committed?staged:before);
          assert.equal(current.schedules.length,7);
          assert.equal(record.schedules.length,committed?2:0);
          assert.equal(Boolean(record.accepted_at),committed);
          const peers=p=>p.schedules.filter(l=>!pair.includes(l.code));
          assert.deepEqual(peers(current),peers(before));
          assert.equal(peers(current).length,5);
          unchangedSiblings+=5;
          for(const code of pair){
            const original=before.schedules.find(l=>l.code===code);
            const now=current.schedules.find(l=>l.code===code);
            const saved=proof.schedules.find(l=>l.code===code);
            assert.notEqual(saved.id,original.id);
            assert.equal(now.id,committed?saved.id:original.id);
            assert.equal(now.accepted_at,committed?proof.consent.accepted_at:original.accepted_at);
          }
          requests.push({owner,decision});
          cases.push({currency,pair,loss,fixture:committed?'lost_reply':'before_commit',
            storedReplacements:record.schedules.length});
        }
        index++;
      }
    }
    assert.equal(checkNetwork.attempts,0);
    assert.equal(replies,0);
    console.log(JSON.stringify({requests,cases,unchangedSiblings,replies}));
  }finally{await db.end()}
}

function child(script,args,input){
  return JSON.parse(execFileSync(process.execPath,[script,...args],{
    input:JSON.stringify(input),encoding:'utf8',maxBuffer:4*1024*1024,timeout:60000,
    env:{PATH:process.env.PATH,LANG:'C',TZ:process.env.TZ}
  }));
}
function inventory(directory){
  return readdirSync(directory).sort().map(name=>[name,digest(readFileSync(join(directory,name)))]);
}
async function snapshot(db){
  const state={};
  for(const table of ['reviews','acceptances','schedules','cancellations','instructions']){
    const {rows}=await db.query('select to_jsonb(x)::text as v from '+schema+'.'+table+' x order by 1');
    state[table]={count:rows.length,hash:digest(JSON.stringify(rows))};
  }
  return state;
}
async function closed(db){
  const {rows}=await db.query("select tablename from pg_tables where schemaname='gp_split_test'");
  assert.equal(rows.length,15);
  for(const {tablename} of rows){
    assert.match(tablename,/^[a-z_]+$/);
    assert.equal((await db.query('select count(*) as n from gp_split_test.'+tablename)).rows[0].n,0);
  }
  const {rows:[stats]}=await db.query(`select
    count(*) filter (where active or next_run_at is not null) as executable,
    count(*) filter (where state='held') as held,
    count(*) filter (where state='superseded') as retired
    from ${schema}.instructions`);
  assert.equal(stats.executable,0);
  splitEmptyChecks++;
  return stats;
}
async function run(cluster){
  const directory=mkdtempSync('/tmp/gp-retained-');
  try{
    let db=await cluster.connect();
    const routes=JSON.parse(readFileSync(process.argv[2],'utf8'));
    for(const name of ['store.sql','authority.sql','../webhook/inbox.sql'])await db.query(file(name));
    await db.query("set gp.rehearsal='1370202-recurring'");
    await db.query(file('recurring.offline.sql'));
    // No login secret. The disposable cluster accepts local private sockets only.
    await db.query(`
      create role gp_evidence_reader login nosuperuser noinherit nocreatedb nocreaterole;
      alter role gp_evidence_reader set default_transaction_read_only=on;
      grant usage on schema ${schema} to gp_evidence_reader;
      grant select on ${schema}.reviews,${schema}.acceptances,${schema}.schedules,
        ${schema}.cancellations to gp_evidence_reader;
      grant execute on function pg_catalog.pg_control_system() to gp_evidence_reader`);
    assert.deepEqual(await closed(db),{executable:0,held:0,retired:0});
    const {requests,cases,unchangedSiblings,replies}=child(process.argv[1],['--fixtures'],
      {socket:db.host,directory,routes});
    // The writer has exited. Observer comparisons never enter the readers.
    const files=inventory(directory);
    assert.equal(files.length,112);
    const prior=await snapshot(db);
    const counts=Object.fromEntries(Object.entries(prior).map(([k,v])=>[k,v.count]));
    assert.deepEqual(counts,{reviews:448,acceptances:336,schedules:1792,cancellations:0,instructions:1792});
    const stats={executable:0,held:1568,retired:224};
    assert.deepEqual(await closed(db),stats);
    const passes=[];
    for(let restart=1;restart<=2;restart++){
      await cluster.restart();
      db=await cluster.connect();
      await db.query('set default_transaction_read_only=on');
      assert.deepEqual(await snapshot(db),prior);
      assert.deepEqual(await closed(db),stats);
      for(let pass=1;pass<=2;pass++){
        const read=child(fileURLToPath(new URL('paired-loss-reader.mjs',import.meta.url)),[],
          {socket:db.host,directory,requests});
        const {reads,...audit}=read;
        assert.deepEqual(reads,cases.map(row=>noQuery.has(row.loss)?0:1));
        assert.equal(audit.held,224);
        assert.deepEqual(inventory(directory),files);
        assert.deepEqual(await snapshot(db),prior);
        assert.deepEqual(await closed(db),stats);
        passes.push({restart,pass,...audit});
      }
    }
    assert.equal(checkNetwork.attempts,0);
    assert.equal(splitEmptyChecks,8);
    console.log(JSON.stringify({merchant:'1370202',mode:'offline',cases,passes,unchangedSiblings,
      replies,counts,stats,missing:224-files.length,damaged:files.length,writerExited:true,
      historyUnchanged:true,filesUnchanged:true,splitEmptyChecks,outbound:checkNetwork.attempts},null,2));
  }finally{rmSync(directory,{recursive:true,force:true})}
}

if(process.argv[2]==='--fixtures')await fixtures();
else await withCluster(run);
