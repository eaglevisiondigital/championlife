// Server/operator only, PR 237. No mail transport in this module. Only the
// verified, claimed receipt path may turn a rendered notice into an envelope.
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
const filename='logo-gold.png';
const cid='champion-life-gold';
export const logoSha256='0a58d621918aeffc58ab72a30311054432461014b52eae5dd973da1f3cc59a69';
const check=ok=>{if(!ok)throw Error('Incomplete Champion Life TEST message. Do not send.')};
const escape=value=>String(value).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  .replaceAll('"','&quot;').replaceAll("'",'&#39;');
const safe=t=>typeof t==='string' && t.trim()===t && !!t && t.length<=100 && !/[\p{Cc}\p{Cf}]/u.test(t);
const reference=s=>typeof s==='string' && /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/.test(s);
const sha=b=>createHash('sha256').update(b).digest('hex');
function attachment(){
  const bytes=readFileSync(new URL('../../assets/images/'+filename,import.meta.url));
  check(sha(bytes)===logoSha256);
  return {filename,contentId:cid,contentType:'image/png',content:bytes.toString('base64')};
}

// Notice definitions are explicit. A new event requires copy and a data
// contract. There is deliberately no generic or unbranded fallback.
const notices={
  receipt:['Giving receipt','Thank you for giving.','Your one-time test gift has settled. Keep this receipt with your test records.','Gift amount','One-time'],
  delivery_check:['Receipt delivery check','Sample giving receipt','This message checks how a receipt appears in the test inbox. No payment was made.','Sample amount','One-time'],
  recurring_receipt:['Monthly giving receipt','Thank you for giving monthly.','Your monthly test gift has settled. This receipt covers one installment.','Gift amount','Monthly'],
  recurring_started:['Monthly giving started','Your monthly gift is set up.','Your test schedule is active. The next scheduled date is shown below.','Monthly amount','Monthly'],
  recurring_updated:['Monthly giving updated','Your monthly gift has changed.','These are the updated details for your test schedule.','Monthly amount','Monthly'],
  recurring_upcoming:['Upcoming monthly gift','Your next monthly gift','Your next test payment is scheduled for the date below.','Scheduled amount','Monthly'],
  recurring_paused:['Monthly giving paused','Your monthly gift is paused.','No further test payments are scheduled while this gift is paused.','Monthly amount','Monthly'],
  recurring_resumed:['Monthly giving resumed','Your monthly gift is active again.','Your test schedule has resumed. The next scheduled date is shown below.','Monthly amount','Monthly'],
  recurring_cancelled:['Monthly giving cancelled','Your monthly gift is cancelled.','There are no future payments on this test schedule. Past gifts are unchanged.','Previous amount','Monthly'],
  recurring_failed:['Monthly payment failed','Your monthly payment failed.','We could not collect this test installment. Contact the giving team before trying again.','Attempted amount','Monthly'],
  payment_failed:['Payment failed','Your payment did not go through.','This test payment was declined. No receipt was issued. Contact the giving team if you need help.','Attempted amount','One-time'],
  payment_review:['Payment under review','We’re checking your payment.','The result of this test payment is uncertain. Please keep the order number below and do not submit another gift.','Amount under review'],
  payment_method:['Payment method needs attention','Please check your payment method.','Your test schedule needs an updated payment method. Never send payment details by email.','Monthly amount','Monthly'],
  method_updated:['Payment method updated','Your payment method was updated.','The payment method for your test schedule has changed. If you did not request this, contact the giving team.','Monthly amount','Monthly'],
  refund:['Refund receipt','Your refund is complete.','Your full test refund was recorded. Keep this receipt with the original gift record.','Refund amount'],
  partial_refund:['Partial refund receipt','Your partial refund is complete.','This test receipt shows the refund and the balance remaining against your original gift.','Refund amount'],
  void:['Authorization voided','The authorization was voided.','This test authorization was cancelled before settlement. There is no posted gift.','Voided amount'],
  statement:['Giving statement','Your giving statement','This summary shows verified test giving for the period below. Refunds are included in the net amount.','Net giving'],
  pledge:['Pledge confirmation','Thank you for your pledge.','Your test pledge has been recorded. A pledge does not confirm a payment.','Pledged amount'],
};
export const noticeKinds=Object.freeze(Object.keys(notices));
const date=s=>typeof s==='string' && /^\d{4}-\d\d-\d\d$/.test(s) &&
  Number.isFinite(Date.parse(s)) && new Date(s).toISOString().slice(0,10)===s;
const usdOrCad=c=>['USD','CAD'].includes(c);
const validMinor=n=>Number.isSafeInteger(n) && n>=0 && n<=1e12;
const price=(c,n)=>c+' '+Math.floor(n/100).toLocaleString('en-US')+'.'+String(n%100).padStart(2,'0');
const scheduleDates=new Set(['recurring_started','recurring_updated','recurring_upcoming','recurring_resumed']);
const receiptKinds=new Set(['receipt','delivery_check','recurring_receipt','refund','partial_refund']);
function details(kind,x,freq){
  const fields=[];
  if(kind==='statement'){
    check(date(x.period_start) && date(x.period_end) && x.period_start<=x.period_end);
    fields.push(['Period',x.period_start+' to '+x.period_end]);
  }else{
    check(safe(x.fund));
    fields.push(['Designation',x.fund]);
  }
  if(freq) fields.push(['Frequency',freq]);
  if(scheduleDates.has(kind)){
    check(date(x.next_date));
    fields.push(['Next payment',x.next_date]);
  }
  if(kind==='refund'||kind==='partial_refund'){
    check(validMinor(x.original_minor) && validMinor(x.remaining_minor) &&
      x.remaining_minor+x.amount_minor<=x.original_minor &&
      (kind==='refund'?x.remaining_minor===0 && x.amount_minor===x.original_minor:x.remaining_minor>0));
    fields.push(['Original gift',price(x.currency,x.original_minor)],['Remaining gift',price(x.currency,x.remaining_minor)]);
  }
  return fields;
}
const sans='Arial,Helvetica,sans-serif';
export function renderGivingNotice(kind,x){
  check(Object.hasOwn(notices,kind) && x?.merchant==='1376550' && x.sandbox===true &&
    validMinor(x.amount_minor) && (x.amount_minor>0 || kind==='statement') && usdOrCad(x.currency));
  const [title,heading,copy,amountLabel,freq]=notices[kind];
  const rows=details(kind,x,freq);
  const refs=[];
  if(kind==='statement'||kind==='pledge'){
    check(reference(x.reference_id)); refs.push([kind==='statement'?'Statement':'Pledge',x.reference_id]);
  }else if((kind.startsWith('recurring_') && kind!=='recurring_receipt') || ['payment_method','method_updated'].includes(kind)){
    check(reference(x.schedule_id)); refs.push(['Schedule',x.schedule_id]);
  }else{
    check(reference(x.order_id)); refs.push(['Order',x.order_id]);
  }
  if(receiptKinds.has(kind)){
    check(reference(x.receipt_id) && x.receipt_id!==x.order_id);
    refs.push(['Receipt',x.receipt_id]);
  }
  const subject='[TEST] Champion Life Church — '+title;
  const value=price(x.currency,x.amount_minor);
  const fine='Sandbox only. No live payment was made. This is not a tax receipt.';
  const text=['CHAMPION LIFE CHURCH  /  GIVING  /  TEST',title,'',heading,copy,'',amountLabel+'  '+value,
    ...rows.map(([k,v])=>k+'  '+v),'',...refs.map(([k,v])=>k+'  '+v),'',fine,'Champion Life Church  ·  TEST merchant 1376550'].join('\n');
  const html=`<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="color-scheme" content="light">
<title>${escape(subject)}</title>
<style>@media only screen and (max-width:550px){.pad{padding-left:22px!important;padding-right:22px!important}.shell{padding:10px 5px!important}.brand{width:186px!important}.lead{font-size:29px!important;line-height:35px!important}.total{font-size:31px!important}.ref{display:block!important;font-size:12px!important;margin-bottom:9px!important}}</style></head>
<body style="margin:0;background:#f1efea;color:#191815;font-family:${sans};">
<div style="display:none;max-height:0;overflow:hidden;opacity:0">TEST · ${escape(title)} · ${escape(value)} · Champion Life Church</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#f1efea" style="width:100%"><tr><td class="shell" align="center" style="padding:32px 12px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="600" bgcolor="#ffffff" style="width:100%;max-width:600px;border-collapse:collapse">
<tr><td class="pad" bgcolor="#10100f" style="padding:28px 40px;border-bottom:4px solid #c59c60">
<table role="presentation" width="100%" cellspacing="0" cellpadding="0" border="0"><tr>
<td><img alt="Champion Life Church" class="brand" src="cid:${cid}" width="232" style="display:block;border:0;width:232px;max-width:100%;height:auto;color:#ffffff;font:bold 16px ${sans}"></td>
<td align="right" style="vertical-align:middle"><span style="display:inline-block;font:700 11px ${sans};letter-spacing:1.5px;padding:6px 10px;border:1px solid #c59c60;color:#e4c48d">TEST</span></td></tr></table></td></tr>
<tr><td class="pad" style="padding:34px 40px 24px">
<p style="margin:0 0 12px;color:#80602d;font:700 11px/16px ${sans};letter-spacing:2px;text-transform:uppercase">${escape(title)}</p>
<h1 class="lead" style="font:normal 36px/43px Georgia,serif;letter-spacing:-0.7px;margin:0 0 12px;color:#171612">${escape(heading)}</h1>
<p style="font:16px/25px ${sans};color:#4d4b45;margin:0">${escape(copy)}</p>
</td></tr><tr><td class="pad" style="padding:0 40px">
<table role="presentation" cellpadding="0" cellspacing="0" border="0" width="100%" style="border-collapse:collapse;width:100%">
<tr><td colspan="2" bgcolor="#f7f3ea" style="padding:20px 22px;border-left:3px solid #b38c4d">
<p style="font:bold 12px/18px ${sans};margin:0 0 3px;color:#705428">${escape(amountLabel)}</p>
<p class="total" style="font:bold 35px/41px ${sans};letter-spacing:-1px;color:#161511;margin:0">${escape(value)}</p></td></tr>
${rows.map(([k,v])=>`<tr><td style="width:38%;border-bottom:1px solid #e7e1d6;padding:15px 6px 15px 0;color:#59564e;font:14px/21px ${sans}">${escape(k)}</td><td align="right" style="padding:15px 0 15px 6px;border-bottom:1px solid #e7e1d6;color:#201d18;font:bold 14px/21px ${sans};overflow-wrap:anywhere">${escape(v)}</td></tr>`).join('')}
</table></td></tr><tr><td class="pad" style="padding:22px 40px 27px">
${refs.map(([k,v])=>`<p style="margin:0 0 4px;font:13px/20px ${sans};color:#555147"><b>${k}</b> &nbsp;<span class="ref" style="font:13px/20px 'Courier New',monospace;word-break:break-all">${escape(v)}</span></p>`).join('')}
</td></tr><tr><td class="pad" bgcolor="#161512" style="padding:23px 40px">
<p style="font:bold 12px/18px ${sans};color:#dec18e;margin:0 0 6px">Champion Life Church &nbsp;·&nbsp; TEST merchant 1376550</p>
<p style="font:13px/20px ${sans};margin:0;color:#eeebe4">${fine}</p>
</td></tr></table></td></tr></table></body></html>`;
  const message={subject,html,text,attachments:[attachment()]};
  assertBranded(message);
  return message;
}

export function assertBranded(m){
  const a=m?.attachments?.[0];
  check(m?.subject?.startsWith('[TEST] Champion Life Church — ') && m.text?.startsWith('CHAMPION LIFE CHURCH  /  GIVING  /  TEST') &&
    m.html?.includes('src="cid:'+cid+'"') && m.html.includes('bgcolor="#10100f"') &&
    m.html.includes('TEST merchant 1376550') && m.attachments?.length===1 && a.contentId===cid &&
    a.contentType==='image/png' && a.filename===filename && typeof a.content==='string' && sha(Buffer.from(a.content,'base64'))===logoSha256);
}
