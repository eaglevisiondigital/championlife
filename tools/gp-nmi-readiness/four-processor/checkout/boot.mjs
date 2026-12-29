import {mount} from './client.mjs';

// Private supervised build only. No endpoint overrides, cross-site cookies,
// URL parameters, persistence, payment retries or analytics.
async function api(body) {
  const result=await fetch('/gp-split/checkout',{
    method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',
    headers:{'Content-Type':'application/json'},body:JSON.stringify(body),
  });
  if (!result.ok) throw Error('Checkout unavailable');
  return result.json();
}
const root=document.querySelector('#split-checkout');
if (root && window.top===window.self && isSecureContext &&
    location.origin==='https://deploy-preview-237--championlifechurch.netlify.app') {
  await mount({root,api});
}
