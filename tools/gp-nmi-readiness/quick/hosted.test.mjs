// Exercise the public contract without contacting a site.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFile,mkdtemp,rm} from 'node:fs/promises';
import {join,extname} from 'node:path';
import {tmpdir} from 'node:os';
import {quickFiles} from './review.mjs';
import {verifyStatic,walk} from './hosted.mjs';
const {chromium}=createRequire(new URL('../../backend-tests/package.json',import.meta.url))('playwright');
const data=await quickFiles();
const sha='a'.repeat(40);
const immutable='https://'+'b'.repeat(24)+'--championlifechurch.netlify.app';
const alias='https://deploy-preview-268--championlifechurch.netlify.app';
const status={commit:sha,review:'268',held:true,payments:false};
const response=(url,change={})=>{
  const p=new URL(url).pathname.slice(1);
  const s=p==='preview-status.json'?JSON.stringify({...status,...change}):data[p];
  return new Response(s??'absent',{status:s?200:404,headers:{'x-nf-request-id':'fixture'}});
};
const checks=await verifyStatic(sha,immutable,url=>response(url));
for(const origin of [alias,immutable]){
  const onOrigin=fn=>url=>url.startsWith(origin+'/')?fn(url):response(url);
  for(const edit of [{commit:'c'.repeat(40)},{review:'237'},{held:false},{payments:true}]){
    await assert.rejects(verifyStatic(sha,immutable,onOrigin(url=>response(url,edit))));
  }
  for(const p of ['family-hub.html','classroom-check-in.html','q/bridge.js','q/qr.svg','q/quick.js']){
    await assert.rejects(verifyStatic(sha,immutable,onOrigin(url=>url.endsWith('/'+p)?
      new Response('changed',{headers:{'x-nf-request-id':'fixture'}}):response(url))));
  }
}
await assert.rejects(verifyStatic(sha,alias,url=>response(url)));
console.log('PASS',checks.length,'fixture checks, 19 refusals');
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||'/usr/bin/google-chrome'});
const out=await mkdtemp(join(tmpdir(),'held-soul-'));
for(const img of ['logo-gold.png','outreach-crowd.webp'])
  data['assets/images/'+img]=await readFile(new URL('../../../assets/images/'+img,import.meta.url));
const types={'.html':'text/html','.js':'text/javascript','.css':'text/css','.png':'image/png','.webp':'image/webp','.svg':'image/svg+xml'};
const fixture={
  async newPage(options){
    const page=await browser.newPage({...options,offline:true});
    const context=page.context(),session=await context.newCDPSession(page);
    const urls=new Map();
    session.on('Fetch.requestPaused',({requestId,request})=>urls.set(requestId,request.url));
    const send=session.send.bind(session);
    session.send=async(action,args)=>{
      if(action!=='Fetch.continueRequest')return send(action,args);
      const u=new URL(urls.get(args.requestId));
      assert.equal(u.origin,alias);
      const name=u.pathname.slice(1)+(u.pathname.endsWith('/')?'index.html':'');
      const bytes=Buffer.from(data[name]);
      return send('Fetch.fulfillRequest',{requestId:args.requestId,responseCode:200,body:bytes.toString('base64'),
        responseHeaders:[{name:'Content-Type',value:types[extname(name)]},{name:'x-nf-request-id',value:'fixture'}]});
    };
    context.newCDPSession=async()=>session;
    return page;
  }
};
try{
  const results=await walk(fixture,out);
  assert.equal(results.length,6);
  data['q/qr.svg']=data['q/partner.svg'];
  await assert.rejects(walk(fixture,out),/soul-partner/);
  console.log('PASS six offline browser scans, swapped QR refused, no network');
}finally{await browser.close();await rm(out,{recursive:true,force:true});}
