export const gpUuid = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export function gpLoopbackOrigin(value) {
  if (!/^http:\/\/(?:localhost|127\.0\.0\.1):[1-9][0-9]{3,4}$/.test(value)) return false;
  return Number(value.split(':').at(-1)) <= 65535;
}

export function readGpGivingRehearsal(env) {
  const project = env('SUPABASE_URL');
  const organizationId = env('GP_GIVING_ORGANIZATION_ID');
  const publicKey = env('SUPABASE_ANON_KEY');
  const serviceKey = env('SUPABASE_SERVICE_ROLE_KEY');
  const origins = (env('GP_GIVING_ALLOWED_ORIGINS') || '').split(',').map(value => value.trim()).filter(Boolean);
  const localGateway = gpLoopbackOrigin(project) ||
    /^http:\/\/(?:kong|supabase_kong_[a-zA-Z0-9_-]+):8000$/.test(project);
  const enabled = env('GP_GIVING_REHEARSAL_ENABLED') === 'true' && localGateway &&
    gpUuid.test(organizationId) && Boolean(publicKey && serviceKey) &&
    origins.length > 0 && origins.every(gpLoopbackOrigin);
  return { enabled, project, publicKey, serviceKey, organizationId, origins };
}
