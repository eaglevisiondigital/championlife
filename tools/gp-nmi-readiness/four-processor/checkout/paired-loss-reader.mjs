// Test child. Input contains no routing map, separate transaction IDs,
// fallback evidence, expected outcomes or payment credentials.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditReader} from './paired-audit.mjs';
import {inspectPairFile} from './paired-file.mjs';

const {socket,directory,requests}=JSON.parse(readFileSync(0,'utf8'));
assert.match(directory,/^\/tmp\/gp-retained-[a-zA-Z0-9]{6}$/);
const result=await auditReader(socket,async(reader,audit)=>{
  for(const item of requests){
    assert.deepEqual(Object.keys(item).sort(),['decision','owner']);
    const before=audit.selects;
    const outcome=await inspectPairFile(reader,item.owner,item.decision,directory);
    assert.deepEqual(outcome,{outcome:'held',reason:'unverified'});
    audit.reads.push(audit.selects-before);
    audit.held++;
  }
});
console.log(JSON.stringify(result));
