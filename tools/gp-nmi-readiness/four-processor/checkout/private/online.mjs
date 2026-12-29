// Server entry for the authenticated TEST preview only. Never bundled into dist.
// Returning null delegates to the ordinary closed static site. A miss on a
// private path never falls through to a public route or a different origin.
import { readFile } from 'node:fs/promises';
import { origin } from '../../plan.mjs';
import { createCheckoutBridge } from './bridge.mjs';

const entry = new Set(['/giving-test/online/', '/nmi-giving', '/nmi-giving.html']);
const assets = new Map([
  ['/gp-split/boot.mjs', ['../boot.mjs','text/javascript']],
  ['/gp-split/client.mjs', ['../client.mjs','text/javascript']],
  ['/gp-split/checkout.css', ['../checkout.css','text/css']],
  ['/assets/js/nmi-component.js', ['../../../../../assets/js/nmi-component.js','text/javascript']],
]);
const privateHeaders = {
  'Cache-Control':'private, no-store', 'Vary':'Cookie', 'X-Robots-Tag':'noindex, nofollow',
  'X-Content-Type-Options':'nosniff', 'Referrer-Policy':'no-referrer',
  'Cross-Origin-Resource-Policy':'same-origin',
  'Content-Security-Policy':[
    "default-src 'none'", "script-src 'self'", "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:", "frame-src 'self' https://secure.nmi.com",
    "frame-ancestors 'none'", "base-uri 'none'", "form-action 'none'",
    "connect-src "+origin+"/gp-split/checkout https://secure.nmi.com/token/api/create https://secure.nmi.com/token/api/lookup",
  ].join('; '),
};
const refuse = () => new Response(null,{status:404,headers:privateHeaders});

export function createSupervisedPreview({env, sessions, transport, now}) {
  if (env?.CONTEXT!=='deploy-preview' || env.NETLIFY!=='true' || env.REVIEW_ID!=='237' ||
      env.HEAD!=='codex/gp-giving-hosted-prep-20261216' || env.DEPLOY_PRIME_URL!==origin ||
      !/^[a-f0-9]{40}$/.test(env.COMMIT_REF)) throw Error('Wrong private preview');
  const bridge=createCheckoutBridge({sessions,transport,now,previewCommit:env.COMMIT_REF});

  async function handle(request) {
    const url=new URL(request.url);
    if (url.origin!==origin || url.username || url.password) return refuse();
    const document=entry.has(url.pathname);
    if (url.pathname==='/gp-split/checkout') return bridge.handle(request);
    if (!document && !assets.has(url.pathname)) return url.pathname.startsWith('/gp-split/') ? refuse() : null;
    if (request.method!=='GET') return refuse();
    if (url.href!==origin+url.pathname || !await bridge.supervisedView(request)) return document ? null : refuse();

    // A separate document avoids inheriting the public page's restrictive
    // meta policy. No policy is removed at runtime by client-side script.
    const [path,type]=document ? ['../checkout.html','text/html'] : assets.get(url.pathname);
    const text=await readFile(new URL(path,import.meta.url),'utf8');
    const body=document ? text.replace('href="./checkout.css"','href="/gp-split/checkout.css"')
      .replace('src="./boot.mjs"','src="/gp-split/boot.mjs"')
      .replace('Each fund receives a separate transaction.','General Offering · US$5.00 · One time.') : text;
    if (!await bridge.supervisedView(request)) return refuse();
    return new Response(body,{headers:{...privateHeaders,'Content-Type':type+'; charset=utf-8'}});
  }
  return Object.freeze({handle,acceptIssuedTicket:bridge.acceptIssuedTicket});
}
