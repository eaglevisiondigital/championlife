// Read only public TEST pages. Block every request other than static GETs.
import assert from 'node:assert/strict';
import {join} from 'node:path';
import {writeFile} from 'node:fs/promises';
const origin='https://deploy-preview-237--championlifechurch.netlify.app';
const paths=new Set(['/giving-care/','/giving-care','/giving-care/care.css','/giving-care/care.js',
  '/assets/images/logo-gold.png','/assets/js/supabase-config.js','/preview-status.json']);

export async function heldScreens(browser,sha,output,revision){
  const views=[];
  for(const width of [1366,360]){
    for(const role of ['donor','staff']){
      const page=await browser.newPage({viewport:{width,height:900},serviceWorkers:'block'});
      const unexpected=[];
      try{
        await page.route('**/*',route=>{
          const req=route.request(),u=new URL(req.url());
          if(req.method()==='GET' && u.origin===origin && paths.has(u.pathname) && !u.search)
            return route.continue();
          // Same rule as the partner walk. Netlify may inject its feedback
          // script. Never load it or classify it as a donor request.
          const decoration=req.method()==='GET' && (u.href===origin+'/favicon.ico' ||
            (req.resourceType()==='script' && (u.origin==='https://netlify.live' ||
              (u.origin===origin && u.pathname.startsWith('/.netlify/')))));
          if(!decoration)unexpected.push([req.method(),u.hostname,u.pathname.slice(0,80)]);
          console.log('Blocked before network',u.hostname,u.pathname.slice(0,80),decoration);
          return route.abort();
        });
        await revision(page,sha,0);
        const response=await page.goto(origin+'/giving-care/'+(role==='staff'?'#staff':''));
        assert.equal(response.status(),200);
        assert.equal(await page.locator('#title').textContent(),role==='staff'?'Staff sign-in':'Donor sign-in');
        assert.match(await page.locator('#feedback').innerText(),/Sign-in and card changes are on hold/);
        assert.equal(await page.locator('input:visible,iframe,button:visible').count(),0);
        assert.equal(await page.locator('footer a').getAttribute('href').then(s=>/^\/give(\.html)?$/.test(s)),true);
        assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth && document.images[0].naturalWidth>0));
        const screenshot='care-'+role+'-'+width+'.png';
        await page.screenshot({path:join(output,screenshot),fullPage:true});
        await revision(page,sha,0);
        assert.deepEqual(unexpected,[]);
        views.push({role,width,screenshot,status:response.status(),request:response.headers()['x-nf-request-id'],held:true});
      }finally{await page.close();}
    }
  }
  await writeFile(join(output,'care.json'),JSON.stringify({sha,views},null,2)+'\n');
}
