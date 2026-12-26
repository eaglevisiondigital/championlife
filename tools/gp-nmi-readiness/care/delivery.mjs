// Private TEST service. The caller owns the authenticated mail client and
// independent inbox reader. No SDK is initialized, registered or scheduled here.
import {isDeepStrictEqual} from 'node:util';
import {allowed,verifyInbox} from './outbox.mjs';
import {renderNotice} from './notices.mjs';
import target from '../target.json' with {type:'json'};

const from='Champion Life Giving TEST <receipts-test@auth.championlifefwb.com>';
const registered=new WeakSet();
export const isCareDelivery=value=>registered.has(value);
const check=value=>{if(!value)throw Error('Recurring TEST delivery requires review');};
const scoped=x=>x?.project==='rypmibgtfdynbxcrdtvc' && x.project===target.projectRef &&
  x.merchant==='1376550' && x.merchant===target.merchant && x.testMode===true;
const uuid=id=>typeof id==='string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/.test(id) &&
  !['142b386e-c88e-4e16-b0b5-cc6da822824a','960c7207-aea4-4036-990f-de78fcd47573'].includes(id);

export function createCareDelivery({project,merchant,testMode,resolveOwner,claimNotice,emails,now=Date.now}){
  check(scoped({project,merchant,testMode}) && typeof resolveOwner==='function' &&
    typeof claimNotice==='function' && typeof emails?.send==='function' && typeof now==='function');
  const recipientFor=async person=>{
    check(uuid(person));
    const record=await resolveOwner(person);
    check(scoped(record) && record.person===person && record.confirmed===true && allowed(record.address));
    return record.address;
  };
  async function send(envelope,tx,item){
    check(uuid(item?.id) && uuid(item.gift) && uuid(item.person));
    // Require the committed outbox reservation and its current owner. The
    // approved render, sender, recipient and transport key cannot come from UI.
    const {rows}=await tx.query(`select n.payload, n.created, s.data->>'merchant' merchant
      from gp_care_1376550.notice n join gp_care_1376550.schedule s on s.id=n.gift
      where n.id=$1 and n.gift=$2 and s.person=$3 and n.state='sending'
        and n.transport_id is null and s.data->>'busy' is null for update of s,n`,
      [item.id,item.gift,item.person]);
    check(rows.length===1 && rows[0].merchant===merchant);
    const {payload}=rows[0];
    check(payload.kind===item.kind && payload.reference===item.operation);
    const address=await recipientFor(item.person);
    const rendered=renderNotice(payload);
    const key='gp-care-1376550-'+item.id;
    check(isDeepStrictEqual(envelope,{to:[address],idempotencyKey:key,...rendered}));
    let payment=null;
    if(item.kind==='receipt'){
      check(uuid(item.operation));
      const result=await tx.query(`select reference from gp_care_1376550.operation
        where gift=$1 and id=$2 and state='paid' and reference is not null for update`,
        [item.gift,item.operation]);
      check(result.rows.length===1 && result.rows[0].reference);
      payment=result.rows[0].reference;
    }
    // The host must serialize this decision with the original receipt path.
    // A previously sent, held-by-another-writer or uncertain receipt never sends here.
    const coordinates=Object.freeze({...item,payment,idempotencyKey:key});
    const decision=await claimNotice(tx,coordinates);
    check(scoped(decision) && decision.owner==='recurring' && decision.exclusive===true &&
      decision.allowed===true && decision.personVerified===true &&
      Object.keys(coordinates).every(k=>decision[k]===coordinates[k]) &&
      (payment===null || decision.canonicalReceiptClear===true));
    const result=await emails.send({from,to:[address],...rendered},{idempotencyKey:key});
    check(!result?.error && uuid(result?.data?.id));
    return {id:result.data.id};
  }
  const delivery=Object.freeze({recipientFor,send,now});
  registered.add(delivery);
  return delivery;
}

// Only a trusted inbox reader may call this. A provider's 'delivered' state is
// not sufficient. The reader supplies decoded MIME parts and the envelope ID.
export async function observeCareInbox(db,item,readInbox){
  check(uuid(item?.id) && uuid(item.transportId) && typeof readInbox==='function');
  const mail=await readInbox(item.transportId);
  check(scoped(mail) && mail.transportId===item.transportId && mail.folder==='inbox' &&
    mail.from===from && mail.to?.length===1 && allowed(mail.to[0]) &&
    !mail.bcc?.length && !mail.cc?.length && typeof mail.receivedAt==='string' &&
    Number.isFinite(Date.parse(mail.receivedAt)) && Date.parse(mail.receivedAt)<=Date.now());
  return verifyInbox(db,{id:item.id,transportId:item.transportId,folder:mail.folder,
    subject:mail.subject,recipient:mail.to[0],receivedAt:mail.receivedAt},
    async(_,expected)=>mail.text===expected.text && mail.html===expected.html &&
      isDeepStrictEqual(mail.attachments,expected.attachments));
}
