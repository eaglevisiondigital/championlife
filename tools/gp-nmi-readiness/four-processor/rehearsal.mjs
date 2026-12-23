// Local fixtures only. The hosted stage cannot call this module. A deployed
// transport must use transactional database claims and signed event evidence.
import {createHash} from 'node:crypto';
import {lstat,open,realpath} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {dirname,join} from 'node:path';
import {merchant,plan,reconcile} from './plan.mjs';
function requireProof(test){if(!test)throw Error('Hold for independent review')}

// The caller supplies the same private scratch directory on every restart.
// Never recreate a missing store or release a claim after an uncertain result.
// A claim contains no payment data. Its only identifier is a synthetic order hash.
async function claimOrder(directory,order){
  requireProof(typeof directory==='string' && directory.length>0);
  try{
    const dir=await realpath(directory);
    const stat=await lstat(directory);
    requireProof(stat.isDirectory() && stat.uid===process.getuid() && !(stat.mode&0o077) &&
      dirname(dir)===await realpath(tmpdir()));
    const id=createHash('sha256').update(merchant+':'+order).digest('hex');
    const file=await open(join(dir,id+'.claim'),'wx',0o600);
    try{await file.sync()} finally{await file.close()}
    const parent=await open(dir,'r');
    try{await parent.sync()} finally{await parent.close()}
  }catch{requireProof(false)}
}

// Only normalized fixture responses are accepted. The per-leg reference is
// the gateway order ID. The shared checkout order and code are local joins.
function agreesWithLeg(record,leg,vault,initial,sale){
  const expected={...leg,amount:(Number(leg.amount_minor)/100).toFixed(2),
    customer_vault_id:vault,initial_transaction_id:initial,
    merchant,testMode:true,transaction:record.transaction,
    ...(sale?{approved:true}:{status:record.status})};
  return Object.getPrototypeOf(record)===Object.prototype &&
    Object.keys(record).every(k=>Object.hasOwn(expected,k) && record[k]===expected[k]);
}

export function simulator(map,directory) {
  return async ({order,lines},test)=>{
    const p=await plan(map,order,lines);
    await claimOrder(directory,p.order);
    const {testMode,merchantId,processors,vaultAcrossRoutes,consent}=await test.inspect();
    requireProof(testMode===true && merchantId===merchant && vaultAcrossRoutes===true && consent===true &&
      processors.length===4 && p.legs.every(l=>processors.some(x=>x.active===true &&
        x.processor===l.processor && x.mid===l.mid && x.currencies.includes(l.currency))));
    const token=await test.tokenize();
    requireProof(typeof token==='string' && token.startsWith('fixture-token-'));
    let vault,initial;
    const records=[],ids=new Set();
    for(const leg of p.legs){
      requireProof(await test.stillInTestMode(merchant)===true);
      const method=vault ? {customer_vault_id:vault} : {payment_token:token};
      const request={
        amount:(Number(leg.amount_minor)/100).toFixed(2),currency:leg.currency,
        processor_id:leg.processor,order_details:{order_id:leg.reference},
        payment_details:method,customer_receipt:false,dup_seconds:1200,
        ...(vault?{cit_mit:{stored_credential_indicator:'used',initiated_by:'customer',initial_transaction_id:initial}}:
          {customer_vault:{add_customer:true},cit_mit:{stored_credential_indicator:'stored',initiated_by:'customer'}})
      };
      const result=await test.sale(request);
      requireProof(result?.testMode===true && result.merchant===merchant && result.approved===true &&
        result.processor===leg.processor && result.reference===leg.reference &&
        agreesWithLeg(result,leg,vault??result.customer_vault_id,initial??result.transaction,true) &&
        typeof result.transaction==='string' && /^[a-zA-Z0-9_-]{1,100}$/.test(result.transaction) &&
        !ids.has(result.transaction));
      ids.add(result.transaction);
      if(!vault){
        vault=result.customer_vault_id;
        requireProof(typeof vault==='string' && vault.startsWith('fixture-vault-'));
        initial=result.transaction;
      }
      const row=await test.lookup(leg.reference,result.transaction);
      requireProof(row?.transaction===result.transaction && row.reference===leg.reference &&
        row.processor===leg.processor && row.mid===leg.mid && agreesWithLeg(row,leg,vault,initial,false) &&
        row.amount_minor===leg.amount_minor && row.currency===leg.currency &&
        row.merchant===merchant && row.testMode===true && ['captured','settled'].includes(row.status));
      records.push({order:leg.order,code:leg.code,...row});
    }
    // The independent fixture inventory ties each processor to its actual MID.
    // The proof fails unless this mapping and final settlement are evidenced.
    const count=reconcile(p,records);
    return {order,count,records};
  };
}
