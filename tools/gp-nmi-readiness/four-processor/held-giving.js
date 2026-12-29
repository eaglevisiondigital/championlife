// Preview arithmetic only. No storage, network access or payment controls.
(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const form=document.querySelector('form');
  const list=get('lines');
  const rows=()=>Array.from(list.children);
  const funds=new Map(Array.from(get('additional').content.querySelectorAll('option'),o=>[o.value,o.textContent]));
  const frequencies=new Map(Array.from(get('line').content.querySelectorAll('.frequency option'),o=>[o.value,o.textContent]));
  const currencies=new Map(['USD','CAD'].map(currency=>[
    currency,new Intl.NumberFormat('en-US',{style:'currency',currency})
  ]));
  const format=(cents,currency)=>currencies.get(currency).format(cents/100)+' '+currency;
  const summary=get('summary');
  const error=get('error');
  form.addEventListener('submit',e=>e.preventDefault());

  function calculate(){
    const currency=form.elements.currency.value;
    if (!currencies.has(currency)) return {at:form.querySelector('[name=currency]'),message:'Choose USD or CAD.'};
    const items=new Map();
    const totals=new Map();
    for (const line of rows()) {
      const select=line.querySelector('.fund');
      const frequency=line.querySelector('.frequency');
      const input=line.querySelector('.amount');
      if (!funds.has(select.value)) return {at:select,message:'Choose a fund.'};
      if (items.has(select.value)) return {at:select,message:'Choose a different fund or combine the amounts on one line.'};
      if (!frequencies.has(frequency.value)) return {at:frequency,message:'Choose how often to give to this fund.'};
      const match=/^([1-9][0-9]{0,3})(?:\.([0-9]{1,2}))?$/.exec(input.value.trim());
      if (!match) return {at:input,message:'Enter an amount from '+format(100,currency)+' to '+format(999999,currency)+' for each fund.'};
      const cents=Number(match[1])*100+Number((match[2]||'').padEnd(2,'0'));
      const interval=frequency.value;
      items.set(select.value,{cents,interval});
      totals.set(interval,(totals.get(interval)||0)+cents);
    }
    return {items,totals,currency};
  }

  function showTotals(target,result){
    target.replaceChildren();
    if (result.at) return;
    const heading=document.createElement('span');
    heading.textContent=result.totals.size===1?'Total':'Totals by frequency';
    target.append(heading);
    for(const [interval,cents] of result.totals){
      const line=document.createElement('div');
      const amount=document.createElement('strong');
      amount.textContent=format(cents,result.currency);
      line.append(frequencies.get(interval),amount);
      target.append(line);
    }
  }

  function update(){
    error.hidden=true;
    const currency=form.elements.currency.value;
    get('add').disabled=rows().length>=funds.size;
    rows().forEach((line,index)=>{
      line.querySelector('legend').textContent='Fund '+(index+1);
      line.querySelector('.remove')?.setAttribute('aria-label','Remove fund '+(index+1));
      line.querySelector('.code').textContent=currency;
      line.querySelector('.amount-wrap span').textContent=currency==='CAD'?'CA$':'$';
    });
    showTotals(get('sum'),calculate());
  }

  function add(){
    const first=!list.children.length;
    if (list.children.length>=funds.size) return;
    const field=get('line').content.firstElementChild.cloneNode(true);
    const select=field.querySelector('.fund');
    const remove=field.querySelector('button');
    if (first) remove.remove();
    else {
      select.replaceChildren(...get('additional').content.querySelector('select').cloneNode(true).children);
      select.value='1211';
      remove.addEventListener('click',()=>{
        field.remove();
        update();
        get('add').focus();
      });
    }
    list.append(field);
    update();
    if (!first) select.focus();
  }

  form.addEventListener('input',update);
  get('add').addEventListener('click',add);
  get('review').addEventListener('click',()=>{
    const result=calculate();
    if (result.at) {
      error.textContent=result.message;
      error.hidden=false;
      result.at.focus();
      return;
    }
    const ul=get('review-lines');
    ul.replaceChildren();
    for(const [code,{cents,interval}] of result.items){
      const li=document.createElement('li');
      const label=document.createElement('span');
      const howOften=document.createElement('small');
      const amount=document.createElement('strong');
      howOften.textContent=frequencies.get(interval);
      label.append(funds.get(code),howOften);
      amount.textContent=format(cents,result.currency);
      li.append(label,amount);
      ul.append(li);
    }
    showTotals(get('review-total'),result);
    form.hidden=true;
    summary.hidden=false;
    summary.querySelector('h2').focus();
  });
  get('edit').addEventListener('click',()=>{
    summary.hidden=true;
    form.hidden=false;
    list.querySelector('.fund').focus();
  });
  if (location.origin!=='https://deploy-preview-237--championlifechurch.netlify.app' ||
      window.top!==window.self) return;
  const route=document.querySelector('main').dataset.form;
  const params=new URLSearchParams(location.search);
  const frequency=params.get('frequency');
  const code=params.get('fund');
  // No external overrides for merchant, amount, processor or saved method.
  // Never silently convert a stale partner link into a different designation.
  if (params.size || location.hash) {
    const online=route==='gp-test-1370202-online' && code==='1211';
    const outreach=route==='gp-test-1370202-sowgo' && code===(frequency==='monthly'?'21132':'21131');
    if (location.hash || params.size!==2 || !['monthly','once'].includes(frequency) || !(online || outreach)) {
      document.querySelector('.note').textContent='This link is no longer valid. Choose a giving form above to start again.';
      return;
    }
  }
  add();
  if (code) {
    list.querySelector('.fund').value=code;
    list.querySelector('.frequency').value=frequency;
    update();
  }
  form.hidden=false;
})();
