// Evidence-loss rehearsal only. The fixture process exits before restart.
// Recovery receives the decision to look up, never the fixture's outcome,
// transaction identifier, schedule snapshot or an independent backup.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {child,inventory,snapshot,closed,setupTables} from './paired-audit.mjs';
import {mkdtempSync,readFileSync,rmSync,unlinkSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {withCluster} from './recurring.cluster.mjs';
import {codes,connection,interruptedPair} from './paired-interruptions.mjs';

const checkNetwork={attempts:0};
let splitEmptyChecks=0;
async function checkClosed(db){
  const stats=await closed(db);
  splitEmptyChecks++;
  return stats;
}
globalThis.fetch=globalThis.WebSocket=()=>{checkNetwork.attempts++;throw Error('Unexpected network')};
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
  const db=await connection(socket),requests=[],cases=[];
  let replies=0,unchangedSiblings=0;
  try{
    for(const currency of ['USD','CAD']){
      let index=0;
      for(const [i,x] of codes.entries())for(const y of codes.slice(i+1)){
        const pair=[x,y];
        for(const committed of [true,false])for(const loss of ['missing',damage[index%damage.length]]){
          const item=await interruptedPair(db,routes,currency,pair,committed,({proof})=>{
            const path=join(directory,proof.review.id+'.json');
            const raw=JSON.stringify(proof);
            writeFileSync(path,raw,{flag:'wx',mode:0o600,flush:true});
            assert.equal(readFileSync(path,'utf8'),raw);
            return ()=>{
              if(loss==='missing'){
                unlinkSync(path);
                assert.throws(()=>readFileSync(path),{code:'ENOENT'});
              }else{
                writeFileSync(path,corrupt(raw,loss),{flag:'w',flush:true});
                assert(!readFileSync(path).equals(Buffer.from(raw)));
              }
            };
          });
          replies+=item.replies;
          unchangedSiblings+=item.siblings;
          const {owner,decision}=item;
          requests.push({owner,decision});
          cases.push({currency,pair,loss,fixture:committed?'lost_reply':'before_commit',
            storedReplacements:item.storedReplacements});
        }
        index++;
      }
    }
    assert.equal(checkNetwork.attempts,0);
    assert.equal(replies,0);
    console.log(JSON.stringify({requests,cases,unchangedSiblings,replies}));
  }finally{await db.end()}
}

async function run(cluster){
  const directory=mkdtempSync('/tmp/gp-retained-');
  try{
    let db=await cluster.connect();
    const routes=JSON.parse(readFileSync(process.argv[2],'utf8'));
    await setupTables(db);
    assert.deepEqual(await checkClosed(db),{executable:0,held:0,retired:0});
    const {requests,cases,unchangedSiblings,replies}=child(process.argv[1],['--fixtures'],
      {socket:db.host,directory,routes});
    // The writer has exited. Observer comparisons never enter the readers.
    const files=inventory(directory);
    assert.equal(files.length,112);
    const prior=await snapshot(db);
    const counts=Object.fromEntries(Object.entries(prior).map(([k,v])=>[k,v.count]));
    assert.deepEqual(counts,{reviews:448,acceptances:336,schedules:1792,cancellations:0,instructions:1792});
    const stats={executable:0,held:1568,retired:224};
    assert.deepEqual(await checkClosed(db),stats);
    const passes=[];
    for(let restart=1;restart<=2;restart++){
      await cluster.restart();
      db=await cluster.connect();
      await db.query('set default_transaction_read_only=on');
      assert.deepEqual(await snapshot(db),prior);
      assert.deepEqual(await checkClosed(db),stats);
      for(let pass=1;pass<=2;pass++){
        const read=child(fileURLToPath(new URL('paired-loss-reader.mjs',import.meta.url)),[],
          {socket:db.host,directory,requests});
        const {reads,...audit}=read;
        assert.deepEqual(reads,cases.map(row=>noQuery.has(row.loss)?0:1));
        assert.equal(audit.held,224);
        assert.deepEqual(inventory(directory),files);
        assert.deepEqual(await snapshot(db),prior);
        assert.deepEqual(await checkClosed(db),stats);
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
