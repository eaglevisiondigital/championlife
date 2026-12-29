// The same donor-view assertions run on the intercepted local build and the held PR.
import assert from 'node:assert/strict';
import {mkdir, writeFile} from 'node:fs/promises';
import {join} from 'node:path';

const site='https://deploy-preview-237--championlifechurch.netlify.app';
const routes={
  online:['Champion Life',['1211','1212','1217']],
  sowgo:['SowGo Outreach',['21132','21131','4144']],
  kids:['Champion Kids',['1214']],
  youth:['Champion Youth',['1215']],
};
const labels={
  '1211':'General Offering','1212':'Tithe','1217':'Guest Minister',
  '21132':'SowGo Outreach Monthly Partner','21131':'SowGo Outreach One Time',
  '4144':'St Thomas Missions Payments','1214':'Champion Kids','1215':'Champion Youth',
};
const frequencyLabels={monthly:'Monthly',once:'One time',weekly:'Weekly',biweekly:'Every 2 weeks'};
const frequencies=Object.keys(frequencyLabels);
const currencies=['USD','CAD'];
const format=(cents,currency)=>(currency==='CAD'?'CA$':'$')+(cents/100).toFixed(2)+' '+currency;
const amounts=text=>text.match(/(?:CA)?\$[0-9,.]+ (?:USD|CAD)/g)??[];

export const heldPaths=Object.freeze([
  ...Object.keys(routes).map(key=>'/giving-test/'+key+'/'),
  '/assets/js/held-giving.js','/assets/css/held-giving.css','/assets/images/logo-gold.png',
]);

export async function checkHeldForms(page,output) {
  if(output)await mkdir(output,{recursive:true});
  const views=[],mixed=[],mixedCad=[],requests=[],unexpected=[];
  const inspect=request=>{
    const url=new URL(request.url());
    // Netlify's optional decoration is intercepted separately by restrict().
    if(request.method()==='GET' && (url.href===site+'/favicon.ico' ||
        (request.resourceType()==='script' && (url.origin==='https://netlify.live' ||
          (url.origin===site && url.pathname.startsWith('/.netlify/'))))))return;
    if(request.method()!=='GET'||!heldPaths.some(path=>url.href===site+path))
      unexpected.push([request.method(),url.hostname,url.pathname]);
    else requests.push(url.pathname);
  };
  page.on('request',inspect);
  async function capture(name){
    assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),name+' overflow');
    assert.equal(await page.locator('iframe, input:not(.amount):not([type="radio"][name="currency"]), textarea, [contenteditable], form[action], button:not([type="button"])').count(),0);
    if(!output)return null;
    await page.screenshot({path:join(output,name),fullPage:true});
    return name;
  }
  const lines=page.locator('form #lines fieldset');
  const radios=page.locator('form input[type=radio][name=currency]');
  const selectedCurrency=()=>page.locator('form input[name=currency]:checked').inputValue();
  const chooseCurrency=async currency=>{
    const input=page.locator('form input[name=currency][value='+currency+']');
    if(!await input.isChecked())await input.check();
    assert.equal(await selectedCurrency(),currency);
    assert.deepEqual(await lines.locator('.code').allInnerTexts(),Array(await lines.count()).fill(currency));
  };
  const review=page.locator('#review');
  const summary=page.locator('#summary');
  async function verifyLine(index,codes){
    const line=lines.nth(index), select=line.locator('select.fund');
    assert(await select.isVisible());
    assert(await line.locator('input.amount').isVisible());
    const frequency=line.locator('select.frequency');
    assert(await frequency.isVisible());
    assert.deepEqual(await frequency.locator('option').evaluateAll(opts=>opts.map(o=>[o.value,o.text.trim()]).sort()),
      Object.entries(frequencyLabels).sort());
    assert.equal(await frequency.inputValue(),'monthly');
    const actual=await select.locator('option').evaluateAll(opts=>opts.map(o=>[o.value,o.text.trim()]));
    assert.deepEqual(actual.sort(),codes.map(code=>[code,labels[code]]).sort());
    return select.inputValue();
  }
  async function rejected(){
    await review.click();
    const error=page.locator('#error');
    assert(await error.isVisible() && (await error.innerText()).trim());
    assert(!await summary.isVisible());
  }
  const usualAmounts=selection=>selection.map((_,i)=>(5+i)*100);
  async function reviewLines(selection,choices,currency,minor=usualAmounts(selection)){
    await review.click();
    assert(await summary.isVisible());
    const items=await summary.locator('ul#review-lines li').evaluateAll(rows=>rows.map(row=>[
      row.querySelector('span').firstChild.textContent,row.querySelector('small').innerText,
      row.querySelector('strong').innerText,
    ]));
    assert.equal(items.length,selection.length);
    const totalsMinor={};
    for(const [i,code] of selection.entries()){
      const cents=minor[i], frequency=choices[i];
      assert.deepEqual(items[i],[labels[code],frequencyLabels[frequency],format(cents,currency)]);
      totalsMinor[frequency]=(totalsMinor[frequency]||0)+cents;
    }
    const total=(await summary.locator('#review-total').innerText()).replace(/\s+/g,' ');
    // Comparing the whole set also rejects an extra grand total across frequencies.
    assert.deepEqual(amounts(total).sort(),Object.values(totalsMinor).map(n=>format(n,currency)).sort());
    const groups=await summary.locator('#review-total > div').evaluateAll(rows=>rows.map(row=>
      [row.firstChild.textContent,row.querySelector('strong').innerText]));
    assert.deepEqual(groups.sort(),Object.entries(totalsMinor).map(([frequency,cents])=>
      [frequencyLabels[frequency],format(cents,currency)]).sort());
    return totalsMinor;
  }
  async function edit(selection,choices,currency,minor=usualAmounts(selection)){
    await page.locator('#edit').click();
    assert.equal(await selectedCurrency(),currency);
    assert.equal(await lines.count(),selection.length);
    for(const [i,code] of selection.entries()){
      const line=lines.nth(i);
      assert.equal(await line.locator('select.fund').inputValue(),code);
      assert.equal(await line.locator('select.frequency').inputValue(),choices[i]);
      assert.equal(Number(await line.locator('input.amount').inputValue()),minor[i]/100);
    }
  }
  try{
    for(const width of [1366,360]){
      await page.setViewportSize({width,height:width===360?800:900});
      for(const [key,[heading,codes]] of Object.entries(routes)){
        const url=site+'/giving-test/'+key+'/';
        const response=await page.goto(url);
        assert.equal(response.status(),200);
        assert.equal(page.url(),url);
        const csp=await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
        assert(csp.includes("form-action 'none'"));
        assert.equal(csp.split('; ').find(d=>d.startsWith('connect-src ')),
          key==='online' ? 'connect-src '+site+'/gp-split/checkout' : "connect-src 'none'");
        const main=page.locator('main[data-form="gp-test-1370202-'+key+'"]');
        assert.equal((await main.locator('h1').innerText()).trim(),heading);
        const text=await page.locator('body').innerText();
        for(const marker of ['TEST','1370202','Review only.'])assert(text.includes(marker),marker);
        assert.equal(await lines.count(),1);
        assert.deepEqual(await radios.evaluateAll(list=>list.map(r=>r.value).sort()),[...currencies].sort());
        for(const currency of currencies){
          const radio=page.getByRole('radio',{name:currency,exact:true});
          assert(await radio.isVisible());
          assert.equal(await radio.inputValue(),currency);
        }
        assert.equal(await selectedCurrency(),'USD');
        const first=await verifyLine(0,codes);
        assert.equal(first,codes[0]);
        const screenshot=await capture('form-'+key+'-'+width+'.png');
        const firstAmount=lines.first().locator('input.amount');
        for(const invalid of ['0','-1','10000','9999.999']) {
          await firstAmount.fill(invalid);
          await rejected();
        }
        await firstAmount.fill('5.00');
        await page.locator('#add').click();
        assert.equal(await lines.count(),2);
        assert.equal(await verifyLine(1,Object.keys(labels)),'1211');
        await lines.nth(1).locator('select.fund').selectOption(first);
        await lines.nth(1).locator('input.amount').fill('2.00');
        await rejected();
        await lines.nth(1).locator('button.remove').click();
        assert.equal(await lines.count(),1);
        const singles=[];
        let cadScreenshot;
        for(const currency of currencies){
          await chooseCurrency(currency);
          for(const frequency of frequencies){
            await lines.first().locator('select.frequency').selectOption(frequency);
            await reviewLines([first],[frequency],currency);
            if(currency==='CAD' && frequency==='monthly')
              cadScreenshot=await capture('form-'+key+'-cad-monthly-'+width+'.png');
            await edit([first],[frequency],currency);
            singles.push({currency,frequency,amountMinor:500,display:format(500,currency),editPreserved:true});
          }
        }
        const view={key,width,url,heading,codes,first,screenshot,status:response.status(),
          netlify:await response.headerValue('x-nf-request-id'),at:new Date().toISOString(),
          rejected:['zero','negative','over-limit','fractional-cent','duplicate'],reviewed:first,editPreserved:true,
          currencies,frequencies,frequencyLabels,singles,cadScreenshot};
        views.push(view);
        // One fund on each processor, starting with this page's assigned designation.
        const selection=[first,...['1211','21132','1214','1215'].filter(c=>c!==first)];
        assert.equal(selection.length,4);
        for(const [index,code] of selection.entries()){
          if(index===0)continue;
          await page.locator('#add').click();
          assert.equal(await verifyLine(index,Object.keys(labels)),'1211');
          await lines.nth(index).locator('select.fund').selectOption(code);
          await lines.nth(index).locator('input.amount').fill(String(index+5));
        }
        if(key==='online'){
          await chooseCurrency('USD');
          const once=selection.map(()=>'once');
          for(const [i,freq] of once.entries())await lines.nth(i).locator('select.frequency').selectOption(freq);
          assert.deepEqual(await reviewLines(selection,once,'USD'),{once:2600});
          const image=await capture('form-mixed-'+width+'.png');
          await edit(selection,once,'USD');
          mixed.push({width,selection,totalMinor:2600,currency:'USD',screenshot:image,editPreserved:true});
        }
        await chooseCurrency('CAD');
        for(const [i,freq] of frequencies.entries())await lines.nth(i).locator('select.frequency').selectOption(freq);
        const entryScreenshot=await capture('form-'+key+'-cad-lines-'+width+'.png');
        const totalsMinor=await reviewLines(selection,frequencies,'CAD');
        assert.deepEqual(totalsMinor,{monthly:500,once:600,weekly:700,biweekly:800});
        const image=await capture('form-'+key+'-cad-mixed-'+width+'.png');
        await edit(selection,frequencies,'CAD');
        view.mixedCad={width,selection,currency:'CAD',frequencies,totalsMinor,screenshot:image,entryScreenshot,editPreserved:true};
        if(key==='online'){
          mixedCad.push(view.mixedCad);
          // All eight designations, two per interval. Currency switches retain
          // cents and frequencies and must never create a cross-interval total.
          const all=[...selection,'1212','1217','21131','4144'];
          const minor=[500,600,700,800,901,1002,1103,1204];
          const howOften=[...frequencies,...frequencies];
          for(let i=4;i<all.length;i++){
            await page.locator('#add').click();
            assert.equal(await verifyLine(i,Object.keys(labels)),'1211');
            await lines.nth(i).locator('.fund').selectOption(all[i]);
            await lines.nth(i).locator('.frequency').selectOption(howOften[i]);
            await lines.nth(i).locator('.amount').fill((minor[i]/100).toFixed(2));
          }
          assert(await page.locator('#add').isDisabled());
          view.allFunds=[];
          for(const currency of ['USD','CAD']){
            await chooseCurrency(currency);
            const amounts=await reviewLines(all,howOften,currency,minor);
            assert.deepEqual(amounts,{monthly:1401,once:1602,weekly:1803,biweekly:2004});
            const screenshot=await capture('form-all-'+currency+'-'+width+'.png');
            await edit(all,howOften,currency,minor);
            view.allFunds.push({selection:all,frequencies:howOften,minor,currency,totalsMinor:amounts,screenshot,editPreserved:true});
          }
        }
      }
    }
  }finally{page.off('request',inspect)}
  assert.deepEqual(unexpected,[]);
  const proof={views,mixed,mixedCad,requests,payable:false,submissions:0,tokenizations:0};
  if(output)await writeFile(join(output,'held-forms.json'),JSON.stringify(proof,null,2)+'\n');
  return proof;
}
