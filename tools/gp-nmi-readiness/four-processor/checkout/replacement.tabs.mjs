// Offline two-tab test harness only. No product page, HTTP endpoint, form or SDK.
import assert from 'node:assert/strict';
import {randomUUID} from 'node:crypto';
import {createRequire} from 'node:module';

const {chromium}=createRequire(new URL('../../../backend-tests/package.json',import.meta.url))('playwright');

async function display(page,terms) {
  await page.setContent(`<!doctype html>
    <meta http-equiv="Content-Security-Policy" content="default-src 'none'; form-action 'none'">
    <h1>Offline TEST rehearsal</h1><p></p>
    <label>Amount in cents <input id="amount"></label>
    <label><input type="checkbox" id="store">Store method</label>
    <label><input type="checkbox" id="repeat">Repeat until cancelled</label>`);
  await page.evaluate(t=>{
    const amount=document.querySelector('#amount');
    const line=t.lines[0];
    document.querySelector('p').textContent=[t.currency,line.title,line.frequency,line.next,t.disclosure].join(' · ');
    document.querySelector('p').dataset.review=JSON.stringify(t);
    amount.value=line.amount_minor;
    amount.addEventListener('input',()=>{
      for(const box of document.querySelectorAll('[type=checkbox]'))box.checked=false;
      delete document.querySelector('p').dataset.review;
    });
  },terms);
}

const decision=page=>page.evaluate(()=>({
  terms:JSON.parse(document.querySelector('p').dataset.review??'null'),
  storeMethod:document.querySelector('#store').checked,
  repeatUntilCancelled:document.querySelector('#repeat').checked
}));

export async function checkTabs({first,second}) {
  const browser=await chromium.launch({executablePath:process.env.TEST_CHROMIUM_BIN||'/usr/bin/chromium',
    args:['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND']});
  try {
    const context=await browser.newContext({offline:true,serviceWorkers:'block'});
    let requests=0;
    context.on('request',()=>{requests++});
    await context.route('**/*',route=>route.abort());
    const edit=await context.newPage(), stale=await context.newPage();
    const cases=[];
    for(const currency of ['USD','CAD']){
      const gift=amount_minor=>({currency,lines:[{code:'1211',frequency:'monthly',amount_minor}]});
      const oldId=randomUUID(), newId=randomUUID(), anchor='2028-01-31';
      const old=await first.review(oldId,gift('500'),anchor);
      for (const page of [edit,stale]){
        await display(page,old);
        await page.check('#store');
        await page.check('#repeat');
        assert.deepEqual(await decision(page),{terms:old,storeMethod:true,repeatUntilCancelled:true});
      }
      await edit.fill('#amount','725');
      assert.deepEqual(await decision(edit),{terms:null,storeMethod:false,repeatUntilCancelled:false});
      const fresh=await first.replace(oldId,newId,gift(await edit.inputValue('#amount')),anchor);
      assert.equal(fresh.review,newId);
      assert.equal(fresh.lines[0].amount_minor,'725');
      await display(edit,fresh);
      const prior=await decision(stale);
      assert.deepEqual(prior,{terms:old,storeMethod:true,repeatUntilCancelled:true});
      const expected=/Recurring rehearsal held/;
      await assert.rejects(second.accept(prior),expected);
      await assert.rejects(second.accept({...prior,terms:{...prior.terms,review:newId}}),expected);
      await assert.rejects(first.accept(await decision(edit)),expected);
      await edit.check('#store');
      await assert.rejects(first.accept(await decision(edit)),expected);
      assert.deepEqual((await second.inspect(newId)).schedules,[]);
      await edit.check('#repeat');
      assert.equal(await first.accept(await decision(edit)),'recorded');
      const {schedules}=await second.inspect(newId);
      assert.equal(schedules.length,1);
      const [s]=schedules;
      assert.deepEqual([s.state,s.code,s.currency,s.amount_minor,s.next_projection],
        ['held','1211',currency,725,'2028-02-29']);
      assert.equal(await first.cancel({review:newId,code:s.code,schedule:s.id}),'cancelled');
      await assert.rejects(second.accept(await decision(stale)),expected);
      const after=(await second.inspect(newId)).schedules;
      assert.equal(after.length,1);
      assert.deepEqual([after[0].id,after[0].state,after[0].next_projection],[s.id,'cancelled',null]);
      cases.push({currency,oldMinor:500,newMinor:725,checksCleared:true,staleRefused:true,
        copiedRefused:true,incompleteRefused:2,recorded:1,revived:0});
    }
    assert.equal(requests,0);
    return {harness:'offline Chromium',tabs:2,requests,cases};
  } finally { await browser.close(); }
}
