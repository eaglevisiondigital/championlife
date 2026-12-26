// Candidate browser controller, never included in the held build. The trusted host
// supplies the authenticated TEST session and the existing NMI wallet component.
// A review click, URL parameter or public event cannot call this controller.
const origin='https://deploy-preview-268--championlifechurch.netlify.app';
const funds=new Map([['soul-fuel','21131'],['soul-partner','21132'],['soul-thomas','4144']]);
const assert=ok=>{if(!ok)throw Error('Soul Fuel is on hold');};
export function connectSoulFuel({stream,session,post,component,host,report}) {
  const code=funds.get(stream);
  assert(location.origin===origin && document.body.dataset.held==='false' && code);
  let locked=false, destroyed=false, widget;
  const current=()=>assert(!destroyed && document.body.dataset.held==='false' &&
    location.origin===origin && session.active(stream)===true);
  async function onTap(event,choice){
    current();
    assert(event.isTrusted && event.type==='click' && !locked && choice.stream===stream &&
      choice.code===code && choice.frequency===(code==='21132'?'monthly':'once') &&
      choice.recurringConsent===(code==='21132') && choice.consent===true &&
      Number.isSafeInteger(choice.cents) && choice.cents>0 &&
      ['USD','CAD'].includes(choice.currency) && ['saved','apple','google'].includes(choice.method));
    locked=true;
    const {currency,cents,frequency,consent,recurringConsent,anonymous,recognitionConsent,method}=choice;
    const payload=Object.freeze({action:'give',stream,currency,cents,frequency,consent,recurringConsent,
      anonymous,recognitionConsent,requestId:crypto.randomUUID()});
    let dispatched=false;
    async function submit(handle,extra){
      current();
      assert(!dispatched);
      dispatched=true;
      report('pending');
      try{
        const out=await post('/api/soul-fuel',handle,{...payload,...extra});
        if(!destroyed) report(['paid','declined'].includes(out.status)?out.status:'review',out.orderId);
      }catch{if(!destroyed)report('review');}
      // No automated resubmission, even after a missing response.
    }
    try{
      if(method==='saved'){
        const handle=await session.donor();
        current();
        const {method:m}=await post('/api/soul-fuel',handle,{action:'method',stream});
        assert(m && m.currency===currency && m.id && m.version);
        return await submit(handle,{id:m.id,version:m.version});
      }
      assert(choice.saveConsent===true);
      const w=await session.wallet(payload,method);
      current();
      const info=await component.createNmiToken(w.componentKey);
      current();
      assert(info.testMode===true && String(info.merchantId)==='1376550' && info.currencies.includes(currency));
      widget=component.mountNmiPayments(host,{
        tokenizationKey:w.componentKey,layout:'multiLine',appearance:{},
        paymentMethods:[method==='apple'?'apple-pay':'google-pay'],
        expressCheckoutConfig:{amount:(cents/100).toFixed(2),currency,countryCode:'US'},
        onExpressCheckout:async evt=>{
          if(dispatched || destroyed || !evt?.token)return;
          try{await submit(w.handle,{wallet:method,saveConsent:true,paymentToken:evt.token});}
          catch{if(!destroyed)report(dispatched?'review':'held');}
        }
      });
    }catch{if(!destroyed)report(dispatched?'review':'held');}
  }
  return {onTap,dispose(){destroyed=true;widget?.destroy();host.replaceChildren();}};
}
