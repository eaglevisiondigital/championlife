// Arithmetic only. No submission handler, storage, network access or card fields.
(() => {
  'use strict';
  const get=id=>document.getElementById(id);
  const form=document.querySelector('form');
  const list=get('lines');
  const rows=()=>Array.from(list.children);
  const funds=new Map(Array.from(get('additional').content.querySelectorAll('option'),o=>[o.value,o.textContent]));
  const money=new Intl.NumberFormat('en-US',{style:'currency',currency:'USD'});
  const format=cents=>money.format(cents/100)+' USD';
  const summary=get('summary');
  const error=get('error');
  form.addEventListener('submit',e=>e.preventDefault());

  function calculate(){
    let total=0;
    const items=new Map();
    for (const line of rows()) {
      const select=line.querySelector('select');
      const input=line.querySelector('input');
      if (!funds.has(select.value)) return {at:select,message:'Choose a fund.'};
      if (items.has(select.value)) return {at:select,message:'Choose a different fund or combine the amounts on one line.'};
      const match=/^([1-9][0-9]{0,3})(?:\.([0-9]{1,2}))?$/.exec(input.value.trim());
      if (!match) return {at:input,message:'Enter an amount from $1.00 to $9,999.99 for each fund.'};
      const cents=Number(match[1])*100+Number((match[2]||'').padEnd(2,'0'));
      items.set(select.value,cents);
      total+=cents;
    }
    return {items,total};
  }
  function update(){
    error.hidden=true;
    const {total}=calculate();
    get('sum').textContent=total===undefined ? (rows().every(row=>!row.querySelector('input').value) ? format(0) : 'Check amounts') : format(total);
    get('add').disabled=rows().length>=funds.size;
    rows().forEach((line,index)=>{
      line.querySelector('legend').textContent='Fund '+(index+1);
      line.querySelector('.remove')?.setAttribute('aria-label','Remove fund '+(index+1));
    });
  }
  function add(){
    const first=!list.children.length;
    if (list.children.length>=funds.size) return;
    const field=get('line').content.firstElementChild.cloneNode(true);
    const select=field.querySelector('select');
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
  list.addEventListener('input',update);
  get('add').addEventListener('click',add);
  get('review').addEventListener('click',()=>{
    const result=calculate();
    if (result.at) {
      error.textContent=result.message;
      error.hidden=false;
      result.at.focus();
      return;
    }
    const ul=summary.querySelector('ul');
    ul.replaceChildren();
    for(const [code,cents] of result.items){
      const li=document.createElement('li');
      const amount=document.createElement('strong');
      amount.textContent=format(cents);
      li.append(funds.get(code),amount);
      ul.append(li);
    }
    get('review-total').textContent=format(result.total);
    form.hidden=true;
    summary.hidden=false;
    summary.querySelector('h2').focus();
  });
  get('edit').addEventListener('click',()=>{
    summary.hidden=true;
    form.hidden=false;
    list.querySelector('select').focus();
  });
  add();
  form.hidden=false;
})();
