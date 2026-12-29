// Post-commit handoff for a fresh approved single gift. The only allowed request
// is one TEST transaction lookup. This has no browser or payment method.
export async function observe({config,readSecret,fetcher,rpc,confirmSale},org,session_id,id,tx,reserved){
 if(config.project!=='https://rypmibgtfdynbxcrdtvc.supabase.co'||!config.enabled||
    org!=='7fd20a07-1839-40fb-a852-3a99dd2cbb10')throw Error('Unexpected TEST scope');
 const call=(action,data)=>rpc(action,org,data);
 const found=reserved??await call('resolve_early_sale',{session_id,id});
 if(found.matched!==true)return {reserved:false};
 const lookup=found.lookup_id;
 if(!lookup||lookup===id||found.session_id!==session_id)throw Error('Wrong lookup');
 let reads=0;
 const pinned=x=>{
   if(!x.lease||x.operation!=='transaction'||x.recovery_operation!=='sale'||x.order_reference!==id||
      x.scope?.merchant_reference!=='1376550'||x.scope?.organization_id!==org||
      x.scope?.gateway_id!=='7fd20a07-1839-40fb-a852-3a99dd2cbb1f'||
      x.scope?.route_id!=='7fd20a07-1839-40fb-a852-3a99dd2cbb21'||
      x.scope?.provider!=='nmi'||x.scope?.secret_version!==1||x.scope?.route_verified!==true||
      x.scope?.processor_id!=='ccprocessora'||x.scope?.currency!=='USD'||
      x.scope?.environment!=='sandbox'||x.transaction_reference!==tx||
      x.amount_minor!=='500'||x.session_id!==session_id||x.id!==lookup)throw Error('Claim mismatch');
 };
 const claim=await call('claim',{session_id,id:lookup});
 if(claim.claimed!==true)return {reserved:true,verified:false,reads};
 pinned(claim);
 const work={session_id,id:lookup,lease:claim.lease};
 const dispatch=await call('handoff',work);
 pinned(dispatch);
 if(dispatch.lease!==claim.lease)throw Error('Lost lease');
 const onlyRead=(url,init)=>{
   if(url!=='https://sandbox.nmi.com/api/query.php'||init.method!=='POST'||init.redirect!=='error'||
      [...init.body.keys()].sort().join(',')!=='page_number,result_limit,security_key,transaction_id'||
      init.body.get('page_number')!=='0'||init.body.get('result_limit')!=='2'||
      init.body.get('transaction_id')!==tx||reads!==0)throw Error('Unexpected request');
   reads++;
   return fetcher(url,init);
 };
 const scope=dispatch.scope;
 const read={config:{...config,organization_id:org,gateway_id:scope.gateway_id},
   scope,readSecret,fetcher:onlyRead};
 let receipt;
 try{
   receipt=await confirmSale(read,dispatch,tx,async()=>{throw Error('No further automatic lookup')});
 }catch{}
 const verified=reads===1&&receipt?.authoritative===true&&receipt.status==='settled'&&
   receipt.provider_reference===tx&&receipt.amount_minor==='500'&&
   receipt.currency==='USD'&&receipt.processor_id==='ccprocessora';
 const outcome=verified?receipt:{status:'review',authoritative:false,category:'unknown'};
 const view=await call('complete',{...work,...outcome});
 return {reserved:true,verified:verified&&view?.operation_status==='settled',reads,view};
}
