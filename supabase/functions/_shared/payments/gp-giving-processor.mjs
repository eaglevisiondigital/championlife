import { minor } from './providers.mjs';

/**
 * Server-side processor boundary for GP giving. The five operations accept
 * opaque references and normalized integer cents. Processor routes and payloads
 * belong here. Callers own authorization, routing configuration and the ledger.
 *
 * This implementation models the expected sandbox behavior without credentials,
 * network transport or card data. Its simulation controls are test-only.
 *
 * @typedef {object} GpGivingProcessor
 * @property {(input: {cardToken: string, idempotencyKey: string}) => Promise<{
 *   vaultReference: string|null, state: 'enrolled'|'failed', preauthorizationAmountCents: 0, failureCode?: string
 * }>} enrollVault
 * @property {(input: {vaultReference: string, mid: string, amountCents: number, idempotencyKey: string}) => Promise<{
 *   transactionReference: string|null, state: 'submitted'|'failed', statementDescriptor?: string, failureCode?: string
 * }>} charge
 * @property {(input: {transactionReference: string, mid: string, amountCents: number, idempotencyKey: string, saleAmountCents?: number}) => Promise<{
 *   transactionReference: string, refundReference: string, state: 'refunded'
 * }>} refund
 * @property {(input: {transactionReference: string, mid: string, idempotencyKey: string, saleAmountCents?: number}) => Promise<{
 *   transactionReference: string, voidReference: string, state: 'voided'
 * }>} void
 * @property {(input: {transactionReference: string, mid: string}) => Promise<{
 *   transactionReference: string, state: 'submitted'|'settled'|'failed'|'refunded'|'voided', statementDescriptor?: string, amountMinor?: string
 * }>} status
 */

export class GpGivingProcessorError extends Error {
  constructor(code, message) {
    super(message);
    this.name = 'GpGivingProcessorError';
    this.code = code;
  }
}

function fail(code, message) {
  throw new GpGivingProcessorError(code, message);
}

export function isGpGivingCardToken(value) {
  return ['gp-test-card:approved', 'gp-test-card:declined', 'gp-test-card:retryable'].includes(value);
}

function requireFields(input, fields, optional = []) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).some(key => !fields.includes(key) && !optional.includes(key)) ||
      !fields.every((field) => Object.hasOwn(input, field))) {
    fail('invalid_input', 'Invalid giving processor request.');
  }
}

function requireKey(key) {
  if (typeof key !== 'string' || !/^[A-Za-z0-9_:-]{1,120}$/.test(key) || /^\d{13,19}$/.test(key)) {
    fail('invalid_input', 'Invalid processor idempotency key.');
  }
}

function requireAmount(amountCents) {
  try {
    if (!Number.isSafeInteger(amountCents)) throw new Error();
    minor(String(amountCents));
  } catch {
    fail('invalid_input', 'Invalid processor amount in cents.');
  }
}

async function digest(fields) {
  const bytes = new TextEncoder().encode(JSON.stringify(fields));
  const hash = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(hash), (byte) => byte.toString(16).padStart(2, '0')).join('');
}

async function routeDigest(mid) {
  if (typeof mid !== 'string' || !/^[A-Za-z0-9][A-Za-z0-9_.:-]{0,119}$/.test(mid)) {
    fail('invalid_input', 'Invalid merchant route.');
  }
  return (await digest(['gp-fake-route', mid])).slice(0, 32);
}

async function verifyTransactionRoute(transactionReference, mid) {
  if (typeof transactionReference !== 'string' || !/^gp_tx_[0-9a-f]{32}_[0-9a-f]{64}$/.test(transactionReference)) {
    fail('invalid_input', 'Invalid sandbox transaction reference.');
  }
  if (!transactionReference.startsWith(`gp_tx_${await routeDigest(mid)}_`)) {
    fail('routing_error', 'Transaction does not belong to this merchant route.');
  }
}

function fixtureStatementDescriptor(transactionReference) {
  return `GP SANDBOX ${transactionReference.slice(6, 14).toUpperCase()}`;
}

/** @returns {GpGivingProcessor & {settle: (reference: string, mid: string, persisted?: {amountCents: number}) => Promise<void>}} */
export function createFakeGpGivingProcessor({ chargeScenario = 'approved' } = {}) {
  if (!['approved', 'declined', 'retryable'].includes(chargeScenario)) {
    fail('invalid_input', 'Invalid sandbox charge scenario.');
  }

  const operations = new Map();
  const transactions = new Map();

  function once(operation, key, input, run) {
    const lookup = `${operation}:${key}`;
    const fingerprint = JSON.stringify(input);
    const previous = operations.get(lookup);
    if (previous) {
      if (previous.fingerprint !== fingerprint) {
        fail('idempotency_conflict', 'Processor idempotency key already belongs to another request.');
      }
      return previous.promise;
    }

    const promise = Promise.resolve().then(run).then(Object.freeze).catch((error) => {
      operations.delete(lookup);
      throw error;
    });
    operations.set(lookup, { fingerprint, promise });
    return promise;
  }

  return Object.freeze({
    async enrollVault(input) {
      requireFields(input, ['cardToken', 'idempotencyKey']);
      const { cardToken, idempotencyKey } = input;
      requireKey(idempotencyKey);
      if (!isGpGivingCardToken(cardToken)) {
        fail('invalid_input', 'A fixture card token is required.');
      }

      return once('enroll', idempotencyKey, [cardToken], async () => {
        const preauthorizationAmountCents = 0;
        if (cardToken === 'gp-test-card:retryable') {
          fail('processor_unavailable', 'Sandbox preauthorization is temporarily unavailable.');
        }
        if (cardToken === 'gp-test-card:declined') {
          return { vaultReference: null, state: 'failed', preauthorizationAmountCents, failureCode: 'card_declined' };
        }
        const vaultReference = `gp_vault_${await digest(['gp-fake-vault', idempotencyKey])}`;
        return { vaultReference, state: 'enrolled', preauthorizationAmountCents };
      });
    },

    async charge(input) {
      requireFields(input, ['vaultReference', 'mid', 'amountCents', 'idempotencyKey']);
      const { vaultReference, mid, amountCents, idempotencyKey } = input;
      if (typeof vaultReference !== 'string' || !/^gp_vault_[0-9a-f]{64}$/.test(vaultReference)) {
        fail('invalid_input', 'Invalid sandbox vault reference.');
      }
      requireKey(idempotencyKey);
      requireAmount(amountCents);
      const route = await routeDigest(mid);

      return once('charge', idempotencyKey, [vaultReference, mid, amountCents], async () => {
        if (chargeScenario === 'retryable') {
          fail('processor_unavailable', 'Sandbox charge is temporarily unavailable.');
        }
        if (chargeScenario === 'declined') {
          return { transactionReference: null, state: 'failed', failureCode: 'card_declined' };
        }

        const hash = await digest(['gp-fake-charge', idempotencyKey, vaultReference, mid, amountCents]);
        const transactionReference = `gp_tx_${route}_${hash}`;
        transactions.set(transactionReference, { state: 'submitted', amountCents });
        return { transactionReference, state: 'submitted', statementDescriptor: fixtureStatementDescriptor(transactionReference) };
      });
    },

    async refund(input) {
      requireFields(input, ['transactionReference', 'mid', 'amountCents', 'idempotencyKey'], ['saleAmountCents']);
      const { transactionReference, mid, amountCents, idempotencyKey } = input;
      requireKey(idempotencyKey);
      requireAmount(amountCents);
      await verifyTransactionRoute(transactionReference, mid);

      return once('refund', idempotencyKey, [transactionReference, mid, amountCents], async () => {
        const refundReference = `gp_refund_${await digest(['gp-fake-refund', transactionReference, idempotencyKey])}`;
        const transaction = transactions.get(transactionReference);
        const refundedCents = (transaction?.refundedCents ?? 0) + amountCents;
        if (transaction?.state !== 'settled' || refundedCents > transaction.amountCents) {
          fail('invalid_state', 'Sandbox refund exceeds the remaining settled amount.');
        }
        transaction.refundedCents = refundedCents;
        if (refundedCents === transaction.amountCents) transaction.state = 'refunded';
        return { transactionReference, refundReference, state: 'refunded' };
      });
    },

    async void(input) {
      requireFields(input, ['transactionReference', 'mid', 'idempotencyKey'], ['saleAmountCents']);
      const { transactionReference, mid, idempotencyKey } = input;
      requireKey(idempotencyKey);
      await verifyTransactionRoute(transactionReference, mid);

      return once('void', idempotencyKey, [transactionReference, mid], async () => {
        const transaction = transactions.get(transactionReference);
        const voidReference = `gp_void_${await digest(['gp-fake-void', transactionReference, idempotencyKey])}`;
        if (transaction?.state !== 'submitted') {
          fail('invalid_state', 'Sandbox void requires a pending settlement.');
        }
        transaction.state = 'voided';
        return { transactionReference, voidReference, state: 'voided' };
      });
    },

    async status(input) {
      requireFields(input, ['transactionReference', 'mid']);
      const { transactionReference, mid } = input;
      await verifyTransactionRoute(transactionReference, mid);
      return {
        transactionReference,
        state: transactions.get(transactionReference)?.state ?? 'submitted',
        statementDescriptor: fixtureStatementDescriptor(transactionReference),
      };
    },

    async settle(transactionReference, mid, { amountCents } = {}) {
      await verifyTransactionRoute(transactionReference, mid);
      if (amountCents !== undefined) requireAmount(amountCents);
      const transaction = transactions.get(transactionReference);
      if (!transaction && amountCents !== undefined) {
        // The rehearsal ledger supplies the persisted charge when a fresh isolate settles it.
        transactions.set(transactionReference, { state: 'settled', amountCents });
        return;
      }
      if (!transaction || !['submitted', 'settled'].includes(transaction.state) ||
          (amountCents !== undefined && amountCents !== transaction.amountCents)) {
        fail('invalid_state', 'Sandbox settlement requires a submitted transaction.');
      }
      transaction.state = 'settled';
    },
  });
}
