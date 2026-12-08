import { dedicatedAcceptance } from './acceptance-pin.mjs';
import { GpGivingProcessorError } from './gp-giving-processor.mjs';
import { createNmiQuery } from './nmi-query.mjs';
import { credential, decimal } from './nmi.mjs';

export const GP_NMI_SANDBOX_PROJECT = 'https://rypmibgtfdynbxcrdtvc.supabase.co';
const PAYMENTS_API = 'https://sandbox.nmi.com/api/transact.php';
const MAX_RESPONSE = 64 * 1024;
const VAULT_PREFIX = 'nmi_vault:';

const fail = (code, message) => { throw new GpGivingProcessorError(code, message); };
const invalid = () => fail('invalid_input', 'Invalid sandbox payment request.');
const configuration = () => fail('configuration_error', 'The isolated NMI sandbox configuration is incomplete.');
const review = () => fail('processor_unavailable', 'Resolve the recorded sandbox intent before trying again.');
const id = (value) => typeof value === 'string' && /^[A-Za-z0-9_-]{1,120}$/.test(value) &&
  !/^\d{13,19}$/.test(value) && !/^(?:pending|placeholder|unverified|mock|fixture|synthetic)[_:.-]/i.test(value);

export function isNmiSandboxPaymentToken(value) {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{8,256}$/.test(value) && !/^\d{13,19}$/.test(value);
}

function fields(input, expected) {
  if (!input || typeof input !== 'object' || Array.isArray(input) ||
      Object.keys(input).length !== expected.length || !expected.every((key) => Object.hasOwn(input, key))) invalid();
}

function amount(cents) {
  if (!Number.isSafeInteger(cents)) invalid();
  try { return decimal(String(cents)); } catch { invalid(); }
}

async function paymentResponse(response) {
  if (!response.ok || response.redirected) review();
  const reader = response.body?.getReader();
  if (!reader) review();
  const decoder = new TextDecoder('utf-8', { fatal: true });
  let size = 0;
  let body = '';
  while (true) {
    const { value, done } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_RESPONSE) {
      await reader.cancel();
      review();
    }
    body += decoder.decode(value, { stream: true });
  }
  const form = new URLSearchParams(body + decoder.decode());
  return Object.fromEntries(['response', 'response_code', 'transactionid', 'customer_vault_id', 'processor_id'].map((field) => {
    const values = form.getAll(field);
    if (values.length > 1) review();
    return [field, values[0] || null];
  }));
}

function disposition({ response, response_code }) {
  if (response === '1' && response_code === '100') return 'approved';
  if (response === '2' && /^2\d\d$/.test(response_code ?? '')) return 'declined';
  review();
}

function transactionId(response, required = true) {
  if (!required && response.transactionid === null) return null;
  if (!id(response.transactionid)) review();
  return response.transactionid;
}

/** @returns {import('./gp-giving-processor.mjs').GpGivingProcessor} */
export function createNmiSandboxGpGivingProcessor({
  config, scope, readSecret, routes, claimIntent, readStatementDescriptor, testModeMerchant, fetcher = fetch,
}) {
  if (config?.project !== GP_NMI_SANDBOX_PROJECT || !dedicatedAcceptance(config) || config.enabled !== true ||
      scope?.provider !== 'nmi' || scope.environment !== 'sandbox' || scope.currency !== 'USD' ||
      scope.organization_id !== config.organization_id || scope.gateway_id !== config.gateway_id ||
      typeof claimIntent !== 'function' || typeof readSecret !== 'function' || !Array.isArray(routes) || !routes.length ||
      !routes.every((route) => id(route?.mid) && id(route.processor_id)) ||
      new Set(routes.map((route) => route.mid)).size !== routes.length ||
      new Set(routes.map((route) => route.processor_id)).size !== routes.length ||
      (testModeMerchant !== undefined && testModeMerchant !== '1370202')) configuration();
  const processors = new Map(routes.map(({ mid, processor_id }) => [mid, processor_id]));
  const paymentsUrl = testModeMerchant ? 'https://secure.nmi.com/api/transact.php' : PAYMENTS_API;

  function processorFor(mid) {
    const processor = processors.get(mid);
    if (!processor) fail('routing_error', 'This sandbox merchant route is unavailable.');
    return processor;
  }

  async function transact(operation, key, params, processorId = null) {
    if (typeof key !== 'string' || !/^[A-Za-z0-9_:-]{1,120}$/.test(key) || /^\d{13,19}$/.test(key)) invalid();
    let securityKey;
    try { securityKey = credential(config, scope, readSecret); } catch { configuration(); }
    const bytes = new TextEncoder().encode(JSON.stringify([scope.gateway_id, operation, key]));
    const digest = new Uint8Array(await crypto.subtle.digest('SHA-256', bytes));
    const orderReference = `GP${Array.from(digest, (byte) => byte.toString(16).padStart(2, '0')).join('').slice(0, 60)}`;

    try {
      if (await claimIntent({ operation, key, orderReference, processorId }) !== true) review();
      const response = await fetcher(paymentsUrl, {
        method: 'POST',
        redirect: 'error',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded', Accept: 'text/plain' },
        body: new URLSearchParams({ security_key: securityKey, orderid: orderReference, ...params }),
        signal: AbortSignal.timeout(12_000),
      });
      return await paymentResponse(response);
    } catch {
      // A timeout or malformed response cannot establish whether NMI mutated state.
      review();
    }
  }

  async function lookup(transactionReference, mid) {
    if (!id(transactionReference)) invalid();
    const processor_id = processorFor(mid);
    try {
      const query = createNmiQuery({ config, scope: { ...scope, processor_id }, readSecret, fetcher,
        testModeMerchant });
      const transaction = await query.transaction({ transaction_reference: transactionReference });
      if (!transaction.authoritative) review();
      return transaction;
    } catch { review(); }
  }

  return Object.freeze({
    async enrollVault(input) {
      fields(input, ['cardToken', 'idempotencyKey']);
      const { cardToken, idempotencyKey } = input;
      if (!isNmiSandboxPaymentToken(cardToken)) invalid();
      const response = await transact('enroll', idempotencyKey, {
        type: 'validate', amount: '0.00', currency: 'USD', payment_token: cardToken, customer_vault: 'add_customer',
      });
      const preauthorizationAmountCents = 0;
      if (disposition(response) === 'declined') {
        return { vaultReference: null, state: 'failed', preauthorizationAmountCents, failureCode: 'card_declined' };
      }
      if (!id(response.customer_vault_id)) review();
      // The donor record receives an opaque sandbox reference that also supports numeric NMI vault IDs.
      return { vaultReference: VAULT_PREFIX + response.customer_vault_id, state: 'enrolled', preauthorizationAmountCents };
    },

    async charge(input) {
      fields(input, ['vaultReference', 'mid', 'amountCents', 'idempotencyKey']);
      const { vaultReference, mid, amountCents, idempotencyKey } = input;
      if (typeof vaultReference !== 'string' || !vaultReference.startsWith(VAULT_PREFIX)) invalid();
      const customer_vault_id = vaultReference.slice(VAULT_PREFIX.length);
      if (!id(customer_vault_id)) invalid();
      const processor_id = processorFor(mid);
      const response = await transact('charge', idempotencyKey, {
        type: 'sale', amount: amount(amountCents), currency: 'USD', customer_vault_id, processor_id,
      }, processor_id);
      if ((response.processor_id && response.processor_id !== processor_id) ||
          (response.customer_vault_id && response.customer_vault_id !== customer_vault_id)) review();
      if (disposition(response) === 'declined') {
        return { transactionReference: transactionId(response, false), state: 'failed', failureCode: 'card_declined' };
      }
      return { transactionReference: transactionId(response), state: 'submitted' };
    },

    async refund(input) {
      fields(input, ['transactionReference', 'mid', 'amountCents', 'idempotencyKey', 'saleAmountCents']);
      const { transactionReference, mid, amountCents, idempotencyKey, saleAmountCents } = input;
      const amountValue = amount(amountCents);
      amount(saleAmountCents);
      const transaction = await lookup(transactionReference, mid);
      if (transaction.amount_minor !== String(saleAmountCents)) review();
      if (transaction.status !== 'settled' ||
          BigInt(amountCents) > BigInt(transaction.amount_minor) - BigInt(transaction.refunded_minor)) {
        fail('invalid_state', 'The sandbox refund exceeds the available settled amount.');
      }
      // Classic adjustments route by the original transaction, whose processor was verified above.
      const response = await transact('refund', idempotencyKey, {
        type: 'refund', transactionid: transactionReference, amount: amountValue,
      }, transaction.processor_id);
      if (disposition(response) !== 'approved' ||
          (response.processor_id && response.processor_id !== transaction.processor_id)) review();
      const refundReference = transactionId(response);
      if (refundReference === transactionReference) review();
      return { transactionReference, refundReference, state: 'refunded' };
    },

    async void(input) {
      fields(input, ['transactionReference', 'mid', 'idempotencyKey', 'saleAmountCents']);
      const { transactionReference, mid, idempotencyKey, saleAmountCents } = input;
      amount(saleAmountCents);
      const transaction = await lookup(transactionReference, mid);
      if (transaction.amount_minor !== String(saleAmountCents)) review();
      if (transaction.status !== 'captured') fail('invalid_state', 'The sandbox void requires a sale pending settlement.');
      const response = await transact('void', idempotencyKey, { type: 'void', transactionid: transactionReference }, transaction.processor_id);
      if (disposition(response) !== 'approved' ||
          (response.processor_id && response.processor_id !== transaction.processor_id)) review();
      return { transactionReference, voidReference: transactionId(response), state: 'voided' };
    },

    async status(input) {
      fields(input, ['transactionReference', 'mid']);
      const { transactionReference, mid } = input;
      const transaction = await lookup(transactionReference, mid);
      /** @type {Record<string, 'submitted' | 'settled' | 'failed' | 'voided' | 'refunded'>} */
      const states = { captured: 'submitted', settled: 'settled', failed: 'failed', voided: 'voided' };
      let state = states[transaction.status];
      if (!state) review();
      const refunded = BigInt(transaction.refunded_minor);
      const original = BigInt(transaction.amount_minor);
      if (refunded > original) review();
      if (state === 'settled' && original > 0n && refunded === original) state = 'refunded';
      let statementDescriptor;
      if (state === 'settled' && readStatementDescriptor) {
        try { statementDescriptor = await readStatementDescriptor(transaction); } catch { review(); }
        if (statementDescriptor != null && (typeof statementDescriptor !== 'string' || statementDescriptor.length > 120 ||
            !statementDescriptor.trim() || /[\u0000-\u001f\u007f]/.test(statementDescriptor))) review();
      }
      return { transactionReference, state, amountMinor: transaction.amount_minor, ...(statementDescriptor ? { statementDescriptor } : {}) };
    },
  });
}
