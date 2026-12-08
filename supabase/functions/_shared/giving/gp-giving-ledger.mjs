// Server-only checkout and transaction orchestration. The gateway supplies the
// authenticated tenant, person and vault reference. The database resolves MIDs.

import { GpGivingProcessorError } from '../payments/gp-giving-processor.mjs';
import { formatGpGivingReceipt } from './gp-giving-receipt.mjs';

export function createGpGivingLedgerStore({ rpc, receiptRpc }) {
  return {
    listFunds: (organizationId) => rpc('funds', organizationId, {}),
    createCheckout: ({ organizationId, ...intent }) => rpc('create', organizationId, intent),
    getCheckout: ({ organizationId, ...identity }) => rpc('get', organizationId, identity),
    getLeg: ({ organizationId, ...identity }) => rpc('leg', organizationId, identity),
    claim: ({ organizationId, ...operation }) => rpc('claim', organizationId, operation),
    finish: ({ organizationId, ...result }) => rpc('finish', organizationId, result),
    observe: ({ organizationId, ...result }) => rpc('observe', organizationId, result),
    claimReceipt: ({ organizationId, ...request }) => receiptRpc?.('claim', organizationId, request),
    finishReceipt: ({ organizationId, ...request }) => receiptRpc?.('finish', organizationId, request),
  };
}

export function createGpGivingLedger({ store, processor }) {
  async function runOperation(identity, operation, vaultReference) {
    const claim = await store.claim({ ...identity, operation, vaultReference });
    if (!claim) return;

    const { mid, amountCents, idempotencyKey, transactionReference, leaseToken } = claim;
    let result;
    if (operation === 'charge') {
      try {
        result = await processor.charge({ vaultReference, mid, amountCents, idempotencyKey });
      } catch (error) {
        // Keep this MID pending with the same operation key while other MIDs proceed.
        if (error instanceof GpGivingProcessorError && error.code === 'processor_unavailable') return;
        throw error;
      }
    } else if (operation === 'refund') {
      const { amountCents: saleAmountCents } = await store.getLeg(identity);
      result = await processor.refund({ transactionReference, mid, amountCents, idempotencyKey, saleAmountCents });
    } else {
      result = await processor.void({ transactionReference, mid, idempotencyKey, saleAmountCents: amountCents });
    }

    await store.finish({
      ...identity,
      operation,
      leaseToken,
      state: result.state,
      transactionReference: result.transactionReference,
      operationReference: result.refundReference ?? result.voidReference ?? result.transactionReference,
      failureCode: result.failureCode,
      statementDescriptor: result.statementDescriptor,
    });
  }

  async function observeLeg(identity, leg) {
    const { transactionReference, mid, amountCents } = leg;
    const { amountMinor, ...result } = await processor.status({ transactionReference, mid });
    if (amountMinor !== undefined && amountMinor !== String(amountCents)) {
      throw new GpGivingProcessorError('amount_mismatch', 'The provider sale amount differs from the frozen MID total.');
    }
    await store.observe({ ...identity, ...result });
  }

  return {
    listFunds: ({ organizationId }) => store.listFunds(organizationId),
    createCheckout: (intent) => store.createCheckout(intent),
    getCheckout: (identity) => store.getCheckout(identity),

    async deliverReceipt(identity, recipient, messaging) {
      if (!recipient || !messaging) return false;
      try {
        const claim = await store.claimReceipt({ ...identity, recipient });
        if (!claim) return false;
        const dispatch = await messaging.sendEmail({
          ...formatGpGivingReceipt(claim.checkout),
          to: claim.recipient,
          idempotencyKey: claim.idempotencyKey,
        });
        const finished = await store.finishReceipt({ ...identity, leaseToken: claim.leaseToken });
        return finished && (dispatch ?? true);
      } catch {
        // Receipt delivery is retried independently of the already recorded sale.
        return false;
      }
    },

    async submitCheckout({ vaultReference, ...identity }) {
      const checkout = await store.getCheckout(identity);
      for (const leg of checkout.legs) {
        if (leg.state === 'pending') {
          await runOperation({ ...identity, legId: leg.id }, 'charge', vaultReference);
        }
      }
      return store.getCheckout(identity);
    },

    async reconcileLeg({ legId, ...identity }) {
      const legIdentity = { ...identity, legId };
      const leg = await store.getLeg(legIdentity);
      if (leg.state === 'submitted' || leg.state === 'settled') {
        await observeLeg(legIdentity, leg);
      }
      return store.getCheckout(identity);
    },

    async settleCheckout(identity) {
      const checkout = await store.getCheckout(identity);
      for (const line of checkout.legs) {
        if (line.state !== 'submitted') continue;
        const legIdentity = { ...identity, legId: line.id };
        const leg = await store.getLeg(legIdentity);
        if (leg.state !== 'submitted') continue;
        const { transactionReference, mid, amountCents } = leg;
        await processor.settle(transactionReference, mid, { amountCents });
        await observeLeg(legIdentity, leg);
      }
      return store.getCheckout(identity);
    },

    async refundLeg({ legId, ...identity }) {
      await runOperation({ ...identity, legId }, 'refund');
      return store.getCheckout(identity);
    },

    async voidLeg({ legId, ...identity }) {
      await runOperation({ ...identity, legId }, 'void');
      return store.getCheckout(identity);
    },
  };
}
