import { GP_NMI_SANDBOX_PROJECT } from '../../supabase/functions/_shared/payments/gp-giving-nmi-sandbox.mjs';

/** Bind only reviewed hosted checkout and independent evidence sources. */
export function createSandboxDriver({ readTarget, checkout, refund, collectWebhooks } = {}) {
  const available = [readTarget, checkout, refund, collectWebhooks].every(operation => typeof operation === 'function');
  let runReference;

  function scope(intentReference, suffix) {
    if (!runReference || intentReference !== `${runReference}:${suffix}`) {
      throw Error('The sandbox intent is outside the verified run.');
    }
  }

  return Object.freeze({
    available,
    async verifyTarget(gate) {
      runReference = undefined;
      if (!available) throw Error('The reviewed hosted sandbox evidence sources are required.');
      const target = await readTarget();
      const routes = target?.routes;
      if (target?.project !== GP_NMI_SANDBOX_PROJECT || target.mode !== 'nmi_sandbox' ||
          target.nmi_origin !== 'https://sandbox.nmi.com' || target.candidate_sha !== gate.candidate_sha ||
          target.sandbox_account_reference !== gate.sandbox_account_reference || !target.merchant_reference ||
          target.hosted_component?.test_mode !== true ||
          target.hosted_component.merchant_reference !== target.merchant_reference ||
          target.synthetic_decline_scenario_reference !== gate.synthetic_decline_scenario_reference ||
          !Array.isArray(routes) || routes.length !== gate.routes.length ||
          !gate.routes.every(expected => routes.some(route => route.designation === expected.designation &&
            route.processor_id === expected.processor_id && route.mid === expected.mid))) {
        throw Error('The deployed preview, NMI test merchant, sandbox processor routes or decline fixture differ from approval.');
      }
      runReference = gate.run_reference;
    },
    async checkout(input) {
      scope(input.intentReference, input.caseId);
      return checkout(input);
    },
    async refund(input) {
      scope(input.intentReference, 'refund-youth');
      return refund(input);
    },
    async collectWebhooks(cases) {
      if (!runReference) throw Error('The sandbox run target has not been verified.');
      return collectWebhooks(cases);
    },
  });
}

// The provider transport is installed in the isolated GP Edge runtime. The CLI
// still requires reviewed sources for live sandbox observations from both sides.
export const sandboxDriver = createSandboxDriver();
