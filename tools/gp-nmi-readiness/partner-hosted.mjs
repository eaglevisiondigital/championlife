// Public donor-view check for PR 237. Inspect the links without opening checkout.
import assert from 'node:assert/strict';
import {heldPaths} from './four-processor/held-check.mjs';
import {mkdir, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {join} from 'node:path';
import {setTimeout as sleep} from 'node:timers/promises';
import {fileURLToPath} from 'node:url';

const {chromium} = createRequire(new URL('../backend-tests/package.json', import.meta.url))('playwright');
const origin = 'https://deploy-preview-237--championlifechurch.netlify.app';
const project = 'https://rypmibgtfdynbxcrdtvc.supabase.co';
const routes = ['/give.html','/outreach-giving.html','/outreach-give/','/outreach-partner.html'];
const general = '7777a1a0-d6b9-4d6c-91c4-7d50c2b2e432';
const sowgo = ['a4de7e43-5ec3-4841-ba3d-0954fbb39f0f','c93bd4fe-a42c-4d37-bfa5-e98e3c32e9b1'];
const checkout = '/nmi-giving.html?organization=7fd20a07-1839-40fb-a852-3a99dd2cbb10&form=7fd20a07-1839-40fb-a852-3a99dd2cbb11';
const tidy = path => path.replace(/(?:\/index)?\.html$|\/$/,'');

// Chrome pauses every request here, including each hop in a pretty-URL redirect.
// No payment SDK, checkout, authentication, external host or write is needed.
export async function restrict(page,{routing=false,held=false}={}) {
  const session = await page.context().newCDPSession(page);
  const blocked = [];
  let unexpected = 0;
  session.on('Fetch.requestPaused', async ({requestId,request,resourceType}) => {
    const url = new URL(request.url);
    const local = url.origin===origin && (held ? heldPaths.includes(url.pathname) :
      url.pathname==='/preview-status.json' || url.pathname==='/assets/images/logo-gold.png' || (routing
        ? ['/','/staff-test-routing','/assets/css/four-processor.css','/assets/js/four-processor.js'].includes(url.pathname)
        : routes.some(route=>tidy(route)===tidy(url.pathname)) || url.pathname==='/assets/images/sowgo-logo-light.png'));
    // Only the separate routing page may read the non-payable TEST plan.
    const sample = routing && !held && url.href===project+'/functions/v1/gp-test-four-routes';
    const permitted = request.method==='GET' && !url.username && !url.password &&
      !url.search && (local || sample);
    if (!permitted) {
      // Netlify can inject a feedback toolbar into deploy previews. Keep
      // blocking it and the favicon, even on previews that request them.
      const decoration = request.method==='GET' && (url.href===origin+'/favicon.ico' ||
        (resourceType==='Script' && (url.origin==='https://netlify.live' ||
          (url.origin===origin && url.pathname.startsWith('/.netlify/')))));
      if (!decoration) unexpected++;
      const info = {host:url.hostname, path:url.pathname.slice(0,100),resourceType,decoration};
      blocked.push(info);
      console.log('Blocked before network',JSON.stringify(info));
    }
    try {
      if (permitted) await session.send('Fetch.continueRequest',{requestId});
      else await session.send('Fetch.failRequest',{requestId,errorReason:'BlockedByClient'});
    } catch {
      if (!page.isClosed()) unexpected++;
    }
  });
  await session.send('Network.setCacheDisabled',{cacheDisabled:true});
  await session.send('Fetch.enable',{patterns:[{urlPattern:'*'}]});
  return () => {
    assert.equal(unexpected,0,'Unexpected request from donor page');
    return blocked;
  };
}

function evidence(response) {
  return {at:new Date().toISOString(),url:response.url(),status:response.status(),
    netlifyRequestId:response.headers()['x-nf-request-id']??null};
}

export async function revision(page,sha,waitMs) {
  const deadline = Date.now()+waitMs;
  do {
    const response = await page.goto(origin+'/preview-status.json');
    assert.equal(response.url(),origin+'/preview-status.json');
    if (response.status()===200) {
      const status = await response.json();
      if (status.commit===sha) {
        const {merchant,mode,publicConfiguration} = status;
        assert.deepEqual([status.origin,status.project,merchant,mode,publicConfiguration],
          [origin,project,'1376550','sandbox','ready']);
        return {...evidence(response),commit:sha,origin,project,merchant,mode,publicConfiguration};
      }
    }
    if (Date.now()>=deadline) throw Error('PR 237 preview does not serve the expected head '+sha);
    await sleep(5000);
  } while (true);
}

async function inspect(page,path,width,output) {
  const church = path==='/give.html';
  const response = await page.goto(origin+path);
  assert.equal(response.status(),200);
  const url = new URL(page.url());
  assert.equal(url.origin,origin);
  assert.equal(tidy(url.pathname),tidy(path));
  assert.equal(url.search,'');
  const heading = church?'Give to Champion Life':'Partner with SowGo';
  assert(await page.getByRole('heading',{name:heading,exact:true}).isVisible());
  assert(await page.getByText('TEST ONLY',{exact:true}).isVisible());
  assert(await page.locator('header img').evaluate(img=>img.naturalWidth>0));
  assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  assert.equal(await page.locator('form,input,button,select,iframe').count(),0);
  assert.doesNotMatch(await page.locator('body').innerText(),/[$€£\d]|suggested|tier|DBA SowGo/i);
  const links = page.getByRole('navigation',{name:'Giving frequency'}).getByRole('link');
  assert.equal(await links.count(),2);
  const descriptions = page.locator('#details');
  assert(await descriptions.isVisible());
  const details = await descriptions.innerText();
  assert.match(details,/tax-deductible to the extent allowed by law\. Test gifts have no tax value\./);
  assert.match(details,/Preview hosted by Living Faith Christian Center INC DBA Champion Life\./);
  const choices = [];
  let bottom = 0;
  for (const [i,frequency] of ['monthly','once'].entries()) {
    const link = links.nth(i);
    assert(await link.isVisible());
    const box = await link.boundingBox();
    assert(box && box.y>=bottom,'Giving links out of visual order');
    bottom=box.y+box.height;
    const label = (await link.innerText()).replace(/\s*→$/,'').trim();
    assert.equal(label,i===0?'Give monthly':'Make a one-time gift');
    assert.equal(await link.getAttribute('aria-describedby'),'details');
    const destination = await link.evaluate(a=>a.href);
    // Netlify rewrites the local .html href on deploy. Keep scope, frequency,
    // fund, origin and every other URL component exact in both forms.
    const expected = origin+checkout+'&frequency='+frequency+'&fund='+(church?general:sowgo[i]);
    assert([expected,expected.replace('/nmi-giving.html?', '/nmi-giving?')].includes(destination),
      'Wrong checkout, frequency or designation on '+path);
    choices.push({label,frequency,code:church?'1211':['21132','21131'][i],destination});
  }
  const screenshot = tidy(path).slice(1)+'-'+width+'.png';
  await page.screenshot({path:join(output,screenshot),fullPage:true});
  return {...evidence(response),path,width,heading,choices,details,noTiersOrAmounts:true,screenshot};
}

// The offline suite can pass an isolated page with fixture responses here.
export async function verifyPartners(page,sha,output,waitMs=0) {
  assert.match(sha??'',/^[a-f0-9]{40}$/);
  await mkdir(output,{recursive:true});
  page.setDefaultTimeout(10000);
  const before = await revision(page,sha,waitMs);
  const pages = [];
  for (const [width,height] of [[1366,900],[360,800]]) {
    await page.setViewportSize({width,height});
    for (const path of routes) {
      pages.push(await inspect(page,path,width,output));
      console.log('Checked',path,width,'px',pages.at(-1).netlifyRequestId);
    }
  }
  const after = await revision(page,sha,0);
  return {before,pages,after};
}

if (process.argv[1]===fileURLToPath(import.meta.url)) {
  const browser = await chromium.launch({executablePath:process.env.CHROME_EXECUTABLE});
  try {
    const page = await browser.newPage({serviceWorkers:'block'});
    const checkRequests = await restrict(page);
    const result = await verifyPartners(page,process.env.EXPECTED_SHA,'partner-evidence',240000);
    result.blockedBeforeNetwork = checkRequests();
    await writeFile('partner-evidence/verification.json',JSON.stringify(result,null,2)+'\n');
    console.log('PASS PR 237 partner format',result.after.commit,'4 routes, 8 screenshots');
    // A separate check after all original partner evidence is complete.
    const {heldScreens}=await import('./care/hosted.mjs');
    await heldScreens(browser,result.after.commit,'partner-evidence',revision);
  } finally {
    await browser.close();
  }
}
