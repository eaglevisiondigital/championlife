// No delivery or payment. Validate the actual HTML part and embedded source
// for every TEST notice. All reference IDs are local test fixtures.
import {strict as assert} from 'node:assert';
import {randomUUID} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {renderGivingNotice,assertBranded,noticeKinds} from './giving-email.mjs';
const source=readFileSync(new URL('../../assets/images/logo-gold.png',import.meta.url));
const sample={merchant:'1376550',sandbox:true,currency:'USD',fund:"Children's & Youth",amount_minor:500,
  order_id:randomUUID(),receipt_id:randomUUID(),schedule_id:randomUUID(),reference_id:randomUUID(),
  next_date:'2027-01-22',period_start:'2026-01-01',period_end:'2026-12-31',original_minor:500,remaining_minor:0};
assert.ok(noticeKinds.includes('receipt') && noticeKinds.includes('delivery_check') &&
  noticeKinds.includes('payment_failed') && noticeKinds.includes('recurring_failed'));
for(const currency of ['USD','CAD']){
  for(const kind of noticeKinds){
    const item={...sample,currency,...kind==='partial_refund'?{original_minor:800,remaining_minor:300}:{}};
    const message=renderGivingNotice(kind,item);
    assertBranded(message);
    assert.deepEqual(Buffer.from(message.attachments[0].content,'base64'),source);
    assert.equal(message.attachments.length,1);
    assert.equal(message.attachments[0].contentId,'champion-life-gold');
    assert.match(message.html,/src="cid:champion-life-gold"/);
    assert.doesNotMatch(message.html,/https?:\/\/|<script|<form|<iframe|filter:|[;" ]transform:/i);
    assert.ok(message.html.includes(currency+' 5.00') && message.text.includes(currency+' 5.00'));
    if(kind!=='statement') assert.match(message.html,/Children&#39;s &amp; Youth/);
    assert.throws(()=>assertBranded({...message,html:undefined}));
    assert.throws(()=>assertBranded({...message,attachments:[]}));
    assert.throws(()=>assertBranded({...message,attachments:[{...message.attachments[0],content:'AA=='}]}));
    assert.throws(()=>renderGivingNotice(kind,{...item,sandbox:false}));
  }
}
for(const kind of [null,'default','toString','constructor','unrecognized'])assert.throws(()=>renderGivingNotice(kind,sample));
for(const patch of [{merchant:'other'},{amount_minor:500.1},{currency:'EUR'},{order_id:'bad'},{receipt_id:null},
   {fund:'Hello\r\nBcc: other@example.invalid'}]) assert.throws(()=>renderGivingNotice('receipt',{...sample,...patch}));
assert.throws(()=>renderGivingNotice('recurring_started',{...sample,next_date:'2027-02-30'}));
assert.throws(()=>renderGivingNotice('partial_refund',sample));
assert.doesNotMatch(renderGivingNotice('receipt',{...sample,fund:'<img src=x>'}).html,/<img src=x>/);
console.log('PASS',noticeKinds.length,'branded TEST templates in USD and CAD. Original PNG bytes, CID, HTML, text alternative, strict event selection and refusal on missing brand.');
