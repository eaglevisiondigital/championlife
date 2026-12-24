// Authenticate the exact gateway delivery before inspecting any JSON field.
import {verifyNmiWebhook} from '../../../../supabase/functions/_shared/payments/nmi.mjs';

const limit = 262144;
const check = ok => { if (!ok) throw Error('Invalid webhook delivery'); };

async function readBytes(request) {
  const headers = request.headers;
  check(/^application\/json(?:\s*;\s*charset\s*=\s*(?:utf-8|"utf-8"))?$/i.test(headers.get('content-type')));
  check(!headers.has('content-encoding') || headers.get('content-encoding').toLowerCase() === 'identity');
  const length = headers.get('content-length');
  check(length === null || (/^[1-9]\d{0,5}$/.test(length) && Number(length) <= limit));

  const reader = request.body.getReader();
  const bytes = new Uint8Array(limit);
  let used = 0;
  try {
    for (;;) {
      const {done, value} = await reader.read();
      if (done) break;
      check(value instanceof Uint8Array && value.length && used + value.length <= limit);
      bytes.set(value, used);
      used += value.length;
    }
  } finally {
    await reader.cancel();
  }
  check(used > 0 && (length === null || Number(length) === used));
  return bytes.subarray(0, used);
}

function inspect(raw) {
  const payload = JSON.parse(raw);
  check(payload && typeof payload === 'object' && !Array.isArray(payload));

  // In valid JSON every colon outside a string corresponds to one object
  // member. A repeated name (including an escaped alias) loses a member
  // during parsing, even when the two values are identical.
  let members = 0, nodes = 0;
  for (const [token] of raw.matchAll(/"(?:[^"\\]|\\.)*"|:/g)) if (token === ':') members++;
  function walk(value, depth, parent) {
    check(depth <= 32 && ++nodes <= 4096);
    if (!value || typeof value !== 'object') return;
    const array = Array.isArray(value);
    check(!array || value.length <= 4096);
    for (const [key, field] of Object.entries(value)) {
      if (!array) members--;
      const name = key.toLowerCase().replace(/[^a-z0-9]/g, '');
      check(!['__proto__','constructor','prototype'].includes(key));
      if (field !== null && field !== '') {
        check(!/^(?:cardcvv|cvv2?|cvc2?|securitycode|securitykey|apikey|paymenttoken|password)$/.test(name));
        if (/^(?:pan|ccnumber|creditcardnumber|cardnumber|checkaccount|checkaba|accountnumber|routingnumber)$/.test(name) ||
            (name === 'number' && ['card','creditcard','bankaccount'].includes(parent))) {
          check(typeof field === 'string' && /^(?:\d{4}|\d{0,6}[xX*•]+\d{0,4})$/.test(field.replace(/[- ]/g,'')));
        }
      }
      walk(field, depth + 1, name);
    }
  }
  walk(payload, 0, '');
  check(members === 0);
  return payload;
}

export async function readSigned(request, secret) {
  try {
    check(typeof secret === 'string' && secret.trim().length >= 16);
    const bytes = await readBytes(request);
    // Preserve any BOM in the decoded text so verification never silently
    // strips bytes. The JSON grammar rejects an initial BOM.
    const raw = new TextDecoder('utf-8', {fatal:true, ignoreBOM:true}).decode(bytes);
    check(await verifyNmiWebhook(raw, request.headers.get('Webhook-Signature'), secret));
    const payload = inspect(raw);
    const hash = await crypto.subtle.digest('SHA-256', bytes);
    return {payload, digest:Array.from(new Uint8Array(hash), b=>b.toString(16).padStart(2,'0')).join('')};
  } catch {
    // JSON parser errors can contain fragments of private delivery data.
    throw Error('Invalid webhook delivery');
  }
}
