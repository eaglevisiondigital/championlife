// Disposable 1370202 recovery only. This reader has no approval, dispatch
// or retry path. Never search for a replacement file or infer an outcome
// from the current donor portfolio.
import {constants,openSync,closeSync,fstatSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {recoverPair} from './paired-recovery.mjs';

const held=Object.freeze({outcome:'held',reason:'unverified'});
const limit=64*1024;

export async function inspectPairFile(db,owner,decision,directory){
  const review=decision?.terms?.review;
  if(typeof directory!=='string' || !/^\/tmp\/gp-retained-[a-zA-Z0-9]{6}$/.test(directory) ||
    typeof review!=='string' || !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(review))return held;
  let retained;
  try{
    const fd=openSync(join(directory,review+'.json'),constants.O_RDONLY|constants.O_NOFOLLOW|constants.O_NONBLOCK);
    try{
      const info=fstatSync(fd);
      if(!info.isFile() || !info.size || info.size>limit)return held;
      const bytes=readFileSync(fd);
      if(bytes.length!==info.size)return held;
      retained=JSON.parse(bytes.toString('utf8'));
      // Only the original compact JSON encoding is eligible. Reject duplicate
      // keys, trailing bytes and invalid encoding before consulting the DB.
      if(!bytes.equals(Buffer.from(JSON.stringify(retained))))return held;
    }finally{closeSync(fd)}
  }catch{return held}
  const result=await recoverPair(db,owner,decision,retained);
  // A bad receipt must not let an isolated xid be treated as proof of failure.
  return result.outcome==='committed'?result:held;
}
