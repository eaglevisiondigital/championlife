// Isolated server entry point. This module does not register routes in the
// public site, the rehearsal or either Supabase Edge package.
import {readFile} from 'node:fs/promises';
import {origin} from '../plan.mjs';
import {createCheckout} from './server.mjs';

const files = new Map([
  ['/gp-split/', ['./checkout.html','text/html']],
  ['/gp-split/boot.mjs', ['./boot.mjs','text/javascript']],
  ['/gp-split/client.mjs', ['./client.mjs','text/javascript']],
  ['/gp-split/checkout.css', ['./checkout.css','text/css']],
  ['/assets/images/logo-gold.png', ['../../../../assets/images/logo-gold.png','image/png']],
  ['/assets/js/nmi-component.js', ['../../../../assets/js/nmi-component.js','text/javascript']],
]);
const headers = {
  'Cache-Control':'no-store',
  'X-Content-Type-Options':'nosniff',
  'Referrer-Policy':'no-referrer',
  'Content-Security-Policy':[
    "default-src 'none'", "script-src 'self' https://secure.networkmerchants.com",
    "img-src 'self' data:", "style-src 'self' 'unsafe-inline'",
    "frame-src 'self' https://secure.nmi.com", "frame-ancestors 'none'",
    "connect-src 'self' https://secure.nmi.com https://secure.networkmerchants.com",
    "base-uri 'none'", "form-action 'none'",
  ].join('; '),
};

export function createApplication(dependencies) {
  const handler=createCheckout(dependencies);
  return async request=>{
    const url=new URL(request.url);
    const reject=()=>new Response(null,{status:404,headers});
    if (url.origin!==origin || url.search) return reject();
    if (url.pathname==='/gp-split/checkout') return handler(request);
    const entry=files.get(url.pathname);
    if (request.method!=='GET' || !entry) return reject();
    const [file,type]=entry;
    return new Response(await readFile(new URL(file,import.meta.url)),{
      headers:{...headers,'Content-Type':type},
    });
  };
}
