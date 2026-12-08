export const GP_GIVING_SANDBOX = Object.freeze({
  branch: 'gp-giving-prep',
  name: 'champion-life-nmi-giving-acceptance',
  project: 'https://rypmibgtfdynbxcrdtvc.supabase.co',
  organizationId: '4e248565-53a4-4d16-a63a-bbbb88369100',
  gatewayId: '4e248565-53a4-4d16-a63a-bbbb88369101',
});

export const GP_GIVING_TEST_GATEWAY = Object.freeze({
  merchantReference: '1370202',
  credentialName: 'GP_GIVING_NMI_1370202_API_KEY',
  routes: Object.freeze([
    ['Online', '8494014', 'Champion Life - Online'],
    ['Youth', '8494076', 'Champion Life Youth'],
    ['Kids', '8494077', 'CHAMPION KIDS'],
    ['SowGo Outreach', '8494089', 'SowGo Outreach'],
  ].map(([designation, processor_id, statementDescriptor]) => Object.freeze({
    designation, mid: processor_id, processor_id, statementDescriptor,
  }))),
});

export const gpSandboxCandidateSha = value => /^[a-f0-9]{40}$/.test(value || '');
export const gpSandboxPreviewOrigin = value =>
  /^https:\/\/(?:deploy-preview-188|[a-f0-9]{24})--championlifechurch\.netlify\.app$/.test(value || '');

export function gpSandboxRequestAllowed(config, request) {
  return !config.sandbox || request.headers.get('X-GP-Candidate-Sha') === config.candidateSha;
}
