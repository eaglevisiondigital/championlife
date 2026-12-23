// Only the local simulator imports this module. The hosted stage cannot call
// it. A future transport must additionally use durable claims, signed events
// and reconciled Query results before any checkout can be called complete.
import {merchant,plan,reconcile} from './plan.mjs';
function requireProof(test){if(!test)throw Error('Hold for independent review')}

// The order and fund are local joins. Never replace a conflicting gateway echo.
function agreesWithLeg(record,leg){
  return ['order','code','mid'].every(key=>!Object.hasOwn(record,key)||record[key]===leg[key]);
}

export function simulator(map) {
  const claimed=new Set();
  return async ({order,lines},test)=>{
    const p=await plan(map,order,lines);
    requireProof(!claimed.has(order));
    claimed.add(order);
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
        result.processor===leg.processor && result.reference===leg.reference && agreesWithLeg(result,leg) &&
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
        row.processor===leg.processor && row.mid===leg.mid && agreesWithLeg(row,leg) &&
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
