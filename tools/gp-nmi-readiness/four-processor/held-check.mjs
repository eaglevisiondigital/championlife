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
export const heldPaths=Object.freeze([
  ...Object.keys(routes).map(key=>'/giving-test/'+key+'/'),
  '/assets/js/held-giving.js','/assets/css/held-giving.css','/assets/images/logo-gold.png',
]);

export async function checkHeldForms(page,output) {
  if(output)await mkdir(output,{recursive:true});
  const views=[],mixed=[],requests=[],unexpected=[];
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
    assert.equal(await page.locator('iframe, input:not(.amount), textarea, [contenteditable], form[action], button:not([type="button"])').count(),0);
    if(!output)return null;
    await page.screenshot({path:join(output,name),fullPage:true});
    return name;
  }
  const lines=page.locator('form fieldset');
  const review=page.locator('#review');
  const summary=page.locator('#summary');
  async function verifyLine(index,codes){
    const line=lines.nth(index), select=line.locator('select.fund');
    assert(await select.isVisible());
    assert(await line.locator('input.amount').isVisible());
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
  try{
    for(const width of [1366,360]){
      await page.setViewportSize({width,height:width===360?800:900});
      for(const [key,[heading,codes]] of Object.entries(routes)){
        const url=site+'/giving-test/'+key+'/';
        const response=await page.goto(url);
        assert.equal(response.status(),200);
        assert.equal(page.url(),url);
        const csp=await page.locator('meta[http-equiv="Content-Security-Policy"]').getAttribute('content');
        assert(csp.includes("form-action 'none'") && csp.includes("connect-src 'none'"));
        const main=page.locator('main[data-form="gp-test-1370202-'+key+'"]');
        assert.equal((await main.locator('h1').innerText()).trim(),heading);
        const text=await page.locator('body').innerText();
        for(const marker of ['TEST','1370202','Payments are off.'])assert(text.includes(marker),marker);
        assert.equal(await lines.count(),1);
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
        await review.click();
        assert(await summary.isVisible());
        const single=await summary.innerText();
        for(const marker of ['USD','$5.00',labels[first]])assert(single.includes(marker),marker);
        await page.locator('#edit').click();
        assert.equal(Number(await firstAmount.inputValue()),5);
        assert.equal(await lines.first().locator('select.fund').inputValue(),first);
        views.push({key,width,url,heading,codes,first,screenshot,status:response.status(),
          netlify:await response.headerValue('x-nf-request-id'),at:new Date().toISOString(),
          rejected:['zero','negative','over-limit','fractional-cent','duplicate'],reviewed:first,editPreserved:true});
        if(key!=='online')continue;
        const selection=['1211','21132','1214','1215'];
        for(const [index,code] of selection.entries()){
          if(index===0)continue;
          await page.locator('#add').click();
          assert.equal(await verifyLine(index,Object.keys(labels)),'1211');
          await lines.nth(index).locator('select.fund').selectOption(code);
          await lines.nth(index).locator('input.amount').fill(String(index+5));
        }
        await review.click();
        assert(await summary.isVisible());
        const result=await summary.innerText();
        assert.deepEqual(await summary.locator('li').evaluateAll(rows=>rows.map(row=>
          [row.firstChild.textContent,row.querySelector('strong').textContent])),
          selection.map((code,i)=>[labels[code],'$'+(5+i)+'.00 USD']));
        for(const marker of ['USD','$5.00','$6.00','$7.00','$8.00','$26.00',...selection.map(c=>labels[c])])
          assert(result.includes(marker),'Mixed review missing '+marker);
        const image=await capture('form-mixed-'+width+'.png');
        await page.locator('#edit').click();
        assert.equal(await lines.count(),4);
        for(const [i,code] of selection.entries()){
          assert.equal(await lines.nth(i).locator('select.fund').inputValue(),code);
          assert.equal(Number(await lines.nth(i).locator('input.amount').inputValue()),5+i);
        }
        mixed.push({width,selection,totalMinor:2600,currency:'USD',screenshot:image,editPreserved:true});
      }
    }
  }finally{page.off('request',inspect)}
  assert.deepEqual(unexpected,[]);
  const proof={views,mixed,requests,payable:false,submissions:0,tokenizations:0};
  if(output)await writeFile(join(output,'held-forms.json'),JSON.stringify(proof,null,2)+'\n');
  return proof;
}
