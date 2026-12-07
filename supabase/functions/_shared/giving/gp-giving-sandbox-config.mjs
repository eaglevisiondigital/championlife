export const GP_GIVING_SANDBOX = Object.freeze({
  branch: 'gp-giving-prep',
  name: 'champion-life-nmi-giving-acceptance',
  project: 'https://rypmibgtfdynbxcrdtvc.supabase.co',
  organizationId: '4e248565-53a4-4d16-a63a-bbbb88369100',
  gatewayId: '4e248565-53a4-4d16-a63a-bbbb88369101',
});

const expectedMids = new Map([
  ['Online', '8494014'], ['Youth', '8494076'], ['Kids', '8494077'], ['SowGo Outreach', '8494089'],
]);

export const gpSandboxCandidateSha = value => /^[a-f0-9]{40}$/.test(value || '');
export const gpSandboxPreviewOrigin = value =>
  /^https:\/\/(?:deploy-preview-188|[a-f0-9]{24})--championlifechurch\.netlify\.app$/.test(value || '');

export function gpSandboxReviewedRoutes(value) {
  try {
    const routes = JSON.parse(value || 'null');
    if (!Array.isArray(routes) || routes.length !== expectedMids.size ||
        new Set(routes.map(route => route?.designation)).size !== expectedMids.size ||
        new Set(routes.map(route => route?.processor_id)).size !== expectedMids.size ||
        !routes.every(route => expectedMids.has(route?.designation) && expectedMids.get(route.designation) === route.mid &&
          /^[A-Za-z0-9_-]{1,50}$/.test(route?.processor_id || '') &&
          !/^\d{13,19}$|placeholder|pending|^tbd$|^unverified|^gp-?item2|^(?:mock|fixture|synthetic)[_-]/i.test(route.processor_id))) return null;
    return routes;
  } catch {
    return null;
  }
}

export function gpSandboxRequestAllowed(config, request) {
  return !config.sandbox || request.headers.get('X-GP-Candidate-Sha') === config.candidateSha;
}
