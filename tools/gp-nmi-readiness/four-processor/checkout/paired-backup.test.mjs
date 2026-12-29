// Local-only staging, two independent backup paths and a separate current
// reference. The fixtures exit before readers are started after PostgreSQL restart.
import assert from 'node:assert/strict';
import {createHash,randomUUID} from 'node:crypto';
import {mkdtempSync,readFileSync,rmSync,statSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {child,closed,inventory,setupTables,snapshot} from './paired-audit.mjs';
import {codes,connection,interruptedPair} from './paired-interruptions.mjs';
import {withCluster} from './recurring.cluster.mjs';

const digest=bytes=>createHash('sha256').update(bytes).digest('hex');
const create=(path,data)=>{
  writeFileSync(path,data,{flag:'wx',mode:0o400,flush:true});
  assert.equal(readFileSync(path,'utf8'),data);
};
let outbound=0;
globalThis.fetch=globalThis.WebSocket=()=>{outbound++;throw Error('Offline only')};

async function retain(stores,primary,{proof,readAgain}){
  const {id:review,owner_id:owner,terms:{currency}}=proof.review;
  const path=join(primary,review);
  create(path,JSON.stringify(proof));
  let previous;
  for(const generation of [1,2]){
    const name=review+'.'+generation;
    // Take each capture directly from the staged rows. Neither archive is
    // constructed by reading the other or by copying the primary file.
    const catalog={format:'paired-1370202-v1',owner,review,currency,generation};
    const inodes=new Set([statSync(path).ino]);
    for(const slot of ['left','right']){
      const independent=await readAgain();
      assert.deepEqual(independent,proof);
      const target=join(stores[slot],name);
      create(target,JSON.stringify({slot,generation,proof:independent}));
      inodes.add(statSync(target).ino);
      catalog[slot]=digest(readFileSync(target));
    }
    assert.equal(inodes.size,3);
    const copy=join(stores.manifest,name);
    create(copy,JSON.stringify(catalog));
    const pin=digest(readFileSync(copy));
    assert.notEqual(pin,previous);
    create(join(stores.anchor,name),pin);
    previous=pin;
  }
  return ()=>{
    unlinkSync(path);
    assert.throws(()=>readFileSync(path),{code:'ENOENT'});
  };
}

async function laterChange(row,later){
  const {api,decision,current}=row;
  const {currency,review,editCodes}=decision.terms;
  const code=editCodes[later==='cancel_second'?1:0];
  const original=current.schedules.find(s=>s.code===code);
  if(later==='new_review'){
    const terms=await api.replaceFund(review,randomUUID(),{
      code,currency,frequency:'monthly',amount_minor:'944'
    });
    assert.equal(await api.accept({terms,repeatUntilCancelled:true,storeMethod:true}),'recorded');
  }else{
    assert.equal(await api.cancel({code,review:original.review_id,schedule:original.id}),'cancelled');
  }
  const updated=await api.portfolio();
  const others=p=>p.schedules.filter(s=>s.code!==code);
  assert.deepEqual(others(updated),others(current));
  const found=updated.schedules.find(s=>s.code===code);
  if(later==='new_review')assert(found && found.id!==original.id);
  else assert.equal(found,undefined);
}

async function fixtures(){
  const {socket,stores,primary,routes}=JSON.parse(readFileSync(0,'utf8'));
  for(const p of [primary,...Object.values(stores)])assert.match(p,/^\/tmp\/gp-copy-[a-zA-Z0-9]{6}$/);
  const db=await connection(socket),cases=[],requests=[];
  let siblings=0,replies=0;
  try{
    for(const currency of ['USD','CAD']){
      let index=0;
      for(const [i,a] of codes.entries())for(const b of codes.slice(i+1)){
        const pair=[a,b];
        const additional=['cancel_first','cancel_second','new_review'][index++];
        const scenarios=['lost_reply','before_commit'];
        if(additional)scenarios.push(additional);
        for(const fixture of scenarios){
          const row=await interruptedPair(db,routes,currency,pair,fixture!=='before_commit',
            data=>retain(stores,primary,data));
          if(fixture===additional)await laterChange(row,fixture);
          const {owner,decision,storedReplacements}=row;
          requests.push({owner,decision});
          cases.push({currency,pair,fixture,storedReplacements});
          siblings+=row.siblings;
          replies+=row.replies;
        }
      }
    }
    assert.equal(outbound,0);
    assert.equal(replies,0);
    assert.equal(siblings,590);
    assert.deepEqual(inventory(primary),[]);
    console.log(JSON.stringify({requests,cases,siblings,replies}));
  }finally{await db.end()}
}

async function rehearsal(cluster){
  const dir=()=>mkdtempSync('/tmp/gp-copy-');
  const stores={left:dir(),right:dir(),manifest:dir(),anchor:dir()},primary=dir();
  const paths=[...Object.values(stores),primary];
  const inventoryAll=()=>paths.map(inventory);
  try{
    let db=await cluster.connect();
    const routes=JSON.parse(readFileSync(process.argv[2],'utf8'));
    await setupTables(db);
    let checks=0;
    async function verifyEmpty(){
      const stats=await closed(db);
      checks++;
      // A cancellation covers both the original and its replacement.
      const {rows:[{cancelled,actions}]}=await db.query(`
        select count(*) as cancelled,count(distinct (owner_id,code)) as actions
        from gp_recurring_rehearsal.instructions where state='cancelled'
        and cancelled_at is not null and next_projection is null`);
      assert.equal(cancelled,actions*2);
      return {...stats,cancelled};
    }
    assert.deepEqual(await verifyEmpty(),{held:0,retired:0,executable:0,cancelled:0});
    // The observer retains the required generation independently of all
    // candidate files. No reader is allowed to pick an available generation.
    const confirmedGeneration=2;
    const {requests,cases,siblings,replies}=child(process.argv[1],['--fixtures'],
      {socket:db.host,stores,primary,routes});
    const files=inventoryAll();
    const lengths=files.map(f=>f.length);
    assert.deepEqual(lengths,[236,236,236,236,0]);
    const prior=await snapshot(db);
    const counts=Object.fromEntries(Object.entries(prior).map(([k,v])=>[k,v.count]));
    assert.deepEqual(counts,{reviews:238,acceptances:182,schedules:952,cancellations:4,instructions:952});
    const stats=await verifyEmpty();
    assert.deepEqual(stats,{held:822,retired:122,executable:0,cancelled:8});
    const passes=[];
    const expected=cases.map(({fixture})=>fixture==='lost_reply'?'commit_verified':
      fixture==='before_commit'?'abort_observed':'superseded');
    for(let restart=1;restart<=2;restart++){
      await cluster.restart();
      db=await cluster.connect();
      await db.query('set default_transaction_read_only=on');
      assert.deepEqual(await snapshot(db),prior);
      assert.deepEqual(await verifyEmpty(),stats);
      for(let pass=1;pass<=2;pass++){
        const {results,refused,audit}=child(fileURLToPath(new URL('paired-backup-reader.mjs',import.meta.url)),
          [],{socket:db.host,stores,requests,confirmedGeneration});
        assert.deepEqual(results,expected);
        assert.equal(Object.keys(refused).length,18);
        assert(Object.values(refused).every(n=>n===118));
        assert.equal(audit.held,118*19);
        assert.equal(audit.selects,118);
        assert.deepEqual(inventoryAll(),files);
        assert.deepEqual(await snapshot(db),prior);
        assert.deepEqual(await verifyEmpty(),stats);
        const outcomes=Object.fromEntries([...new Set(results)].map(k=>[k,results.filter(r=>r===k).length]));
        passes.push({restart,pass,outcomes,refused,...audit});
      }
    }
    assert.equal(outbound,0);
    assert.equal(checks,8);
    console.log(JSON.stringify({merchant:'1370202',mode:'offline',cases,passes,siblings,replies,counts,stats,
      lengths,confirmedGeneration,historyUnchanged:true,filesUnchanged:true,writerExited:true,splitEmptyChecks:checks,outbound},null,2));
  }finally{for(const p of paths)rmSync(p,{recursive:true,force:true})}
}
if(process.argv[2]==='--fixtures')await fixtures();
else await withCluster(rehearsal);
