// TEST 1376550 only. The held preview never imports this module. No card data
// in application inputs, no second sale on an ambiguous reply, no email API.
(()=>{
  'use strict';
  const origin='https://deploy-preview-237--championlifechurch.netlify.app';
  const project='https://rypmibgtfdynbxcrdtvc.supabase.co';
  const org='7fd20a07-1839-40fb-a852-3a99dd2cbb10';
  const form='7fd20a07-1839-40fb-a852-3a99dd2cbb11';
  const methodName={card:'card',apple:'apple-pay',google:'google-pay'};
  const check=v=>{if(!v)throw Error('Quick give held');};
  const uuid=v=>typeof v==='string'&&/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(v);
  function load(path){
    return new Promise((resolve,reject)=>{
      const script=document.createElement('script');
      script.src=path;
      script.onload=resolve;
      script.onerror=reject;
      document.head.append(script);
    });
  }
  function tag(type,text,props={}){
    const item=document.createElement(type);
    item.textContent=text;
    return Object.assign(item,props);
  }
  function input(parent,label,type,auto){
    const element=tag('input','',{type,required:true,autocomplete:auto});
    const control=tag('label',label+' ');
    control.append(element);parent.append(control);
    return element;
  }
  function finalState(r,sid,line,currency){
    const leg=r?.legs?.[0],receipt=r?.receipt,detail=receipt?.funds?.[0];
    if(r?.sandbox!==true||r.session_id!==sid||r.currency!==currency||r.legs?.length!==1||
      r.total_minor!==line.amount_minor||leg.amount_minor!==line.amount_minor||
      leg.fund_id!==line.fund_id||leg.id!==line.id)return 'review';
    if(r.status==='declined'&&!receipt&&leg.status==='failed'&&
      (!r.operation_status||r.operation_status==='failed'))return 'declined';
    if(r.status!=='success'||leg.status!=='settled'||receipt?.session_id!==sid||receipt.sandbox!==true||
      receipt.currency!==currency||receipt.total_minor!==line.amount_minor||receipt.funds?.length!==1||
      detail?.amount_minor!==line.amount_minor||detail.fund_id!==line.fund_id||
      (detail.leg_id&&detail.leg_id!==line.id)||receipt.refunded_minor!==undefined||
      (r.operation_status && r.operation_status!=='settled'))return 'review';
    if(line.frequency==='monthly' && !r.recurring?.some(s=>s.status==='active'&&s.fund_id===line.fund_id&&
      s.frequency==='monthly'&&s.currency===currency&&s.amount_minor===line.amount_minor))return 'review';
    return 'success';
  }
  async function mount(container,raw,report){
    const plan=Object.freeze({...raw});
    const {code,cents,currency,frequency,method}=plan;
    const cfg=window.CHAMPION_LIFE_SUPABASE;
    check(document.body.dataset.held==='false' && location.origin===origin && cfg?.url===project &&
      /^sb_publishable_[a-zA-Z0-9_-]+$/.test(cfg.publishableKey) && ['USD','CAD'].includes(currency) &&
      ['once','monthly'].includes(frequency) && Number.isSafeInteger(cents)&&cents>=1&&cents<=1e12 &&
      ['1211','1212','1217','21131','21132','4144'].includes(code) &&
      (method==='saved'||Object.hasOwn(methodName,method)));
    let closed=false,busy=false,handed=false,widget,challengeId,bearer;
    const current=()=>check(!closed && document.body.dataset.held==='false');
    const emit=(state,message)=>{if(!closed)report({state,message});};
    const unavailable=()=>emit('unavailable','TEST giving is unavailable. No new gift was submitted.');
    const stop=()=>{closed=true;widget?.destroy();bearer=null;
      if(challengeId!=null)window.turnstile?.remove(challengeId);container.replaceChildren();};
    const finish=(state,id)=>{
      if(closed)return;
      container.replaceChildren();
      const tail=uuid(id)?' Order '+id+'.':'';
      if(state==='success')emit(state,'TEST gift confirmed. Check your receipt separately.'+tail);
      else if(state==='declined')emit(state,'The TEST payment was declined.'+tail);
      else emit('review','Check the order before giving again. Do not submit another gift.'+tail);
    };
    const requestId=crypto.randomUUID();
    const recurring=frequency==='monthly';
    const money=currency+' '+(cents/100).toFixed(2);
    const submitText=recurring?'Start '+money+' monthly TEST gift':'Confirm '+money+' TEST gift';
    const post=async(url,body,headers)=>{
      current();
      const response=await fetch(url,{method:'POST',cache:'no-store',redirect:'error',credentials:'omit',
        headers:{'Content-Type':'application/json',...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(45000)});
      check(response.ok);return response.json();
    };
    const call=body=>post(project+'/functions/v1/nmi-giving',{organization_id:org,...body},{apikey:cfg.publishableKey});
    if(!window.CHAMPION_NMI_GIVING)await load('/assets/js/nmi-giving-config.js');
    const giving=window.CHAMPION_NMI_GIVING;
    check(giving?.enabled && giving.origin===origin && giving.project===project && giving.funds.length===9);
    const fund=giving.funds.find(f=>f.code===code);
    check(uuid(fund?.id));
    const info=await call({action:'form',form_id:form});
    current();
    check(info.available===true && info.sandbox===true && info.form_id===form && info.confirmation_ready===true &&
      info.currencies?.includes(currency)&&info.line_frequencies?.includes(frequency) &&
      (!recurring||info.monthly_allowed===true) && info.funds?.length===giving.funds.length &&
      info.funds.every((f,i)=>f.id===giving.funds[i].id && f.label===giving.funds[i].label && f.purpose==='charitable_contribution'));
    const line={fund_id:fund.id,amount_minor:String(cents),frequency};
    const panel=tag('form','');
    panel.onsubmit=e=>e.preventDefault();
    container.replaceChildren(panel);
    const consent=()=>input(panel,recurring?'I authorize this TEST gift every month until I cancel.':'I authorize this one-time TEST gift.','checkbox','off');
    const button=text=>{const el=tag('button',text,{className:'primary',type:'button'});panel.append(el);return el;};
    if(method==='saved'){
      const email=input(panel,'TEST email','email','username');
      const password=input(panel,'Password','password','current-password');
      const login=button('Sign in to use a saved card');
      const saved=body=>post('/api/quick-saved',body,{Authorization:'Bearer '+bearer});
      login.onclick=async()=>{
        if(busy||!panel.reportValidity())return;
        busy=true;login.disabled=true;
        try{
          const session=await post(project+'/auth/v1/token?grant_type=password',
            {email:email.value,password:password.value},{apikey:cfg.publishableKey});
          password.value='';
          check(typeof session.access_token==='string'&&session.access_token);
          bearer=session.access_token;
          const {methods}=await saved({action:'methods'});
          current();panel.replaceChildren();
          const choices=methods.filter(x=>uuid(x.id)&&Number.isInteger(x.version)&&x.currency===currency&&
            x.fundId===fund.id&&/^\d{4}$/.test(x.last4)&&/^20\d\d-(0[1-9]|1[0-2])$/.test(x.expiry)&&
            x.expiry>=new Date().toISOString().slice(0,7));
          check(choices.length);
          const select=tag('select','');select.setAttribute('aria-label','Saved card');
          choices.forEach((m,i)=>select.append(tag('option','•••• '+m.last4+' · '+m.expiry,{value:String(i)})));
          panel.append(select);
          const agree=consent(),submit=button(submitText);
          busy=false;
          submit.onclick=async()=>{
            if(busy||handed||!agree.checked)return;
            const chosen=choices[Number(select.value)];
            if(!chosen)return;
            busy=handed=submit.disabled=true;
            emit('busy','Checking your TEST gift…');
            try{
              const r=await saved({action:'submit',id:chosen.id,version:chosen.version,fundId:fund.id,currency,
                cents,frequency,requestId,consent:true,recurringConsent:recurring});
              finish(r.status==='paid'&&uuid(r.orderId)?'success':r.status==='declined'?'declined':'review',r.orderId);
            }catch{finish('review');}finally{bearer=null;}
          };
        }catch{password.value='';bearer=null;panel.replaceChildren();unavailable();}
      };
    }else{
      const name=input(panel,'Name','text','name'),email=input(panel,'TEST receipt email','email','email');
      name.maxLength=120;email.maxLength=254;
      const challenge=tag('div','');panel.append(challenge);
      const proceed=button('Continue to secure payment');
      proceed.disabled=true;
      if(!window.turnstile)await load('https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit');
      current();
      let challengeToken;
      challengeId=window.turnstile.render(challenge,{sitekey:giving.siteKey,action:'nmi_giving',
        callback(token){challengeToken=token;proceed.disabled=busy||closed||!token;},
        'expired-callback'(){challengeToken=null;proceed.disabled=true;}});
      proceed.onclick=async()=>{
        if(busy||!challengeToken||!panel.reportValidity())return;
        busy=proceed.disabled=true;
        const capability=Array.from(crypto.getRandomValues(new Uint8Array(32)),x=>x.toString(16).padStart(2,'0')).join('');
        try{
          const order=await call({action:'create',form_id:form,request_key:requestId,capability,
            receipt_email:email.value,donor_name:name.value,frequency,currency,lines:[line],challenge_token:challengeToken});
          const sid=order.session_id,leg=order.legs?.[0];
          check(uuid(sid)&&order.order_ready===true&&order.sandbox===true&&order.currency===currency&&
            order.total_minor===line.amount_minor&&order.legs?.length===1&&uuid(leg.id)&&leg.status==='created'&&
            leg.amount_minor===line.amount_minor&&leg.fund_id===fund.id&&leg.frequency===frequency&&
            leg.merchant_reference==='1376550'&&(!leg.currency||leg.currency===currency)&&
            /^[A-Za-z0-9]{6}(-[A-Za-z0-9]{6}){3}$/.test(leg.component_key));
          current();
          if(!window.NmiSandboxComponent)await load('/assets/js/nmi-component.js');
          current();
          const sdk=window.NmiSandboxComponent;
          const meta=await sdk.createNmiToken(leg.component_key);
          current();check(meta.testMode===true&&String(meta.merchantId)==='1376550'&&meta.currencies.includes(currency));
          panel.replaceChildren();
          const agree=consent(),host=tag('div','');
          panel.append(host);
          const confirm=button(submitText);
          let payment=null;busy=false;
          const ready=()=>{confirm.disabled=busy||!payment||!agree.checked;};
          const select=event=>{
            if(closed||busy||handed)return;
            payment=typeof event?.token==='string'&&/^[a-zA-Z0-9_-]{8,256}$/.test(event.token)&&
              /[A-Za-z]/.test(event.token)?event.token:null;
            ready();
          };
          agree.onchange=ready;ready();
          widget=sdk.mountNmiPayments(host,{tokenizationKey:leg.component_key,layout:'multiLine',
            paymentMethods:[methodName[method]],appearance:{},
            expressCheckoutConfig:{amount:(cents/100).toFixed(2),currency,countryCode:'US'},
            onChange:event=>{if(method==='card')select(event.complete?event:null);},
            onExpressCheckout:event=>{if(method!=='card')select(event);}});
          confirm.onclick=async()=>{
            if(closed||busy||handed||!payment||!agree.checked)return;
            const token=payment;payment=null;
            busy=handed=confirm.disabled=true;
            emit('busy','Checking your TEST gift…');
            widget.destroy();widget=null;
            const base={session_id:sid,capability};
            let state='review';
            const verify=r=>finalState(r,sid,{...line,id:leg.id},currency);
            try{state=verify(await call({...base,action:'execute',leg_id:leg.id,operation:'sale',
              request_key:crypto.randomUUID(),save_method:recurring,payment_token:token}));}catch{}
            // Never reissue execute. Only status reads may follow an uncertain result.
            for(const delay of [1000,2000,4000]){
              if(closed||state!=='review')break;
              await new Promise(resolve=>setTimeout(resolve,delay));
              try{state=verify(await call({...base,action:'status'}));}catch{break;}
            }
            finish(state,sid);
          };
        }catch{panel.replaceChildren();unavailable();}
      };
    }
    emit('ready',method==='saved'?'Sign in to see eligible cards.':'Enter your TEST receipt details.');
    return {destroy:stop};
  }
  window.GPQuick=Object.freeze({mount});
})();
