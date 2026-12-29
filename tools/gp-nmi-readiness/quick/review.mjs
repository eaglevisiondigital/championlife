// Separate, additive draft preview. Never publish the controller for payments,
// the backend, credentials, analytics or other website files from this branch.
import {readFile,realpath,writeFile,mkdir,rm} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {resolve,dirname} from 'node:path';
const ownReview='268';
const branch='codex/gp-quick-give-1376550-draft-20261226';
export async function quickFiles(review='268'){
  const read=async name=>{
    const src=fileURLToPath(new URL(name,import.meta.url));
    if(await realpath(src)!==src)throw Error('Unexpected preview source');
    return readFile(src,'utf8');
  };
  const html=await read('index.html');
  if(!html.includes('<body data-held="true">') || /bridge\.js|<iframe|https?:/i.test(html))throw Error('Review is not held');
  if(review!==ownReview) throw Error('Unknown Soul Fuel preview');
  return {'q/index.html':html,'q/sowgo/index.html':html,'q/app/index.html':html,'watch/index.html':html,
    'q/quick.css':await read('quick.css'),'q/quick.js':await read('quick.js'),'q/overlay.js':await read('overlay.js'),
    'q/qr.svg':await read('draft-soul.svg'),'q/sowgo/qr.svg':await read('draft-soul.svg'),'q/partner.svg':await read('draft-partner.svg'),
    'q/thomas.svg':await read('draft-thomas.svg'),
    'q/staff/index.html':await read('staff.html'),'q/staff.js':await read('staff.js')};
}
export async function quickReview({root,output,env}){
  const review=String(env.REVIEW_ID||'');
  if((env.HEAD||env.BRANCH)!==branch || env.CONTEXT!=='deploy-preview' || env.NETLIFY!=='true' ||
    !/^[1-9][0-9]*$/.test(review) || review==='237' || !/^[0-9a-f]{40}$/.test(env.COMMIT_REF||'') ||
    env.DEPLOY_PRIME_URL!=='https://deploy-preview-'+review+'--championlifechurch.netlify.app' ||
    resolve(output)!==resolve(root,'dist') || review!==ownReview)
    throw Error('Quick give is limited to the held draft');
  const logo=resolve(root,'assets/images/logo-gold.png');
  if(await realpath(logo)!==logo)throw Error('Unexpected logo path');
  const crowd=resolve(root,'assets/images/outreach-crowd.webp');
  if(await realpath(crowd)!==crowd)throw Error('Unexpected still path');
  const files=await quickFiles(review);
  files['assets/images/outreach-crowd.webp']=await readFile(crowd);
  Object.assign(files,{'index.html':files['q/index.html'],'assets/images/logo-gold.png':await readFile(logo),
    'preview-status.json':JSON.stringify({commit:env.COMMIT_REF,review,held:true,payments:false}),
    'robots.txt':'User-agent: *\nDisallow: /\n',
    '_headers':"/*\n  X-Robots-Tag: noindex, nofollow\n  Cache-Control: no-store\n  Referrer-Policy: no-referrer\n  Content-Security-Policy: default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; connect-src 'none'; form-action 'none'; frame-src 'self'; frame-ancestors 'self'; base-uri 'none'\n"});
  await rm(output,{recursive:true,force:true});
  for(const [file,content] of Object.entries(files)){
    const dest=resolve(output,file);
    await mkdir(dirname(dest),{recursive:true});
    await writeFile(dest,content);
  }
  return {files:Object.keys(files).length,backend:'held-static',context:env.CONTEXT,output};
}
