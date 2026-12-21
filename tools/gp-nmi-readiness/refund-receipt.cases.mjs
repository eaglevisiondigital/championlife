// Disposable PGlite only. Roll back the entire order and its window change
// before the separate reconciliation run starts in the caller.
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { cap, network, f } from '../backend-tests/nmi-execution-fixture.mjs';

export async function checkMultipleRefunds({db,service,finance,role,fixtureId,receiptState}) {
  await db.exec('savepoint multiple_refunds');
  try {
    await role();
    const {session_id,legs}=await service('create',{
      form_id:fixtureId(11), currency:'USD', frequency:'once',
      lines:[41,42].map(i=>({fund_id:fixtureId(i),amount_minor:'627'})),
      request_key:randomUUID(), capability_hash:cap, network_hash:network,
      receipt_email:'synthetic@example.invalid',
    });
    const [first,second]=[41,42].map(i=>legs.find(l=>l.fund_id===fixtureId(i)).id);
    const {attempts}=await service('prepare_order',{
      session_id, leg_id:first, operation:'sale', request_key:randomUUID(), capability_hash:cap, save_method:true,
    });
    assert.equal(attempts.length,2);
    async function complete(id,amount_minor,status) {
      const {lease}=await service('claim',{id,session_id});
      const {scope}=await service('handoff',{id,session_id,lease});
      await service('complete',{id,session_id,lease,status,authoritative:true,
        provider_reference:'synthetic-'+id,processor_id:scope.processor_id,amount_minor,currency:'USD'});
    }
    for (const {id} of attempts) await complete(id,'627','settled');
    let {rows}=await receiptState(session_id,2);
    assert.equal(rows.length,1);
    assert.equal(rows[0].snapshot.total_minor,'1254');
    assert.equal((await db.query("select private.gp_test_window('1376550',false) as status")).rows[0].status,'HELD');

    // Equal amounts on the same processor. The changed leg must be matched
    // by ID, including when its first refund is followed by another.
    for (const [leg_id,amount_minor,refunded,remaining,a,b] of [
      [first, '100','100', '1154','527','627'],
      [second,'627','727', '527', '527','0'],
      [first, '527','1254','0',   '0',  '0'],
    ]) {
      const request=await finance(f.admin,'refund_request',{leg_id,amount_minor});
      await finance(f.reader,'refund_approve',{id:request.id});
      const {id}=await service('prepare',{leg_id,session_id,operation:'refund',
        refund_id:request.id,actor_id:f.admin,request_key:randomUUID()});
      await complete(id,amount_minor,'refunded');
      const after=await receiptState(session_id,2);
      assert.deepEqual(after.rows.slice(0,-1),rows);
      rows=after.rows;
      const last=rows.at(-1);
      assert.equal(last.version,rows.length);
      assert.ok(last.outbox_id && last.same_snapshot && last.same_envelope && last.state==='held');
      const receipt=after.receipt;
      assert.deepEqual(receipt,last.snapshot);
      assert.equal(receipt.session_status,remaining==='0'?'refunded':'partially_refunded');
      assert.deepEqual([receipt.original_minor,receipt.adjustment_minor,receipt.refunded_minor,receipt.total_minor],
        ['1254',amount_minor,refunded,remaining]);
      assert.equal(receipt.funds.length,2);
      assert.deepEqual([first,second].map(key=>receipt.funds.find(line=>line.leg_id===key).amount_minor),[a,b]);
    }
    assert.equal(new Set(rows.map(row=>row.outbox_id)).size,4);
    console.log('PASS two equal USD gifts, three approved refunds, exact per-leg amounts and four held receipt versions.');
  } finally {
    await db.exec('rollback to multiple_refunds; release multiple_refunds');
  }
}
