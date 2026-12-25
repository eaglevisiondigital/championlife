// Fresh TEST reader. Reads candidate archives and a separate current pin.
// Only synthetic inputs are used. The parent compares results to its observer.
import assert from 'node:assert/strict';
import {constants,openSync,fstatSync,closeSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {auditReader} from './paired-audit.mjs';
import {inspectBackups} from './paired-backup.mjs';

const {socket,stores,requests,confirmedGeneration}=JSON.parse(readFileSync(0,'utf8'));
const slots=['left','right','manifest','anchor'];
assert.deepEqual(Object.keys(stores),slots);
for(const dir of Object.values(stores))assert.match(dir,/^\/tmp\/gp-copy-[a-zA-Z0-9]{6}$/);
assert.equal(new Set(Object.values(stores)).size,slots.length);
function read(slot,review,generation){
  assert.match(review,/^[0-9a-f-]{36}$/);
  assert(Number.isSafeInteger(generation) && generation>0);
  try{
    const path=join(stores[slot],review+'.'+generation);
    const fd=openSync(path,constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
    try{
      const stat=fstatSync(fd);
      if(!stat.isFile() || stat.size>65536 || stat.size<1)return null;
      const bytes=readFileSync(fd);
      if(bytes.length!==stat.size)return null;
      return slot==='anchor'?bytes.toString('utf8'):bytes;
    }finally{closeSync(fd)}
  }catch{return null}
}
function load(review,generation){
  return Object.fromEntries(slots.slice(0,3).map(s=>[s,read(s,review,generation)]));
}
const results=[],refused={};
const audit=await auditReader(socket,async(db,record)=>{
  for(const item of requests){
    assert.deepEqual(Object.keys(item).sort(),['decision','owner']);
    const {owner,decision}=item,{review,currency,editCodes}=decision.terms;
    const current=load(review,confirmedGeneration),old=load(review,1),absent=load(review,3);
    assert.deepEqual(absent,{left:null,right:null,manifest:null});
    const anchor=read('anchor',review,confirmedGeneration);
    const oldAnchor=read('anchor',review,1);
    assert(oldAnchor && anchor && anchor!==oldAnchor);
    const other=requests.find(r=>r.decision.terms.currency!==currency &&
      r.decision.terms.editCodes.join()===editCodes.join());
    const foreign=load(other.decision.terms.review,confirmedGeneration);
    const mixed=JSON.parse(current.right);
    mixed.proof.schedules[1]=JSON.parse(foreign.right).proof.schedules[1];
    const oneLeg=Buffer.from(JSON.stringify(mixed));
    async function inspect(packet,reference){
      const result=await inspectBackups(db,owner,decision,confirmedGeneration,reference,packet);
      assert.equal(result.outcome,'held');
      record.held++;
      return result.evidence;
    }
    const before=record.selects;
    assert.equal(await inspect(old,oldAnchor),'unverified');
    refused.staleSetIncludingAnchor=(refused.staleSetIncludingAnchor??0)+1;
    for(const [kind,candidate] of Object.entries({
      'matching old set with old manifest':old,
      'old manifest':{...current,manifest:old.manifest},
      'both old with new manifest':{...old,manifest:current.manifest},
      'old left':{...current,left:old.left},
      'old right':{...current,right:old.right},
      'swapped roles':{...current,left:current.right,right:current.left},
      'one source twice':{...current,right:current.left},
      'missing left':{...current,left:absent.left},
      'missing right':{...current,right:absent.right},
      'missing manifest':{...current,manifest:absent.manifest},
      'truncated copy':{...current,right:current.right.subarray(0,-1)},
      'other owner and currency':foreign,
      'other currency on one side':{...current,left:foreign.left},
      'one mixed schedule':{...current,right:oneLeg}
    })){
      assert.equal(await inspect(candidate,anchor),'unverified',kind);
      refused[kind]=(refused[kind]??0)+1;
    }
    for(const [kind,reference] of [['missing anchor',read('anchor',review,3)],['damaged anchor',anchor.slice(1)],
      ['unrelated anchor',read('anchor',other.decision.terms.review,confirmedGeneration)]]){
      assert.equal(await inspect(current,reference),'unverified',kind);
      refused[kind]=(refused[kind]??0)+1;
    }
    assert.equal(record.attempts,before);
    results.push(await inspect(current,anchor));
    assert.equal(record.selects,before+1);
  }
});
console.log(JSON.stringify({results,refused,audit}));
