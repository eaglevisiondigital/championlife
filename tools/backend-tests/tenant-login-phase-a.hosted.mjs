import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';

// Run from the exact draft checkout: node tools/backend-tests/tenant-login-phase-a.hosted.mjs
// Use node --use-env-proxy on managed Cloud so both HTTPS requests use its configured proxy.
// Supply GP_PHASE_A_COMMIT (40-character SHA), GP_PHASE_A_PREVIEW_ORIGIN (immutable Netlify
// permalink), GP_PHASE_A_NETLIFY_DEPLOY_FILE (Netlify deploy detail JSON),
// GP_PHASE_A_SUPABASE_REF, GP_PHASE_A_SUPABASE_PUBLISHABLE_KEY and GP_PHASE_A_FIXTURES_FILE.
// Keep credentials outside the checkout. Fixtures use { wrongTenant, roles: {
//   "full-access-four": { org, email, password, expected: {
//     dashboard_ids: [...], initial_dashboard_id: null, finance: { personal, household, staff }
//   } }, ...,
//   revoked: { org, email, password }
// } }. Use existing tenant UUIDs and synthetic, preverified example.test or example.invalid
// accounts whose role and revoked state have already been prepared on the preview database.

const root = fileURLToPath(new URL('../..', import.meta.url));
const netlifySite = '2b2af9ba-7001-4e96-9aef-44f012cc4397';
const phaseBranch = 'codex/gp-login-unification-phase-a-20261207';
const productionRef = 'exdocjbmylgxssanymjk';
const uuid = /^[\da-f]{8}-(?:[\da-f]{4}-){3}[\da-f]{12}$/i;
const browserKey = /^sb_publishable_[A-Za-z0-9_-]+$/;
const roles = ['full-access-four', 'tania-nonfinancial', 'kids-only', 'sowgo-only', 'member', 'guest', 'revoked'];
const dashboardIds = ['kids', 'church', 'serve-teams', 'family-hub', 'connect-follow-up', 'groups', 'my-account'];
const financeKeys = ['personal', 'household', 'staff'];

function check(condition, message) {
  if (!condition) throw new Error(message);
}

function parseJson(source, label) {
  try {
    return JSON.parse(source);
  } catch {
    throw new Error(`${label} is not valid JSON`);
  }
}

async function readJson(path, label) {
  let source;
  try {
    source = await readFile(path, 'utf8');
  } catch {
    throw new Error(`Could not read ${label}`);
  }
  return parseJson(source, label);
}

function commitFile(commit, path) {
  try {
    return execFileSync('git', ['show', `${commit}:${path}`], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore']
    });
  } catch {
    throw new Error(`Could not read ${path} from the requested draft commit`);
  }
}

async function loadTargets(env) {
  const commit = env.GP_PHASE_A_COMMIT;
  const origin = env.GP_PHASE_A_PREVIEW_ORIGIN;
  const project = env.GP_PHASE_A_SUPABASE_REF;
  const publishableKey = env.GP_PHASE_A_SUPABASE_PUBLISHABLE_KEY;
  const deployId = /^https:\/\/([a-f0-9]{24})--championlifechurch\.netlify\.app$/.exec(origin)?.[1];
  check(/^[a-f0-9]{40}$/.test(commit), 'Set GP_PHASE_A_COMMIT to the exact draft SHA');
  check(deployId, 'Set GP_PHASE_A_PREVIEW_ORIGIN to an immutable Championlife Netlify permalink');
  check(/^[a-z0-9]{20}$/.test(project) && project !== productionRef, 'Set GP_PHASE_A_SUPABASE_REF to the isolated project ref');
  check(browserKey.test(publishableKey), 'Set GP_PHASE_A_SUPABASE_PUBLISHABLE_KEY to the isolated browser key');

  const deploy = await readJson(env.GP_PHASE_A_NETLIFY_DEPLOY_FILE, 'Netlify deploy detail from the provider');
  check(deploy?.id === deployId && deploy.site_id === netlifySite && deploy.links?.permalink === origin &&
    deploy.commit_ref === commit && deploy.context === 'deploy-preview' && deploy.state === 'ready' && deploy.published_at === null,
  'Netlify metadata does not confirm an unpublished, ready Deploy Preview at the requested commit and permalink');

  const pins = parseJson(commitFile(commit, 'config/platform/acceptance-targets.json'), 'Draft preview pins');
  check(Array.isArray(pins?.denied) && !pins.denied.includes(project) && deploy.branch === phaseBranch &&
    pins.branches?.[phaseBranch] === project,
  'The draft commit has no matching dedicated preview pin, or its project is reserved');
  check(!commitFile(commit, 'assets/js/supabase-config.js').includes(publishableKey),
    'The browser key also appears in the source configuration');

  return { commit, deployId, origin, project, publishableKey, backend: `https://${project}.supabase.co` };
}

function validateExpected(value, role) {
  const ids = value?.dashboard_ids;
  check(Array.isArray(ids) && ids.length && ids.every(id => dashboardIds.includes(id)) && new Set(ids).size === ids.length,
    `Invalid expected dashboard IDs for ${role}`);
  check(value.initial_dashboard_id === null || ids.includes(value.initial_dashboard_id),
    `Invalid expected initial dashboard for ${role}`);
  check(financeKeys.every(key => typeof value.finance?.[key] === 'boolean'), `Invalid expected finance flags for ${role}`);
  if (role === 'full-access-four' || role === 'tania-nonfinancial') {
    const activeDashboards = dashboardIds.filter(id => id !== 'groups');
    check(ids.join(',') === activeDashboards.join(',') && value.initial_dashboard_id === null,
      `The ${role} fixture must expose all Phase A dashboards and land on Home`);
    const hasFinance = role === 'full-access-four';
    check(financeKeys.every(key => value.finance[key] === hasFinance), `Incorrect finance expectations for ${role}`);
  }
  if (role === 'kids-only') check(ids[0] === 'kids' && ids.every(id => id === 'kids' || id === 'my-account'),
    'The Kids-only fixture must pin Kids first and contain only Kids and an optional account dashboard');
  if (role === 'sowgo-only') check(ids.length === 1 && ids[0] === 'connect-follow-up' && value.initial_dashboard_id === ids[0],
    'The SowGo-only fixture must land directly on its only dashboard');
}

async function loadFixtures(path) {
  const fixtures = await readJson(path, 'Synthetic role fixtures');
  check(typeof fixtures?.wrongTenant === 'string' && uuid.test(fixtures.wrongTenant), 'Provide an unrelated existing tenant UUID in wrongTenant');
  const accountEmails = new Set();
  for (const role of roles) {
    const account = fixtures.roles?.[role];
    check(typeof account?.org === 'string' && uuid.test(account.org) && account.org.toLowerCase() !== fixtures.wrongTenant.toLowerCase(),
      `Provide the correct tenant UUID for ${role}`);
    check(typeof account.email === 'string' && /^[a-z0-9._+-]+@example\.(?:test|invalid)$/i.test(account.email) &&
      typeof account.password === 'string' && account.password.length > 0,
    `Provide synthetic role credentials for ${role}`);
    const normalizedEmail = account.email.toLowerCase();
    check(!accountEmails.has(normalizedEmail), `Use a separate synthetic account for ${role}`);
    accountEmails.add(normalizedEmail);
    if (role !== 'revoked') validateExpected(account.expected, role);
  }
  return fixtures;
}

async function request(url, label, options = {}) {
  try {
    return await fetch(url, { ...options, redirect: 'error', signal: AbortSignal.timeout(15000) });
  } catch {
    throw new Error(`${label} could not be reached without redirects`);
  }
}

async function verifyDeployedConfig(target) {
  const response = await request(`${target.origin}/assets/js/supabase-config.js`, 'Netlify browser configuration');
  check(response.ok, `Netlify browser configuration returned HTTP ${response.status}`);
  check(/\bnoindex\b/i.test(response.headers.get('x-robots-tag') ?? ''), 'The immutable preview did not return its noindex header');
  const configLine = /^window\.CHAMPION_LIFE_SUPABASE\s*=\s*(.+);\s*$/m.exec(await response.text());
  check(configLine, 'The hosted site did not return a generated browser configuration');
  const config = parseJson(configLine[1], 'Hosted browser configuration');
  check(config?.url === target.backend && config.publishableKey === target.publishableKey,
    'The hosted browser configuration does not match the reviewed isolated backend and key');
  console.log(`PASS Netlify Deploy Preview ${target.deployId} at ${target.commit} binds isolated Supabase ${target.project}`);
}

function supabasePost(target, path, label, body, token) {
  const headers = { apikey: target.publishableKey, 'Content-Type': 'application/json' };
  if (token) headers.Authorization = `Bearer ${token}`;
  return request(`${target.backend}${path}`, label, { method: 'POST', headers, body: JSON.stringify(body) });
}

async function signIn(target, account, role) {
  const response = await supabasePost(target, '/auth/v1/token?grant_type=password', `Supabase Auth for ${role}`, {
    email: account.email, password: account.password
  });
  check(response.ok, `Supabase Auth for ${role} returned HTTP ${response.status}`);
  const session = parseJson(await response.text(), `Supabase Auth response for ${role}`);
  const token = session?.access_token;
  const jwt = typeof token === 'string' && /^[\w-]+\.([\w-]+)\.[\w-]+$/.exec(token);
  check(jwt && uuid.test(session.user?.id) && session.user.email?.toLowerCase() === account.email.toLowerCase() &&
    session.user.email_confirmed_at && session.user.is_anonymous !== true, `Supabase Auth did not return a verified synthetic session for ${role}`);
  const claims = parseJson(Buffer.from(jwt[1], 'base64url').toString('utf8'), `Supabase Auth claims for ${role}`);
  check(claims?.iss === `${target.backend}/auth/v1` && claims.role === 'authenticated' && claims.sub === session.user.id,
    `Supabase Auth session did not come from the isolated project for ${role}`);
  return { token, userId: session.user.id };
}

async function dashboardAccess(target, org, label, token) {
  const response = await supabasePost(target, '/rest/v1/rpc/tenant_dashboard_access', label, { p_org: org }, token);
  return { status: response.status, ok: response.ok, body: parseJson(await response.text(), label) };
}

function verifyDenied(result, label) {
  check((result.status === 401 || result.status === 403) && result.body?.code === '42501',
    `${label} did not return permission denial (HTTP ${result.status})`);
  console.log(`PASS ${label} denied by tenant_dashboard_access`);
}

function verifyDashboards(result, expected, role) {
  check(result.ok, `Dashboard access for ${role} returned HTTP ${result.status}`);
  const actual = result.body;
  check(Array.isArray(actual?.dashboard_ids) && actual.dashboard_ids.length === expected.dashboard_ids.length &&
    actual.dashboard_ids.every((id, index) => id === expected.dashboard_ids[index]) &&
    actual.initial_dashboard_id === expected.initial_dashboard_id &&
    financeKeys.every(key => actual.finance?.[key] === expected.finance[key]),
  `Dashboard IDs, landing, or finance flags did not match the fixture for ${role}`);
  const finance = financeKeys.map(key => `${key}=${expected.finance[key]}`).join(', ');
  console.log(`PASS ${role} ${expected.dashboard_ids.join(', ')} | initial=${expected.initial_dashboard_id ?? 'home'} | ${finance}`);
}

async function main(env) {
  const target = await loadTargets(env);
  const fixtures = await loadFixtures(env.GP_PHASE_A_FIXTURES_FILE);
  await verifyDeployedConfig(target);
  verifyDenied(await dashboardAccess(target, fixtures.roles.member.org, 'Signed-out dashboard access'), 'signed-out');

  const accountIds = new Set();
  for (const role of roles) {
    const account = fixtures.roles[role];
    const { token, userId } = await signIn(target, account, role);
    check(!accountIds.has(userId), `Supabase Auth reused a synthetic user for ${role}`);
    accountIds.add(userId);
    const result = await dashboardAccess(target, account.org, `Dashboard access for ${role}`, token);
    if (role === 'revoked') {
      verifyDenied(result, 'pre-revoked identity');
    } else {
      verifyDashboards(result, account.expected, role);
      verifyDenied(await dashboardAccess(target, fixtures.wrongTenant, `Wrong tenant for ${role}`, token), `wrong tenant for ${role}`);
    }
  }
}

main(process.env).catch(error => {
  console.error(`Phase A hosted proof failed: ${error.message}`);
  process.exitCode = 1;
});
