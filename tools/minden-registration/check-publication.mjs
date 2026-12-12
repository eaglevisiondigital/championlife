import { pathToFileURL } from 'node:url';

const api = 'https://api.netlify.com/api/v1';
const productionSite = '2b2af9ba-7001-4e96-9aef-44f012cc4397';

export async function checkPublication({ expectedDeploy, siteId, token, phase, request = fetch }) {
  if (siteId !== productionSite || !/^[a-f0-9]{24}$/.test(expectedDeploy ?? '')) {
    throw new Error('Expected the Champion Life site and a valid Netlify deploy ID.');
  }
  if (!token || !['before', 'after'].includes(phase)) {
    throw new Error('Publication verification needs a Netlify credential and a before or after phase.');
  }

  async function get(path) {
    const response = await request(api + path, {
      headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
      redirect: 'error',
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) throw new Error(`Netlify publication lookup returned HTTP ${response.status}.`);
    return response.json();
  }

  const site = await get(`/sites/${siteId}`);
  if (site.published_deploy?.id !== expectedDeploy) {
    throw new Error(`Deploy ${expectedDeploy} is not current on Champion Life. The check cannot verify this publication.`);
  }
  const deploy = await get(`/sites/${siteId}/deploys/${expectedDeploy}`);
  if (deploy.id !== expectedDeploy || deploy.state !== 'ready' || !deploy.published_at) {
    throw new Error(`Deploy ${expectedDeploy} has no ready publication record.`);
  }
  // In the before phase, still test the live registration page if a preview was promoted.
  if (phase === 'after' && deploy.context !== 'production') {
    throw new Error(`Live deploy ${expectedDeploy} was built in ${deploy.context ?? 'unknown'} context.`);
  }
  return { id: deploy.id, context: deploy.context };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const result = await checkPublication({
      expectedDeploy: process.env.EXPECTED_DEPLOY_ID,
      siteId: process.env.NETLIFY_SITE_ID,
      token: process.env.NETLIFY_READ_TOKEN,
      phase: process.argv[2],
    });
    console.log(`Verified live deploy ${result.id} (${result.context}).`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
