// Fixed endpoints, no credentials. Only request form availability, CORS and an empty unsigned webhook.
import {execFileSync} from 'node:child_process';
import {pin,organization,form,gateway} from './edge/runtime.mjs';
import {readFileSync} from 'node:fs';
const {funds}=JSON.parse(readFileSync(new URL('./target.json',import.meta.url),'utf8'));
const mode=process.argv[2];
const base=pin.project+'/functions/v1/nmi-giving';
const origin=pin.origins[0];
const requireCheck=(ok,message)=>{if (!ok) throw Error(message)};
function request(url,from,body) {
  const args=['--disable','--silent','--max-time','20','--max-filesize','16384',
    '--proto','=https','--header','Origin: '+from,'--header','Content-Type: application/json',
    '--write-out','\n%{http_code}|%header{access-control-allow-origin}|%header{sb-project-ref}'];
  if(body) args.push('--data-binary',JSON.stringify(body));
  else args.push('--request','OPTIONS');
  const data=execFileSync('curl',[...args,url],{encoding:'utf8',stdio:['ignore','pipe','ignore']});
  const [code,cors,project]=data.slice(data.lastIndexOf('\n')+1).trim().split('|');
  requireCheck(project==='rypmibgtfdynbxcrdtvc','Wrong or missing acceptance project header');
  return {code:Number(code),cors,json:()=>JSON.parse(data.slice(0,data.lastIndexOf('\n')))};
}
try {
  requireCheck(['held','bound','open'].includes(mode) && process.argv.length===3,'Choose held, bound or open');
  const allowed=request(base,origin), denied=request(base,'https://example.invalid');
  requireCheck(allowed.code===204 && allowed.cors===origin && denied.code===503 && !denied.cors,'Origin check failed');
  const formReply=request(base,origin,{action:'form',organization_id:organization,form_id:form});
  const hook=request(base+'-webhook?organization='+organization+'&gateway='+gateway,origin,{});
  requireCheck(hook.code===(mode==='held'?503:409) && hook.json().accepted===false,'Unsigned webhook gate differs');
  const result=formReply.json();
  requireCheck(formReply.cors===origin,'Form CORS differs');
  if(mode==='held') requireCheck(formReply.code===503 && result.status==='held','Expected unconfigured hold');
  else {
    requireCheck(formReply.code===200 && result.sandbox===true && result.available===(mode==='open'),'Unexpected form state');
    if(mode==='open'){
      requireCheck(result.form_id===form && result.recurring_allowed===false && result.monthly_allowed===true &&
        result.currency==='USD' && Array.isArray(result.currencies) && result.currencies.length===2 &&
        ['USD','CAD'].every(code=>result.currencies.includes(code)) &&
        Array.isArray(result.funds) && result.funds.length===9 && funds.length===9 &&
        Array.isArray(result.line_frequencies) && result.line_frequencies.length===4 &&
        ['once','weekly','biweekly','monthly'].every(f=>result.line_frequencies.includes(f)) &&
        funds.every(({id,label},i)=>result.funds[i]?.id===id && result.funds[i]?.label===label &&
          result.funds[i]?.purpose==='charitable_contribution'),
        'Wrong TEST inventory');
      requireCheck(result.confirmation_ready===true,
        'TEST form is open but sandbox Query verification is unavailable. Do not submit.');
    }
  }
  console.log('PASS',mode,'· exact CORS · form HTTP',formReply.code,'· unsigned webhook HTTP',hook.code,'· no checkout submitted');
} catch (error) {
  console.error('HOLD.',error.message?.startsWith('Command failed') || error instanceof SyntaxError ?
    'Check connectivity, curl 7.84+ and HTTP response format.' : error.message);
  process.exitCode=1;
}
