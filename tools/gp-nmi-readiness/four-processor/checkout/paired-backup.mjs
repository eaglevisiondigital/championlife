// Offline 1370202 evidence reconciliation. The expected cutoff digest comes
// from the independent observer, never from either candidate or its manifest.
// Read into memory only. No repair, approval, dispatch or replay capability.
import {createHash} from 'node:crypto';
import {isDeepStrictEqual as same} from 'node:util';
import {recoverPair} from './paired-recovery.mjs';

const held=evidence=>Object.freeze({outcome:'held',evidence});
const digest=b=>createHash('sha256').update(b).digest('hex');
const check=ok=>{if(!ok)throw Error('Unverified backup')};
function decode(bytes,expected){
  check(Buffer.isBuffer(bytes) && bytes.length>0 && bytes.length<=65536);
  check(digest(bytes)===expected);
  const data=JSON.parse(bytes.toString('utf8'));
  check(bytes.equals(Buffer.from(JSON.stringify(data))));
  return data;
}

export async function inspectBackups(reader,owner,decision,confirmedGeneration,expectedCutoff,packet){
  try{
    const {terms}=decision;
    check(typeof expectedCutoff==='string' && /^[a-f0-9]{64}$/.test(expectedCutoff));
    const manifest=decode(packet.manifest,expectedCutoff);
    check(manifest.format==='paired-1370202-v1' && manifest.owner===owner &&
      manifest.review===terms.review && manifest.currency===terms.currency &&
      terms.merchant==='1370202' && ['USD','CAD'].includes(terms.currency) &&
      Number.isSafeInteger(manifest.generation) && manifest.generation>0 &&
      manifest.generation===confirmedGeneration);
    const copies=['left','right'].map(slot=>{
      const copy=decode(packet[slot],manifest[slot]);
      check(copy.slot===slot && copy.generation===manifest.generation);
      return copy.proof;
    });
    const [proof,peer]=copies;
    check(same(proof,peer) && proof.review.owner_id===owner && proof.review.id===terms.review &&
      same(proof.review.terms,terms) && proof.schedules.length===2);
    const result=await recoverPair(reader,owner,decision,proof);
    if(result.outcome==='committed'){
      return held(result.historical?'superseded':'commit_verified');
    }
    if(result.reason==='aborted')return held('abort_observed');
  }catch{
    // No search for another generation or a more permissive outcome.
  }
  return held('unverified');
}
