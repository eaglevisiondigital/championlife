// No Edge listener, external calls, environment reads, packets, signing or verification.
// Parse the TypeScript, evaluate only the status formatter, then audit source bindings.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import test from 'node:test';
import { runInNewContext } from 'node:vm';

const source=stripTypeScriptTypes(readFileSync(new URL('./edge.ts',import.meta.url),'utf8'));
function section(start,end) {
  const a=source.indexOf(start), b=source.indexOf(end,a+1);
  assert(a>=0 && b>a);
  return source.slice(a,b);
}
const formatter=section('const handoffReasons','function pubkey(');
assert.doesNotMatch(formatter,/Deno|fetch|console|handoff\(|pin\(|verify\(|import\s/);
const {status,codes}=runInNewContext(formatter+'\n({status:handoffReadiness,codes:[...handoffReasons]})',
  Object.create(null), {timeout:1000,contextCodeGeneration:{strings:false,wasm:false}});
const serialise=callback=>JSON.parse(JSON.stringify(status(callback)));

const checks = [
  ['supervisor_read', "const supervisor=pin('SUPERVISOR_VERIFY')"],
  ['observer_read', "const observer=pin('OBSERVER_VERIFY')"],
  ['verifiers_absent', 'check(supervisor || observer)'],
  ['supervisor_absent', 'check(supervisor)'],
  ['observer_absent', 'check(observer)'],
  ['verifiers_identical', 'check(supervisor!==observer)'],
  ['handoff_read', "const raw=pin(scope.toUpperCase()+'_HANDOFF')"],
  ['handoff_absent', 'check(raw)'],
  ['packet_json', 'const packet=JSON.parse(raw'],
  ['packet_object', 'check(packet &&'],
  ['payload_type', "check(typeof packet.payload==='string')"],
  ['payload_size', 'check(packet.payload.length<=16384)'],
  ['signature_format', "check(typeof packet.signature==='string' && /^[A-Za-z0-9_-]{86}$/.test(packet.signature))"],
  ['signature_verify_error', "const valid=verify(null,Buffer.from(packet.payload),other,Buffer.from(packet.signature,'base64url'))"],
  ['signature_invalid', 'check(valid)'],
  ['payload_json', 'const h=JSON.parse(packet.payload)'],
  ['payload_object', 'check(h &&'],
  ['payload_noncanonical', 'check(JSON.stringify(h)===packet.payload)'],
  ['release_mismatch', 'check(h.release===release)'],
  ['role_mismatch', 'check(h.role===scope)'],
  ['project_mismatch', 'check(h.project===project)'],
  ['merchant_mismatch', 'check(h.merchant===merchant)'],
  ['until_invalid', 'check(Number.isSafeInteger(h.untilMs))'],
  ['from_invalid', 'check(Number.isSafeInteger(h.fromMs))'],
  ['window_order', 'check(h.fromMs<h.untilMs)'],
  ['window_too_long', 'check(h.untilMs-h.fromMs<=60000)'],
  ['handoff_expired', 'check(h.untilMs>now)'],
  ['handoff_not_current', 'check(h.fromMs<=now)'],
];
const keyChecks=[
  ['format','check(/^[a-zA-Z0-9_-]{43}$/.test(encoded))'],
  ['encoding',"const raw=Buffer.from(encoded,'base64url')"],
  ['import','return createPublicKey(']
];
const reasons=[...checks.map(([id])=>id),...['supervisor','observer'].flatMap(who=>
  keyChecks.map(([id])=>who+'_'+id))];

test('Each outer predicate maps to a distinct allowlisted stage in order',()=>{
  assert.equal(reasons.length,34);
  assert.equal(new Set(reasons).size,reasons.length);
  assert.deepEqual([...codes].sort(),reasons.slice().sort());
  const validation=section('function handoff(', 'async function operator(');
  const key=section('function pubkey(', 'function handoff(');
  for(const [part,entries,prefix] of [[validation,checks,"mark('"],[key,keyChecks,"mark(source+'_"]]){
    let last=-1;
    for(const [id,predicate] of entries){
      const marker=prefix+id+"');";
      const at=part.indexOf(marker);
      assert(at>last && part.indexOf(marker,at+1)===-1, id);
      assert(part.slice(at+marker.length).trimStart().startsWith(predicate),id);
      last=at;
    }
  }
  for(const who of ['supervisor','observer']){
    assert.match(validation,new RegExp("pubkey\\("+who+"\\s*, '"+who+"', mark\\)"));
  }
  assert.match(key,/raw\.length===32 && raw\.toString\('base64url'\)===encoded/);
  assert.doesNotMatch(key+validation,/console\.|Response\.|fetch\(/);
});

test('Formatter only reports the last fixed marker and never the thrown value',()=>{
  const sentinel='synthetic unsendable detail';
  for(const reason of reasons){
    const out=serialise(mark=>{
      mark('supervisor_read');
      mark(reason);
      throw new Error(sentinel);
    });
    assert.deepEqual(out,{signed_handoff:false,stage:reason});
  }
  for(const bad of [undefined,sentinel,'handoff_current',{},null]){
    assert.deepEqual(serialise(mark=>{if(bad!==undefined)mark(bad);throw sentinel;}),
      {signed_handoff:false,stage:'handoff_unclassified'});
  }
  assert.deepEqual(serialise(()=>sentinel),{signed_handoff:true,stage:'handoff_current'});
});

test('GET retains the pinned role and release, POST does not publish the diagnostic',()=>{
  for(const [role,slug] of [['issuer','issuer'],['runner','checkout'],['stop','stop']]){
    assert(source.includes(role+": ['gp-1370202-acceptance-"+slug+"'"));
  }
  const get=section("if(req.method==='GET'){","check(req.method==='POST'");
  assert.match(get,/await database\(undefined,undefined,[^\n]+;\s+const readiness=handoffReadiness\(handoff\);/);
  assert.match(get,/Response\.json\(\{merchant,scope,release,role_verified:true,\.\.\.readiness,\s*retry_automatically:false\},\{headers:noCache\}\)/);
  const post=source.slice(source.indexOf("check(req.method==='POST'"));
  assert.match(post,/const \{verifier,h\}=handoff\(\);/);
  assert.doesNotMatch(post,/handoffReadiness|handoffReasons|console\./);
});
