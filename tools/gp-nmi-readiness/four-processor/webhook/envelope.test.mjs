import assert from 'node:assert/strict';
import {createHash, createHmac, randomBytes} from 'node:crypto';
import {test} from 'node:test';
import {readSigned} from './envelope.mjs';

const secret = randomBytes(32).toString('hex');
const nonce = 'fixture-delivery';
const sample = '{"notes": "☃ : \\"hi\\"", "rows":[{"id":1},{"id":2}]} \n';
function signature(raw) {
  const mac = createHmac('sha256',secret).update(nonce+'.').update(raw).digest('hex');
  return 't='+nonce+',s='+mac;
}
function make(raw, overrides={}, stream=raw) {
  const headers = {'Content-Type':'application/json','Webhook-Signature':signature(raw), ...overrides};
  return new Request('https://offline.invalid/',{method:'POST',body:stream,headers,duplex:'half'});
}
async function reject(request, key=secret) {
  await assert.rejects(readSigned(request,key),{message:'Invalid webhook delivery'});
}

test('exact signed UTF-8 bytes and digest survive a multi-byte split', async()=>{
  const raw=Buffer.from(sample);
  const stream=new ReadableStream({start(c){
    c.enqueue(raw.subarray(0,12));
    c.enqueue(raw.subarray(12));
    c.close();
  }});
  const request=make(raw,{'Content-Type':'application/json; charset="UTF-8"','Content-Length':String(raw.length)},stream);
  const result=await readSigned(request,secret);
  assert.deepEqual(result.payload,JSON.parse(sample));
  assert.equal(result.digest,createHash('sha256').update(raw).digest('hex'));
});

test('wrong key, body whitespace, nonce, malformed, absent and combined signatures fail',async()=>{
  await reject(make(sample),randomBytes(32).toString('hex'));
  await reject(make(sample),'');
  await reject(make(sample),' '.repeat(16));
  await reject(make(sample,{},sample.trim()));
  for (const sig of ['bad',signature(sample).replace(nonce,'other'),signature(sample)+','+signature(sample)]) {
    await reject(make(sample,{'Webhook-Signature':sig}));
  }
  const missing=make(sample);
  missing.headers.delete('Webhook-Signature');
  await reject(missing);
});

test('ambiguous headers, compression, malformed UTF-8, BOM and parser errors fail closed',async()=>{
  for (const type of ['text/plain','application/json;charset=latin1','application/json, application/json']) {
    await reject(make(sample,{'Content-Type':type}));
  }
  for (const size of ['1','2, 2','262145']) await reject(make('{}',{'Content-Length':size}));
  await reject(make(sample,{'Content-Encoding':'gzip'}));
  await reject(make(Buffer.concat([Buffer.from('{"x":"'),Buffer.of(0xff),Buffer.from('"}')])));
  for(const raw of ['','\uFEFF{}','{"x":"private",}', '[]','null','false']) await reject(make(raw));
});

test('limit measured on stream bytes, including cancellation on overflow',async()=>{
  const full='{}'.padEnd(262144);
  assert.deepEqual((await readSigned(make(full),secret)).payload,{});
  let cancelled=false;
  const stream=new ReadableStream({
    start(c){ c.enqueue(Buffer.from(full)); c.enqueue(Buffer.of(32)); },
    cancel(){ cancelled=true; }
  });
  await reject(make(full+' ',{},stream));
  assert.equal(cancelled,true);
});

test('duplicate members including escaped equivalents and complexity limits fail closed',async()=>{
  for(const raw of [
    '{"id":1,"id":1}',
    '{"x":[{"id":"a","\\u0069d":"b"}]}',
    '{"a:b":0,"a\\u003ab":1}',
    '{"__proto__":{}}',
    '{"rows":'+'['.repeat(40)+'0'+']'.repeat(40)+'}',
    JSON.stringify({rows:Array(4096).fill(null)})
  ]) await reject(make(raw));
});

test('unmasked credential or payment fields are refused even when nested',async()=>{
  for (const field of [{card_cvv:'synthetic'},{cVc:0},{account_number:12345678},
    {card:{number:'unmasked'}},{checkaba:'12345678'},{payment_token:'synthetic'}]) {
    await reject(make(JSON.stringify({rows:[field]})));
  }
  const masked={card_number:'XXXX-XXXX-XXXX-0000',card_cvv:null};
  assert.deepEqual((await readSigned(make(JSON.stringify(masked)),secret)).payload,masked);
});
