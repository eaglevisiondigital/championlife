import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { database, seed, f, form, cap, network } from './nmi-execution-fixture.mjs';
import { ids } from './payments-fixture.mjs';

const db = await database();
const query = (sql, params) => db.query(sql, params);
const service = async (action, payload) =>
  (await query('select nmi_giving_service($1,$2,$3) value', [action, f.org, payload])).rows[0].value;
const funds = [
  { name: 'Main', fund: f.mainFund, route: f.mainRoute, amount: '10000' },
  { name: 'Youth', fund: f.youthFund, route: f.youthRoute, amount: '4500' },
  { name: 'Kids', fund: randomUUID(), route: randomUUID(), amount: '3500' },
  { name: 'Outreach', fund: ids.outreachFund, route: ids.outreachRoute, amount: '2500' },
].map(row => ({ ...row, processor: 'synthetic-' + row.name.toLowerCase(), mid: 'synthetic-mid-' + row.name.toLowerCase() }));

try {
  await db.exec(seed);
  const kids = funds[2], destination = randomUUID();
  await query("insert into giving_processor_routes(id,organization_id,gateway_id,label,processor_reference,mid_reference) values($1,$2,$3,'Kids MID',$4,$5)", [kids.route,f.org,f.nmi,kids.processor,kids.mid]);
  await query("insert into giving_destinations(id,organization_id,purpose,provider,checkout_label,merchant_label,gateway_id,processor_route_id) values($1,$2,'kids','nmi','Kids','Kids Merchant',$3,$4)", [destination,f.org,f.nmi,kids.route]);
  await query("insert into giving_funds(id,organization_id,destination_id,name,code,tax_eligible,is_public) values($1,$2,$3,'Kids','kids',true,true)", [kids.fund,f.org,destination]);
  for (const fund of funds.slice(1)) {
    await query('update giving_funds set is_public=true where id=$1',[fund.fund]);
    await query('update giving_processor_routes set mid_reference=$2 where id=$1',[fund.route,fund.mid]);
    await query('insert into private.nmi_giving_form_funds(organization_id,form_id,fund_id) values($1,$2,$3)',[f.org,form,fund.fund]);
    await query("insert into private.payments_nmi_routes(organization_id,gateway_id,route_id,processor_id,enabled,verified_at,proof_reference) values($1,$2,$3,$4,true,now(),'SYNTHETIC')",[f.org,f.nmi,fund.route,fund.processor]);
    await query("insert into private.nmi_giving_route_proofs(organization_id,gateway_id,route_id,enabled,mid_reference,settlement_reference,merchant_reference,public_tokenization_key,verified_at,proof_reference) values($1,$2,$3,true,$4,$5,'synthetic-merchant','xxxxxx-xxxxxx-xxxxxx-xxxxxx',now(),'SYNTHETIC')",[f.org,f.nmi,fund.route,fund.mid,'synthetic-batch-'+fund.name]);
  }

  for (const declineYouth of [false, true]) {
    await db.exec('set role service_role');
    const checkout = await service('create', {
      form_id: form, request_key: randomUUID(), capability_hash: cap, network_hash: network,
      receipt_email: (declineYouth ? 'partial' : 'success') + '@example.test', frequency: 'once',
      lines: funds.map(({fund, amount}) => ({fund_id: fund, amount_minor: amount})),
    });
    const session_id = checkout.session_id;
    assert.equal(checkout.legs.length, 4);
    await db.exec('reset role');
    const { rows: routes } = await query(`
      select line.fund_id, line.amount_minor::text, leg.id, route.mid_reference
      from giving_session_lines line join giving_transaction_legs leg on leg.id=line.leg_id
      join giving_processor_routes route on route.id=(leg.route_snapshot->>'processor_route_id')::uuid
      where line.session_id=$1`, [session_id]);
    await db.exec('set role service_role');

    const record = [];
    for (const { name, fund, route, amount, processor, mid } of funds) {
      const leg = routes.find(row => row.fund_id === fund);
      assert.equal(leg.amount_minor, amount);
      assert.equal(leg.mid_reference, mid);
      const operation = await service('prepare', { session_id, leg_id: leg.id, capability_hash: cap, operation: 'sale', request_key: randomUUID() });
      const claim = await service('claim', { session_id, id: operation.id });
      await service('handoff', { session_id, id: operation.id, lease: claim.lease });
      assert.equal(claim.scope.processor_id, processor);
      const failed = declineYouth && name === 'Youth';
      const provider_reference = 'synthetic-' + session_id + '-' + name;
      await service('complete', {
        session_id, id: operation.id, lease: claim.lease, status: failed ? 'failed' : 'captured',
        authoritative: true, provider_reference, amount_minor: amount, processor_id: processor, currency: 'USD',
      });
      if (!failed) {
        const batch = await service('batch_record', {
          actor_id: f.admin, gateway_id: f.nmi, route_id: route,
          snapshot: {
            batch_reference: provider_reference, date: '2026-11-29', currency: 'USD', processor_id: processor,
            complete: true, items: [{provider_reference, gross_minor: amount, currency: 'USD'}],
            gross_minor: amount, fee_minor: null, net_minor: null,
          },
        });
        assert.equal(batch.state, 'gross_matched_fees_unverified');
      }
      record.push({ name, mid, processor, requestedMinor: amount, matchedGrossMinor: failed ? '0' : amount, outcome: failed ? 'failed' : 'captured' });
    }
    const result = await service('status', { session_id, capability_hash: cap });
    assert.equal(result.status, declineYouth ? 'partial' : 'success');
    assert.equal(result.receipt.total_minor, declineYouth ? '16000' : '20500');
    await db.exec('reset role');
    const ledger = (await query('select fund_id, amount_minor::text from giving_ledger where session_id=$1', [session_id])).rows;
    assert.deepEqual(new Map(ledger.map(row => [row.fund_id, row.amount_minor])), new Map(funds.filter(row => !(declineYouth && row.name === 'Youth')).map(row => [row.fund, row.amount])));
    console.log(JSON.stringify({ session_id, status: result.status, receiptMinor: result.receipt.total_minor, record }));
  }
  console.log('PASS synthetic SQL multi-fund routing, gross settlement matching, and decline isolation. No provider call was made.');
} finally {
  await db.close();
}
