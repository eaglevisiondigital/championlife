// Server only. The checkout must authorize the exact route and recheck the
// live-capable merchant's Test Mode BEFORE dispatch. A response can never
// substitute for that check. No ambient fetch, sandbox fallback or retries.
const privateBinding = 'GP_GIVING_1370202_TEST_MODE_PRIVATE_API_KEY';
const transact = 'https://secure.nmi.com/api/transact.php';
const query = 'https://secure.nmi.com/api/query.php';
const merchant = '1370202';
const limit = 65536;
const hold = () => { throw Error('TEST gateway result requires review'); };
const check = ok => { if (!ok) hold(); };
const matches = (v, pattern) => typeof v === 'string' && pattern.test(v);
const id = v => matches(v, /^[1-9]\d{0,31}$/);
const vault = v => matches(v, /^[a-zA-Z0-9_-]{1,64}$/);
const fresh = v => matches(v, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/) &&
  !['142b386e-c88e-4e16-b0b5-cc6da822824a','960c7207-aea4-4036-990f-de78fcd47573'].includes(v);

// Only use fields from the server-reserved plan. MIDs and caller-supplied
// metadata never cross the wire. Format whole minor units without rounding.
function requestLeg({order, reference, processor, amount_minor, currency}) {
  check(fresh(order) && fresh(reference) && order !== reference && id(processor));
  check(matches(amount_minor, /^[1-9]\d{2,5}$/) && ['USD','CAD'].includes(currency));
  return {reference, processor, currency, amount:amount_minor.slice(0,-2)+'.'+amount_minor.slice(-2)};
}

function tokenFields(payment_token) {
  check(matches(payment_token, /^[a-zA-Z0-9_-]{8,256}$/) && !/^\d{13,19}$/.test(payment_token));
  return {payment_token};
}

function credential(method) {
  const fields = Object.keys(method).sort().join(',');
  if (fields === 'payment_token') {
    return {...tokenFields(method.payment_token), customer_vault:'add_customer', stored_credential_indicator:'stored'};
  }
  check(fields === 'customer_vault_id,initial_transaction_id');
  const {customer_vault_id, initial_transaction_id} = method;
  check(vault(customer_vault_id) && id(initial_transaction_id));
  return {customer_vault_id, initial_transaction_id, stored_credential_indicator:'used'};
}

async function read(response, target) {
  if (response.status !== 200 || response.redirected || response.url && response.url !== target) {
    await response.body?.cancel();
    hold();
  }
  const reader = response.body.getReader();
  const decoder = new TextDecoder('utf-8',{fatal:true});
  let data = '', bytes = 0;
  try {
    for (;;) {
      const {value,done} = await reader.read();
      if (done) return (data + decoder.decode()).trim();
      bytes += value.byteLength;
      check(bytes <= limit);
      data += decoder.decode(value,{stream:true});
    }
  } finally {
    await reader.cancel();
  }
}

const test = x => x === 'true' || x === '1';
const amount = value => {
  check(/^\d{1,6}(?:\.\d{1,2})?$/.test(value));
  const [whole, frac = ''] = value.split('.');
  return whole + '.' + frac.padEnd(2,'0');
};

// Reject repeated keys, contradictory route echoes and provider errors even
// on HTTP 200. No gateway text or token appears in the projection or error.
// The supervised profile needs the Classic orderid echo, a 100 approval
// code and a Vault identifier on the initial reusable sale. Merchant-specific field
// availability and the duplicate window need real provider verification.
function saleResult(raw, leg, method) {
  check(!/%(?![0-9a-fA-F]{2})/.test(raw));
  const r = Object.create(null);
  for (const [key,value] of new URLSearchParams(raw)) {
    check(/^[a-z][a-z0-9_]*$/.test(key) && !Object.hasOwn(r,key) && !value.includes('\uFFFD'));
    r[key] = value;
  }
  check(r.orderid === leg.reference && (!('type' in r) || r.type === 'sale'));
  if ('success' in r) check(r.success === (r.response === '1' ? '1' : '0'));
  for (const [key,expected] of Object.entries({
    processor_id:leg.processor, merchant_id:merchant, currency:leg.currency,
    order_id:leg.reference, transaction_id:r.transactionid,
  })) if (key in r) check(r[key] === expected);
  if ('amount' in r) check(amount(r.amount) === leg.amount);
  // A positive initialization or HTTP 200 cannot vouch for this sale.
  // Missing/contradictory mode on approval OR decline ends dispatch before Query.
  check(test(r.test_mode ?? r.is_test_mode));
  for (const key of ['test_mode','is_test_mode']) if (key in r) check(test(r[key]));
  check(!Object.keys(r).some(k => /^error|^subscription/.test(k)));
  const once='payment_token' in method && !('customer_vault' in method);
  if (once) check(!r.customer_vault_id && !r.customer_vault && !r.stored_credential_indicator);
  if (r.response === '2' && /^2\d\d$/.test(r.response_code) && !r.customer_vault_id)
    return {status:'declined'};
  check(r.response === '1' && r.response_code === '100' && id(r.transactionid));
  if (once) return {status:'approved', transaction:r.transactionid};
  if ('payment_token' in method) {
    check(vault(r.customer_vault_id) && r.customer_vault_id !== method.payment_token);
    return {status:'approved', transaction:r.transactionid, vault:r.customer_vault_id};
  }
  check(r.transactionid !== method.initial_transaction_id &&
    (!r.initial_transaction_id || r.initial_transaction_id === method.initial_transaction_id) &&
    (!r.customer_vault_id || r.customer_vault_id === method.customer_vault_id));
  return {status:'approved', transaction:r.transactionid};
}

// Strict, bounded subset of Classic Query XML. Exactly one transaction,
// scalar fields and a sale with at most one later settle. Never extract a
// success from a fragment of an error, a second row or a conflicting action.
function parseReport(raw) {
  const xml = raw.replace(/^<\?xml version=["']1\.0["'](?: encoding=["'](?:UTF-8|utf-8)["'])?\s*\?>\s*/, '');
  const frame = /^<nm_response>\s*<transaction>([\s\S]*)<\/transaction>\s*<\/nm_response>$/.exec(xml);
  check(frame && !/<!|<\?|&(?!(?:amp|lt|gt|quot|apos);)/.test(xml));
  const data = frame[1];
  const payment = Object.create(null), actions = [];
  let row = payment;
  // A sticky match consumes every byte, including empty and unknown fields.
  const field = /\s*(?:<action>|<\/action>|<([a-z][a-z0-9_]*)(?:\s*\/>|>([^<]*)<\/\1>))\s*/y;
  while (field.lastIndex < data.length) {
    const token = field.exec(data);
    check(token);
    const [,name,value=''] = token;
    if (!name && token[0].trim() === '<action>') {
      check(row === payment && actions.length < 2);
      row = Object.create(null);
      actions.push(row);
    } else if (!name) {
      check(row !== payment);
      row = payment;
    } else {
      check(!Object.hasOwn(row,name) && !/^(?:action$|transaction$|nm_response$|error|subscription|recurring)/.test(name));
      row[name] = value;
    }
  }
  check(row === payment && actions.length >= 1);
  return {payment, actions};
}

function queryResult(raw, leg, requested) {
  const {payment:p,actions} = parseReport(raw);
  const tx = p.transaction_id;
  check(id(tx) && (requested === null || tx === requested) && p.order_id === leg.reference);
  check(p.condition === 'complete' || p.condition === 'pendingsettlement');
  check(!('action_type' in p) && actions[0].action_type === 'sale' &&
    (actions.length === 1 || (actions[1].action_type === 'settle' && p.condition === 'complete')));
  // Explicit positive mode and merchant evidence required. Classic fields
  // can be absent. If either is absent, stop and retain the claim for review.
  const sale = actions[0];
  check((p.merchant_id ?? sale.merchant_id) === merchant);
  check(test(p.test_mode ?? p.is_test_mode ?? sale.test_mode ?? sale.is_test_mode));
  check((p.processor_id ?? sale.processor_id) === leg.processor && (p.currency ?? sale.currency) === leg.currency);
  for (const r of [p,...actions]) {
    for (const [key,expected] of Object.entries({
      merchant_id:merchant, transaction_id:tx, order_id:leg.reference,
      processor_id:leg.processor, currency:leg.currency, success:'1', condition:p.condition,
    })) if (key in r) check(r[key] === expected);
    for (const key of ['test_mode','is_test_mode']) if (key in r) check(test(r[key]));
    if (r !== p || 'amount' in r) check(amount(r.amount) === leg.amount);
    if (r !== p) check(r.success === '1');
    if (r.response_code) check(r.response_code === '100');
    if (r.transactionid) check(r.transactionid === tx);
    if (r.orderid) check(r.orderid === leg.reference);
  }
  return {status:p.condition === 'complete' ? 'settled' : 'captured', transaction:tx};
}

export function createTransport({fetcher, readSecret}) {
  check(typeof fetcher === 'function' && typeof readSecret === 'function');
  async function request(url,fields) {
    const key = await readSecret(privateBinding);
    check(matches(key,/^[!-~]{12,256}$/));
    const response = await fetcher(url, {
      method:'POST', redirect:'error', credentials:'omit', cache:'no-store',
      signal:AbortSignal.timeout(12000),
      headers:{'Content-Type':'application/x-www-form-urlencoded',
        Accept:url === query ? 'application/xml' : 'text/plain'},
      body:new URLSearchParams({...fields,security_key:key}),
    });
    return read(response,url);
  }
  async function sendSale(line,source) {
    const leg = requestLeg(line);
    const raw = await request(transact, {
      type:'sale', processor_id:leg.processor, orderid:leg.reference,
      currency:leg.currency, amount:leg.amount, customer_receipt:'false',
      dup_seconds:'1200', initiated_by:'customer', ...source,
    });
    return saleResult(raw,leg,source);
  }
  return Object.freeze({
    async sale(line,method) {
      try { return await sendSale(line,credential(method)); } catch { hold(); }
    },
    async saleOnce(line,token) {
      try {
        check(line.code==='1211' && line.destination==='Online' &&
          line.amount_minor==='500' && ['USD','CAD'].includes(line.currency));
        return await sendSale(line,tokenFields(token));
      } catch { hold(); }
    },
    async lookup(line,transaction) {
      try {
        const leg = requestLeg(line);
        check(transaction === null || id(transaction));
        const raw = await request(query, {
          processor_id:leg.processor, page_number:'0', result_limit:'2',
          ...(transaction === null ? {order_id:leg.reference} : {transaction_id:transaction}),
        });
        return queryResult(raw,leg,transaction);
      } catch { hold(); }
    },
  });
}
