import { gpUuid, readGpGivingRehearsal } from './gp-giving-rehearsal.mjs';
import {
  GP_GIVING_SANDBOX, gpSandboxCandidateSha, gpSandboxPreviewOrigin, gpSandboxReviewedRoutes,
} from './gp-giving-sandbox-config.mjs';
import { createNmiSandboxGpGivingProcessor } from '../payments/gp-giving-nmi-sandbox.mjs';

export function readGpGivingRuntime(env, fetcher = fetch) {
  const rehearsal = readGpGivingRehearsal(env);
  if (rehearsal.enabled) return { config: rehearsal };

  const { name, project, organizationId, gatewayId } = GP_GIVING_SANDBOX;
  const origin = env('GP_GIVING_SANDBOX_PREVIEW_ORIGIN');
  const publicKey = env('SUPABASE_ANON_KEY');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const candidateSha = env('GP_GIVING_SANDBOX_APPROVED_CANDIDATE_SHA');
  const actors = (env('GP_GIVING_SANDBOX_TEST_ACTOR_IDS') || '').split(',').filter(Boolean);
  const operators = (env('GP_GIVING_SANDBOX_TEST_OPERATOR_IDS') || '').split(',').filter(Boolean);
  const versionText = env('GP_GIVING_SANDBOX_SECRET_VERSION');
  const version = Number(versionText);
  const routes = gpSandboxReviewedRoutes(env('GP_GIVING_SANDBOX_VERIFIED_ROUTES'));
  const configured = env('GP_GIVING_SANDBOX_ENABLED') === 'true' && rehearsal.project === project &&
    gpSandboxPreviewOrigin(origin) && gpSandboxCandidateSha(candidateSha) && actors.length > 0 &&
    actors.every(actor => gpUuid.test(actor)) && /^[1-9]\d{0,7}$/.test(versionText) &&
    Boolean(publicKey && serviceKey && routes);
  const credentialName = `PAYMENTS_${gatewayId.replaceAll('-', '').toUpperCase()}_SANDBOX_V${version}`;
  if (!configured || env(credentialName).length < 12) return { config: rehearsal };

  const config = {
    enabled: true, sandbox: true, project, publicKey, serviceKey, organizationId,
    origins: [origin], candidateSha, testActorIds: new Set(actors),
    testOperatorIds: new Set(env('GP_GIVING_SANDBOX_ADJUSTMENTS_ENABLED') === 'true' &&
      operators.every(actor => actors.includes(actor)) ? operators : []),
    organization_id: organizationId, gateway_id: gatewayId,
    acceptance_pin: { name, project, origins: [origin] },
  };
  const claimIntent = async ({ operation, key, orderReference, processorId = null }) => {
    const response = await fetcher(`${project}/rest/v1/rpc/gp_giving_claim_nmi_sandbox_intent`, {
      method: 'POST', redirect: 'error', signal: AbortSignal.timeout(10_000),
      headers: { 'Content-Type': 'application/json', apikey: serviceKey, Authorization: `Bearer ${serviceKey}` },
      body: JSON.stringify({
        p_org: organizationId, p_gateway: gatewayId, p_operation: operation,
        p_operation_key: key, p_order_reference: orderReference, p_processor_id: processorId,
      }),
    });
    return response.ok && await response.json() === true;
  };
  const processor = createNmiSandboxGpGivingProcessor({
    config, scope: { provider: 'nmi', environment: 'sandbox', organization_id: organizationId,
      gateway_id: gatewayId, secret_version: version, currency: 'USD' },
    readSecret: key => key === credentialName ? env(key) : '', routes, fetcher, claimIntent,
  });
  return { config, processor };
}
