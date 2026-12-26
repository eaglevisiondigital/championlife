// A separate read-only rehearsal. Never load an SDK, request donor
// information, read credentials or connect to a merchant endpoint.
(async()=>{
  const status=document.querySelector('#status');
  try{
    const origin='https://deploy-preview-237--championlifechurch.netlify.app';
    if(location.origin!==origin||location.search||location.hash)throw Error();
    const res=await fetch('https://rypmibgtfdynbxcrdtvc.supabase.co/functions/v1/gp-test-four-routes',
      {credentials:'omit',redirect:'error',signal:AbortSignal.timeout(8000)});
    if(!res.ok)throw Error();
    const data=await res.json();
    const funds=new Map(/* APPROVED_TITLES */);
    const expected={1211:'Online',1212:'Online',1217:'Online',1214:'Kids',1215:'Youth',
      21132:'SowGo',21131:'SowGo',4144:'SowGo'};
    if(data.simulated!==true||data.payable!==false||data.submissions!==0||data.tokenizations!==0||
       !['keys_required','recheck_test_mode'].includes(data.stage)||data.plans.length!==2||
       new Set(data.plans.map(x=>x.order)).size!==2)throw Error();
    for(const [i,{order,legs}] of data.plans.entries()){
      if(!/^[a-f0-9-]{36}$/.test(order)||legs.length!==(i?8:4)||
        new Set(legs.map(l=>l.code)).size!==legs.length||new Set(legs.map(l=>l.destination)).size!==4||
        legs.some(l=>!funds.has(l.code)||l.destination!==expected[l.code]||
          l.currency!=='USD'||l.amount_minor!=='100'))throw Error();
    }
    const buttons=[...document.querySelectorAll('nav button')];
    function display(n){
      buttons.forEach((b,i)=>b.setAttribute('aria-pressed',String(i===n)));
      const {legs,order}=data.plans[n];
      document.querySelector('#count').textContent=legs.length+' planned transactions';
      document.querySelector('#ref').textContent='Sample order · '+order;
      document.querySelector('ul').replaceChildren(...legs.map(({code,destination})=>{
        const row=document.createElement('li'),label=document.createElement('div');
        const route=document.createElement('small'),amt=document.createElement('strong');
        label.textContent=funds.get(code);
        route.textContent='Fund '+code+' · '+destination+' processor';
        amt.textContent='$1.00';
        label.append(route);row.append(label,amt);return row;
      }));
      document.querySelector('#total').textContent='USD '+legs.length+'.00';
    }
    buttons.forEach((b,i)=>b.onclick=()=>display(i));
    display(0);
    status.textContent=data.stage==='keys_required'?'On hold. Waiting for the merchant keys.':'On hold. Verify the merchant keys and current test mode before any supervised checkout.';
    document.querySelector('section').hidden=false;
  }catch{status.textContent='Route plan unavailable. No payment can be submitted.'}
})();
