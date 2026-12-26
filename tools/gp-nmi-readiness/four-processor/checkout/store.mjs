// Server-side only. query must run each operation in a dedicated, committed
// statement. Do not wrap calls in a transaction spanning tokenization or a sale.
const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
const tx = /^[1-9][0-9]{0,31}$/;
function requireValid(condition) {
  if (!condition) throw Error('Checkout storage refused');
}
function identifier(value) {
  requireValid(typeof value === 'string' && uuid.test(value));
  return value;
}
function transaction(value) {
  requireValid(typeof value === 'string' && tx.test(value));
  return value;
}

export function createStore(query) {
  requireValid(typeof query === 'function');
  async function one(operation,args) {
    // No PostgreSQL error text or bound values in outbound errors.
    try {
      const placeholders=args.map((_,i)=>'$'+(i+1)).join(',');
      const rows=await query('select gp_split_test.'+operation+'('+placeholders+') as answer',args);
      requireValid(rows.length===1 && rows[0].answer!==undefined);
      return rows[0].answer;
    } catch { throw Error('Checkout storage refused'); }
  }
  async function record(operation,args) {
    requireValid(await one(operation,args)===true);
  }
  async function snapshot(operation,id) {
    const data=await one(operation,[identifier(id)]);
    if (data===null && operation==='snapshot_by_checkout') return null;
    requireValid(data && typeof data.plan==='string');
    // Read the original JSON text, preserving the key order used by the digest.
    return {...data,plan:JSON.parse(data.plan)};
  }
  return Object.freeze({
    async reserve(checkout,plan) {
      await record('reserve',[identifier(checkout),JSON.stringify(plan)]);
    },
    async begin(order,tokenDigestHex) {
      requireValid(typeof tokenDigestHex==='string' && /^[0-9a-f]{64}$/.test(tokenDigestHex));
      await record('start_checkout',[identifier(order),tokenDigestHex]);
    },
    async claim(order,reference) {
      return identifier(await one('claim',[identifier(order),identifier(reference)]));
    },
    async observe(order,reference,nonce,result) {
      requireValid(result && Object.keys(result).every(k=>k==='status'||k==='transaction'));
      const {status,transaction:id}=result;
      requireValid(['captured','settled','declined','review'].includes(status));
      if (id!=null || ['captured','settled'].includes(status)) transaction(id);
      await record('observe',[identifier(order),identifier(reference),identifier(nonce),status,id??null]);
    },
    async settle(order,reference,id) {
      await record('settle',[identifier(order),identifier(reference),transaction(id)]);
    },
    async recover(order,reference,id,status) {
      requireValid(status==='captured'||status==='settled');
      await record('recover',[identifier(order),identifier(reference),transaction(id),status]);
    },
    read:order=>snapshot('snapshot',order),
    readByCheckout:checkout=>snapshot('snapshot_by_checkout',checkout)
  });
}
