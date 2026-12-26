// Offline only. Read the independent merchant extract and review record.
// There is deliberately no access to a checkout plan, platform data or network.
import {createHash} from 'node:crypto';
import {open} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

const processors = new Map([['8548094','ccprocessora'], ['8548095','ccprocessorb']]);
const numericIds = new Map([...processors].map(([id,alias])=>[alias,id]));
const columns = [
  'merchant_id', 'test_mode', 'processor_id', 'transaction_id', 'original_transaction_id',
  'order_id', 'action_type', 'status', 'currency', 'amount', 'posted_at', 'batch_id',
];
const outcomes = new Map([
  ['sale/settled','settled_sale'], ['sale/declined','decline'],
  ['refund/settled','settled_refund'], ['auth/authorized','authorized'], ['void/voided','voided'],
]);
const maxBytes = 16 * 1024 * 1024;
class EvidenceError extends Error {}
function requireEvidence(ok, message) {
  if (!ok) throw new EvidenceError(message);
}
function fields(obj, names) {
  return obj && typeof obj==='object' && !Array.isArray(obj) &&
    Object.keys(obj).length===names.length && names.every(k=>Object.hasOwn(obj,k));
}
function utc(s) {
  return typeof s==='string' && /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(s) &&
    Number.isFinite(Date.parse(s)) && new Date(s).toISOString()===s;
}
function verifyReview(review, bytes) {
  requireEvidence(fields(review,['mode','merchant_id','test_mode','complete','start_at','end_at','processor_rows','sha256']) &&
    ['synthetic_fixture','nmi_test'].includes(review.mode) && review.merchant_id==='1376550' &&
    review.test_mode===true && review.complete===true, 'Incomplete review or wrong TEST scope');
  requireEvidence(utc(review.start_at) && utc(review.end_at) && review.start_at<review.end_at &&
    (review.mode==='synthetic_fixture' || Date.parse(review.end_at)<=Date.now()), 'Invalid or open review window');
  requireEvidence(fields(review.processor_rows,[...processors.keys()]) &&
    Object.values(review.processor_rows).every(n=>Number.isSafeInteger(n) && n>=0),
    'Independent counts required for both TEST processors');
  requireEvidence(bytes instanceof Uint8Array && bytes.length>0 && bytes.length<=maxBytes &&
    createHash('sha256').update(bytes).digest('hex')===review.sha256, 'Missing, oversized or changed CSV');
}

// Only scalar action fields are accepted. Multiline cells, comments, subtotals,
// blank records, extra columns and text following a closing quote are errors.
function cells(line, number) {
  const valid = ok => requireEvidence(ok,'Malformed CSV record '+number);
  valid(line.length>0 && line.length<=4096 && !/[^ -~]/.test(line));
  const values=[];
  let i=0;
  while (true) {
    let value='';
    if (line[i]==='"') {
      ++i;
      while (true) {
        valid(i<line.length);
        const c=line[i++];
        if (c!=='"') value+=c;
        else if (line[i]==='"') { ++i; value+='"'; }
        else break;
      }
    } else {
      while (i<line.length && line[i]!==',') {
        valid(line[i]!=='"');
        value+=line[i++];
      }
    }
    values.push(value);
    if (i===line.length) break;
    valid(line[i++]==',' && values.length<columns.length);
  }
  valid(values.length===columns.length);
  return values;
}

function action(row, review, line) {
  const check = (ok,reason)=>requireEvidence(ok,'Record '+line+' '+reason);
  check(row.merchant_id===review.merchant_id && /^(TEST|true)$/i.test(row.test_mode),'wrong merchant or mode');
  const processor_id=processors.get(row.processor_id);
  check(processor_id && ['USD','CAD'].includes(row.currency),'unknown processor or currency');
  const kind=outcomes.get(row.action_type.toLowerCase()+'/'+row.status.toLowerCase());
  check(kind,'pending, ambiguous or unsupported action');
  const settled=kind==='settled_refund' || kind==='settled_sale';
  const adjustment=kind==='settled_refund' || kind==='voided';
  const id = s => /^[A-Za-z0-9][A-Za-z0-9._:-]{0,119}$/.test(s) && !/^\d{13,19}$/.test(s.replace(/[._:-]/g,'')) &&
    (review.mode==='synthetic_fixture' || !/^(synthetic|mock|fixture|pending|gp_tx_|gp_refund_)/i.test(s));
  check(settled ? id(row.batch_id) : row.batch_id==='','invalid settlement batch evidence');
  const event_id=row.transaction_id || null;
  check(event_id===null ? kind==='decline' : id(event_id),'invalid transaction reference');
  check(adjustment ? id(row.original_transaction_id) : !row.original_transaction_id,'invalid original reference');
  const transaction_id=adjustment ? row.original_transaction_id : event_id;
  check(kind!=='settled_refund' || event_id!==transaction_id,'refund requires a distinct posting ID');
  check((adjustment && !row.order_id) || /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(row.order_id),
    'invalid order reference');
  const posted_at=row.posted_at.replace(/(T\d\d:\d\d:\d\d)Z$/,'$1.000Z');
  check(utc(posted_at) && posted_at>=review.start_at && posted_at<review.end_at,'invalid or out-of-window posting time');
  // Parse major units exactly. A refund may be exported as a negative credit.
  const amount=/^(-?)(0|[1-9]\d{0,10})\.(\d{2})$/.exec(row.amount);
  check(amount && (!amount[1] || kind==='settled_refund'),'invalid decimal amount or sign');
  const cents=100n*BigInt(amount[2])+BigInt(amount[3]);
  check(cents>0n,'zero amount');
  return {kind,event_id,transaction_id,order_id:row.order_id.toLowerCase() || null,processor_id,
    currency:row.currency,amount_minor:String(cents),posted_at};
}

function verifyEvents(events) {
  const originals=new Map(), orders=new Set(), ids=new Set(), voids=new Set(), refunded=new Map();
  for (const [i,e] of events.entries()) {
    const reused=e.kind==='voided' && e.event_id===e.transaction_id;
    if (e.event_id && !reused) {
      requireEvidence(!ids.has(e.event_id),'Duplicate event at record '+(i+2));
      ids.add(e.event_id);
    }
    if (!['voided','settled_refund'].includes(e.kind)) {
      requireEvidence(!orders.has(e.order_id),'Duplicate order at record '+(i+2));
      orders.add(e.order_id);
      if (e.event_id) originals.set(e.event_id,e);
    }
  }
  // Exports may be newest first. Check adjustment links after indexing all rows.
  for (const [i,e] of events.entries()) {
    if (!['voided','settled_refund'].includes(e.kind)) continue;
    const original=originals.get(e.transaction_id);
    const isVoid=e.kind==='voided';
    requireEvidence(original && original.kind===(isVoid?'authorized':'settled_sale') &&
      original.posted_at<=e.posted_at && original.processor_id===e.processor_id && original.currency===e.currency &&
      (e.order_id===null || original.order_id===e.order_id),
      'Missing or inconsistent original at record '+(i+2));
    // Some exports repeat the original order on adjustments. Validate it
    // before projecting the comparator's null adjustment order field.
    e.order_id=null;
    if (isVoid) {
      requireEvidence(!voids.has(e.transaction_id) && e.amount_minor===original.amount_minor,
        'Duplicate or partial void at record '+(i+2));
      voids.add(e.transaction_id);
    } else {
      const credit=(refunded.get(e.transaction_id)??0n)+BigInt(e.amount_minor);
      requireEvidence(credit<=BigInt(original.amount_minor),'Excess credit at record '+(i+2));
      refunded.set(e.transaction_id,credit);
    }
  }
  for (const e of originals.values()) {
    requireEvidence(e.kind!=='authorized' || voids.has(e.event_id),'Unresolved authorization');
  }
}

export function importGateway(review, bytes) {
  verifyReview(review,bytes);
  const lines=new TextDecoder('utf-8',{fatal:true}).decode(bytes).split(/\r?\n/);
  if (lines.at(-1)==='') lines.pop();
  const counts={...review.processor_rows};
  requireEvidence(lines.length>1 && lines.length===1+counts['8548094']+counts['8548095'],
    'Empty or incomplete export');
  const header=cells(lines[0],1).map(s=>s.toLowerCase().replaceAll(' ','_'));
  requireEvidence(columns.every(c=>header.includes(c)),'Missing, duplicate or unexpected CSV column');
  const events=[];
  for (let i=1;i<lines.length;i++) {
    const values=cells(lines[i],i+1);
    const row=Object.fromEntries(header.map((k,j)=>[k,values[j]]));
    row.processor_id=numericIds.get(row.processor_id)??row.processor_id;
    events.push(action(row,review,i+1));
    --counts[row.processor_id];
  }
  requireEvidence(Object.values(counts).every(n=>n===0),'Processor counts differ from independent review');
  verifyEvents(events);
  const {mode,merchant_id,test_mode,complete,start_at,end_at}=review;
  return {mode,merchant_id,test_mode,complete,start_at,end_at,events};
}

async function readLocal(path,limit) {
  const file=await open(path,'r');
  try {
    const meta=await file.stat();
    requireEvidence(meta.isFile() && meta.size>0 && meta.size<=limit,'Expected a bounded local file');
    return await file.readFile();
  } finally { await file.close(); }
}

if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  try {
    requireEvidence(process.argv.length===4,'Usage: node import-gateway.mjs review.json actions.csv');
    const review=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(await readLocal(process.argv[2],16384)));
    const bytes=await readLocal(process.argv[3],maxBytes);
    console.log(JSON.stringify(importGateway(review,bytes),null,2));
  } catch (error) {
    console.error('HOLD. '+(error instanceof EvidenceError ? error.message : 'Unreadable or malformed evidence'));
    process.exitCode=2;
  }
}
